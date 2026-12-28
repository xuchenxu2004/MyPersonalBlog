import { stringify } from 'yaml';
import { imageMarkup, mapOutsideCode, publicMarkdown, savedDiagrams } from '../studio-content/markup.mjs';
import { parseNote, readNote, validSlug, validName, imageKey } from '../studio-content/note.mjs';
import { StudioError } from './github.mjs';

const roots = {
  blog: 'apps/blog/src/content/posts/', knowledge: 'apps/knowledge/topics/', info: 'apps/info/src/content/resources/',
};
const bases = {
  blog: 'https://blog.xuchenxu2004.com/posts/', knowledge: 'https://lib.xuchenxu2004.com/topics/',
  info: 'https://info.xuchenxu2004.com/resources/',
};
const encoder = new TextEncoder();
function check(valid, message, status) { if (!valid) throw new StudioError(message, status); }
function field(value, label, max = 180) {
  check(typeof value === 'string' && value.trim() && value.length <= max && !/[\x00-\x1f]/.test(value),
    label + '须为单行文字，长度不超过 ' + max + '。');
  return value.trim();
}
function date(value) {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0,10) === value, '请输入有效日期。');
  return value;
}
function note(raw) {
  try { return readNote(raw); } catch { throw new StudioError('无法读取这篇文章的 YAML 属性。'); }
}
function ordinary(file) { return file?.mode === '100644' && file.type === 'blob'; }
function descriptor(path) {
  if (typeof path !== 'string' || !path.endsWith('.md')) return;
  const kind = Object.keys(roots).find(k => path.startsWith(roots[k]));
  if (!kind) return;
  const parts = path.slice(roots[kind].length,-3).split('/');
  const slug = parts.pop();
  if (!validSlug(slug) || (kind === 'knowledge' ? !parts.length : parts.length) ||
      parts.some(p => !/^[a-z0-9][a-z0-9-]{0,79}$/.test(p))) return;
  return {kind,slug,topic:parts.length ? 'topics/' + parts.join('/') : '', path};
}
function published(data,kind) {
  return (!data.publication || data.publication === 'published') &&
    (kind === 'info' ? data.published === true : kind === 'blog' ? data.draft === false : data.draft !== true);
}
function indexes(topic) {
  const parts = topic.split('/');
  return parts.slice(1).map((_,i) => 'apps/knowledge/' + parts.slice(0,i+2).join('/') + '/index.md');
}
export async function catalog({head,files,texts}) {
  const blog = 'apps/blog/src/categories.json', info = 'apps/info/src/categories.json';
  const paths = [...files].filter(([path,f]) => ordinary(f) && f.size < 1500000 && (
    descriptor(path) || /^apps\/knowledge\/topics\/(?:[a-z0-9-]+\/)+index\.md$/.test(path)
  )).map(([path]) => path);
  const docs = await texts([blog, info, ...paths]);
  const categories = path => new Set(JSON.parse(docs.get(path)).filter(v => typeof v === 'string'));
  const blogCategories = categories(blog), resourceCategories = categories(info);
  const articles = [], groups = new Map();
  for (const path of paths) {
    if (!docs.has(path)) continue;
    let data;
    try { data = readNote(docs.get(path)).data; } catch { continue; }
    const title = typeof data.title === 'string' ? data.title : path.split('/').at(-1).slice(0,-3);
    const desc = descriptor(path);
    if (desc) {
      articles.push({...desc, title, publication: published(data,desc.kind) ? 'published' : data.publication || 'draft'});
      if (typeof data.category === 'string' && desc.kind !== 'knowledge')
        (desc.kind === 'blog' ? blogCategories : resourceCategories).add(data.category);
    } else if (published(data,'knowledge')) groups.set(path,title);
  }
  const topics = [...groups.keys()].map(path => path.slice('apps/knowledge/'.length,-'/index.md'.length))
    .filter(path => indexes(path).every(index => groups.has(index)))
    .map(path => ({path,label:indexes(path).map(index => groups.get(index)).join(' / ')}));
  return {head,topics,blogCategories:[...blogCategories],resourceCategories:[...resourceCategories],articles};
}

export async function read(snapshot, path) {
  const desc = descriptor(path), file = snapshot.files.get(path);
  check(desc && ordinary(file), '只能读取普通文章。', 404);
  const raw = (await snapshot.texts([path])).get(path);
  const {data} = note(raw);
  const {kind,slug,topic} = desc;
  return {...parseNote(raw,slug + '.md',kind),kind,slug,topic,editPath:path,editDigest:file.sha,
    publication:published(data,kind) ? 'published' : data.publication || 'draft'};
}

function webp(base64) {
  check(typeof base64 === 'string' && base64.length <= 5592408, '图片过大。');
  let binary;
  try { binary = atob(base64); } catch { throw new StudioError('图片编码无效。'); }
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  check(binary.startsWith('RIFF') && binary.slice(8,12) === 'WEBP' && view.getUint32(4,true) + 8 === bytes.length,
    '请重新选择图片。');
  let pos = 12, frames = 0;
  while (pos + 8 <= bytes.length) {
    const type = binary.slice(pos,pos+4), len = view.getUint32(pos+4,true);
    check(['VP8X','VP8 ','VP8L','ALPH','ICCP'].includes(type) && len > 0, '不接受动图或携带额外信息的图片。');
    if (type === 'VP8 ' || type === 'VP8L') frames++;
    pos += 8 + len + len % 2;
  }
  check(frames === 1 && pos === bytes.length, 'WebP 数据不完整。');
  return bytes;
}
const hex = bytes => Array.from(new Uint8Array(bytes),byte => byte.toString(16).padStart(2,'0')).join('');
async function convert(input, files, folder, previousBody, warnings) {
  const {kind,body,images = []} = input;
  check(typeof body === 'string' && body.trim() && body.length <= 500000 && !body.includes('\0'), '请填写正文，最多 50 万字符。');
  check(Array.isArray(images) && images.length <= 8, '最多 8 张图片。');
  const selected = new Map(), assets = new Map(), diagrams = savedDiagrams(previousBody);
  let total = 0;
  for (const item of images) {
    check(validName(item?.name) && !selected.has(imageKey(item.name)), '无效或重复的图片名。');
    const bytes = webp(item.base64);
    total += bytes.length;
    check(total <= 4 * 1024 * 1024, '处理后的图片合计不能超过 4 MB。');
    const digest = hex(await crypto.subtle.digest('SHA-256',bytes));
    const url = '/media/' + folder + '/' + digest.slice(0,20) + '.webp';
    const path = 'apps/' + kind + '/public' + url;
    check(!files.has(path) || ordinary(files.get(path)), '图片目标位置无效。');
    if (!files.has(path)) assets.set(path,{path,contents:item.base64,digest});
    else {
      const prefix = encoder.encode('blob ' + bytes.length + '\0');
      const blob = new Uint8Array(prefix.length + bytes.length);
      blob.set(prefix); blob.set(bytes, prefix.length);
      check(hex(await crypto.subtle.digest('SHA-1', blob)) === files.get(path).sha, '已存在不同内容的同名图片。');
    }
    selected.set(imageKey(item.name),{name:item.name,url});
  }
  const converted = mapOutsideCode(body.replace(/\r\n?/g,'\n'), segment => {
    const text = segment.replace(imageMarkup, (markup, wiki, alt, ref) => {
      if (diagrams.get(markup) && ordinary(files.get('apps/' + kind + '/public' + ref))) {
        diagrams.set(markup, diagrams.get(markup) - 1);
        return markup;
      }
      let name = (wiki?.split('|')[0] || ref).trim().replace(/^<|>$/g,'');
      try { name = decodeURIComponent(name); } catch {}
      if (name.startsWith('/')) {
        check(/^\/(?:media|images)\/[\w./-]+\.(png|jpe?g|gif|webp)$/i.test(name) &&
          ordinary(files.get('apps/' + kind + '/public' + name)), '站内图片不存在，请选择原图。');
        return markup;
      }
      check(!/^(?:[a-z]+:|\\)/i.test(name), '请先下载外部图片并改用文件名引用。');
      const asset = selected.get(imageKey(name.split('/').at(-1)));
      check(asset, '请添加正文引用的配图：' + name);
      asset.used = true;
      const label = (wiki ? wiki.split('|')[1] || '图片' : alt).replace(/[\[\]]/g,'');
      return '![' + label + '](' + asset.url + ')';
    });
    check(!/\[\[[^\]]+\]\]|!\[[^\]]*\]\[/.test(text), '请将双链或引用式图片转换为普通 Markdown。');
    check(!/<\/?[a-z][\w-]*(?:\s|\/?>)|<!--|\{\{|\]\(\s*<?(?:javascript|vbscript|data|file|obsidian|vscode):/i.test(text),
      '正文含 HTML、模板或本地链接，请改为普通 Markdown 或放入代码块。');
    return text;
  });
  check([...selected.values()].every(i => i.used), '请移除正文未引用的图片。');
  if (images.length) warnings.push('图片将随文章公开，请检查画面中的私人信息。');
  return {body:converted.trim(), assets:[...assets.values()], images:[...selected.values()].map(({name,url}) => ({name,url}))};
}

export async function prepare(snapshot,input) {
  check(input && Object.hasOwn(roots,input.kind) && typeof input.kind === 'string' && validSlug(input.slug),'请选择站点并检查文件名。');
  check(input.publication === 'published', '仅允许发布已审核的公开内容。');
  const {kind,slug} = input, topic = kind === 'knowledge' ? input.topic : '';
  if (kind === 'knowledge') check(typeof topic === 'string' && topic.length <= 500 &&
    /^topics(?:\/[a-z0-9][a-z0-9-]{0,79})+$/.test(topic),'请检查知识库分类。');
  const folder = (topic ? topic.slice(7) + '/' : '') + slug;
  const path = roots[kind] + folder + '.md';
  const {files} = snapshot;
  const old = files.get(path);
  if (old) check(ordinary(old) && input.editPath === path && input.editDigest === old.sha,
    '同名文章已存在或内容已更新，请从列表重新打开后编辑。',409);
  else check(!input.editPath && !input.editDigest, '文章已移动或删除，请刷新列表。',409);
  const parents = topic ? indexes(topic) : [];
  check(parents.every(p => ordinary(files.get(p))), '请选择现有知识库分类。');
  const docs = await snapshot.texts(old ? [...parents,path] : parents);
  check(parents.every(p => published(note(docs.get(p)).data,'knowledge')), '不能发布到隐藏目录。');
  const prev = old ? note(docs.get(path)) : {data:{},body:''};
  const warnings = [];
  if (old) warnings.push(published(prev.data,kind) ? '将更新同一地址的文章，旧版本可在 GitHub 查看。' : '此文章将从草稿或归档转为公开。');
  const title = field(input.title,'标题'), description = field(input.description,'摘要',500);
  const tags = input.tags ?? [];
  check(Array.isArray(tags) && tags.length <= 30, '最多 30 个标签。');
  const data = {...prev.data,title,description,tags:[...new Set(tags.map(t => field(t,'标签',60)))],publication:'published'};
  const day = date(input.date);
  if (kind === 'knowledge') {
    const order = Number(input.order ?? 100);
    check(Number.isSafeInteger(order) && order >= 0 && order <= 9999, '排序须为 0 至 9999 的整数。');
    Object.assign(data,{updated:day,order});
    if ('draft' in data) data.draft = false;
    if (input.secondaryDate || data.created) {
      data.created = date(input.secondaryDate || data.created);
      check(data.created <= day,'创建日期不能晚于更新日期。');
    }
  } else {
    data.category = field(input.category,'分类',80);
    if (kind === 'blog') {
      Object.assign(data,{date:day,draft:false});
      if (input.secondaryDate || data.updated) {
        data.updated = date(input.secondaryDate || data.updated);
        check(data.updated >= day,'修订日期不能早于发表日期。');
      }
    } else Object.assign(data,{added:day,published:true});
  }
  if (input.url || kind === 'info') {
    const source = field(input.url,'来源链接',2000);
    let url;
    try { url = new URL(source); } catch {}
    check(url && ['https:','http:'].includes(url.protocol) && !url.username && !url.password,'请填写有效的公开 HTTP(S) 来源链接。');
    data.url = url.href;
  } else delete data.url;
  let body = '', assets = [], images = [];
  if (kind === 'info') {
    check(!input.images?.length, '信息库不支持图片。');
    if (input.body) warnings.push('信息库只发布摘要和来源链接，正文不会提交。');
  } else {
    const converted = await convert(input,files,folder,prev.body,warnings);
    assets = converted.assets; images = converted.images;
    body = publicMarkdown(converted.body,title,kind);
    check(body.trim(),'文章正文不能为空。');
    if (data.url && !body.includes(data.url) && !body.includes(input.url)) body += '\n\n## 参考来源\n\n- <' + data.url + '>';
  }
  const markdown = '---\n' + stringify(data,{lineWidth:0,defaultStringType:'QUOTE_DOUBLE',defaultKeyType:'PLAIN'}) + '---\n' + (body ? '\n' + body + '\n' : '');
  check(markdown.length <= 500000,'完整文章超过 50 万字符，请拆分。');
  check(markdown !== docs.get(path) || assets.length,'此次没有可发布的改动。');
  return {kind,slug,path,markdown,images,assets,warnings,url:bases[kind] + folder + '/'};
}
