import { parseNote, prepareImages } from '../../studio-content/client.mjs';
import { mapOutsideCode } from '../../studio-content/markup.mjs';

const $ = id => document.getElementById(id);
const labels = { blog: '博客', knowledge: '知识库', info: '精选信息' };
const dateLabels = { blog: '发表日期', knowledge: '更新日期', info: '收录日期' };
const editor = $('editor'), library = $('library'), review = $('review');
const pictures = new Map();
let catalog, editing, snapshot, publishedPath, dirty = false, busy = false;

function element(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function message(id, text = '') {
  $(id).textContent = text;
  $(id).hidden = !text;
}
async function api(action, body) {
  const response = await fetch('/studio/api/' + action, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Xu-Studio': '1', ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store', redirect: 'error', credentials: 'same-origin',
  }).catch(() => {
    throw Error(action === 'publish'
      ? '连接中断，无法确认发布结果。请先查看 GitHub 的最新提交。'
      : '无法连接发布服务，请检查网络后重试。');
  });
  const data = await response.json().catch(() => null);
  if (action === 'session' && !data && response.status === 404) return { configured: false };
  if (!response.ok || !data) {
    const error = new Error(data?.error || '无法连接发布服务，请稍后重试。');
    error.loginRequired = response.status === 401;
    throw error;
  }
  return data;
}
function showError(id, error) {
  message(id, error.message || '请求失败，请检查网络后重试。');
  if (error.loginRequired) {
    const link = element('a', '在新标签页重新登录后，返回编辑页重新预览');
    link.href = '/studio/api/login';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    $(id).append(' ', link);
  }
  $(id).scrollIntoView({ block: 'nearest' });
}
// Capture the entire state of a review. No editor, import or navigation action
// may change it while we are preparing the preview or submitting the commit.
async function run(status, task, errorId = 'error') {
  if (busy) return;
  busy = true;
  const active = review.open ? review : library.open ? library : $('studio');
  active.setAttribute('aria-busy', 'true');
  active.inert = $('logout').disabled = true;
  message(errorId);
  message('progress', status);
  try {
    await task();
  } catch (error) {
    showError(errorId, error);
  } finally {
    message('progress');
    active.inert = $('logout').disabled = false;
    active.removeAttribute('aria-busy');
    busy = false;
  }
}
function markDirty(value) {
  dirty = value;
  $('draft').textContent = value ? '有未发布的修改，关闭页面将丢失。' : '编辑内容只保留在当前页面。';
}
function canReplace() {
  return !dirty || confirm('当前内容尚未发布，确定放弃这些修改吗？');
}
window.addEventListener('beforeunload', event => {
  if (dirty) event.preventDefault();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

async function start() {
  $('retry').hidden = $('setup').hidden = $('login').hidden = true;
  message('login-status', '正在检查登录状态…');
  try {
    const session = await api('session');
    if (!session.configured) {
      $('setup').hidden = false;
      return message('login-status', '站长登录尚未启用，请先完成 GitHub 授权配置。');
    }
    if (!session.authenticated) {
      $('login').hidden = false;
      const auth = new URLSearchParams(location.search).get('auth');
      return message('login-status', auth === 'denied' ? '当前账号没有发布权限，请切换到站长账号。'
        : auth === 'failed' ? '授权未完成，请重新登录。' : '仅限站长账号访问');
    }
    $('gate').hidden = true;
    $('studio').hidden = $('logout').hidden = false;
    await loadWorkspace();
  } catch (error) {
    message('login-status', error.message);
    $('retry').hidden = false;
  }
}
$('retry').onclick = start;
$('logout').onclick = () => {
  if (!canReplace()) return;
  run('正在退出…', async () => {
    const { revoked } = await api('logout', {});
    markDirty(false);
    if (!revoked) alert('本机已退出。GitHub 授权未能撤销，请在 GitHub 设置中检查。');
    location.replace('/studio/');
  });
};
async function loadWorkspace() {
  await run('正在读取站点内容…', async () => {
    catalog = await api('catalog');
    $('reload').hidden = true;
    fill();
  });
  $('reload').hidden = Boolean(catalog);
  for (const button of document.querySelectorAll('.tools button')) button.disabled = !catalog;
}
$('reload').onclick = loadWorkspace;

function options(select, items) {
  select.replaceChildren(...items.map(item => new Option(item.label, item.path)));
}
function chooseDestination() {
  const kind = $('kind').value;
  const knowledge = kind === 'knowledge', info = kind === 'info';
  $('category-field').hidden = $('category').disabled = !kind || knowledge;
  $('category').required = Boolean(kind) && !knowledge;
  $('topic-field').hidden = $('order-field').hidden = $('order').disabled = !knowledge;
  $('topic').disabled = !knowledge || Boolean(editing);
  $('topic').required = knowledge;
  $('url').required = info;
  $('url-label').textContent = info ? '来源网址' : '来源网址（选填）';
  $('secondary-field').hidden = $('secondary-date').disabled = info;
  $('date-label').textContent = dateLabels[kind] || '日期';
  $('secondary-label').textContent = knowledge ? '创建日期（选填）' : '修订日期（选填）';
  $('writing').hidden = $('body').disabled = info;
  $('body').required = !info;
  $('info-note').hidden = !info;
  const choices = info ? catalog.resourceCategories : catalog.blogCategories;
  $('suggestions').replaceChildren(...choices.map(name => new Option(name, name)));
}
function fill(note = {}, imported = false) {
  editing = note.editPath ? { editPath: note.editPath, editDigest: note.editDigest } : null;
  editor.reset();
  clearPictures();
  message('error');
  $('receipt').hidden = true;
  editor.hidden = false;
  $('heading').textContent = editing ? '编辑内容' : imported ? '导入笔记' : '新建文章';
  $('kind').value = imported ? '' : note.kind || 'blog';
  $('kind').disabled = $('slug').readOnly = Boolean(editing);
  options($('topic'), [{ label: '请选择目录', path: '' }, ...catalog.topics]);
  for (const field of ['category', 'topic', 'title', 'description', 'url', 'slug', 'body']) {
    $(field).value = note[field] || '';
  }
  $('tags').value = note.tags?.join('，') || '';
  $('order').value = note.order ?? 100;
  $('date').value = note.date || new Date().toLocaleDateString('sv-SE');
  $('secondary-date').value = imported ? '' : note.secondaryDate || '';
  $('extra').open = false;
  chooseDestination();
  markDirty(imported);
  renderLive();
}
$('kind').onchange = () => {
  chooseDestination();
  renderLive();
};
$('new').onclick = () => {
  if (canReplace()) { fill(); $('title').focus(); }
};
$('import').onclick = () => $('note').click();
$('note').onchange = () => {
  const file = $('note').files[0];
  $('note').value = '';
  if (!file || !canReplace()) return;
  run('正在导入笔记…', async () => {
    if (file.size > 2_000_000) throw Error('笔记过大，请先拆分再导入。');
    const note = parseNote(await file.text(), file.name);
    fill(note, true);
  }).then(() => $('kind').focus());
};

function list() {
  const filter = $('filter').value, search = $('search').value.toLowerCase().trim();
  const matches = catalog.articles.filter(article => (!filter || article.kind === filter)
    && (article.title + ' ' + article.path).toLowerCase().includes(search));
  message('library-status', matches.length ? '共 ' + matches.length + ' 篇' : '没有匹配的内容。');
  $('article-list').replaceChildren(...matches.map(article => {
    const row = document.createElement('button');
    const state = article.publication === 'draft' ? '草稿 · ' : article.publication === 'archived' ? '归档 · ' : '';
    row.append(element('span', labels[article.kind]), element('strong', state + (article.title || article.path)),
      element('small', article.path));
    row.onclick = () => openArticle(article.path);
    return row;
  }));
}
function openArticle(path) {
  if (!canReplace()) return;
  run('正在载入文章…', async () => {
    const note = await api('read', { path });
    fill(note);
    library.close();
    window.scrollTo(0, 0);
  }, library.open ? 'library-status' : 'error');
}
$('browse').onclick = () => {
  list();
  library.showModal();
};
$('close-library').onclick = () => library.close();
$('search').oninput = $('filter').onchange = list;
$('refresh').onclick = () => run('正在刷新…', async () => {
  catalog = await api('catalog');
  list();
}, 'library-status');
$('continue').onclick = () => openArticle(publishedPath);

function clearPictures() {
  for (const { url } of pictures.values()) URL.revokeObjectURL(url);
  pictures.clear();
  $('attachments').replaceChildren();
}
function addPicture(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || /[<>\\/\x00-\x1f]/.test(file.name)) {
    throw Error('请选择文件名不含特殊字符的 PNG、JPEG 或 WebP 图片。');
  }
  if (pictures.has(file.name)) throw Error('已选择同名配图，请先移除旧图。');
  const total = [...pictures.values()].reduce((sum, item) => sum + item.file.size, file.size);
  if (pictures.size >= 8 || file.size > 15 * 1024 ** 2 || total > 32 * 1024 ** 2) {
    throw Error('最多 8 张配图，单张不超过 15 MB，合计不超过 32 MB。');
  }
  const url = URL.createObjectURL(file);
  pictures.set(file.name, { file, url });
  const li = document.createElement('li'), img = document.createElement('img');
  img.src = url;
  img.alt = '';
  const insert = element('button', '插入'), remove = element('button', '移除');
  insert.type = remove.type = 'button';
  insert.onclick = () => {
    const body = $('body'), pos = body.selectionStart;
    body.setRangeText('![说明](<' + file.name + '>)', pos, body.selectionEnd, 'end');
    body.focus();
    body.setSelectionRange(pos + 2, pos + 4);
    markDirty(true);
    renderLive();
  };
  remove.onclick = () => {
    URL.revokeObjectURL(url);
    pictures.delete(file.name);
    li.remove();
    renderLive();
  };
  li.append(img, element('span', file.name), insert, remove);
  $('attachments').append(li);
  markDirty(true);
}
$('attach').onclick = () => $('images').click();
$('images').onchange = () => {
  message('error');
  try {
    for (const file of $('images').files) addPicture(file);
  } catch (error) {
    showError('error', error);
  }
  $('images').value = '';
  renderLive();
};

// Markdown is the only rendered HTML. Disable raw markup, turn links into text,
// and resolve image sources exclusively from this tab's selected files.
let markdown, timer;
function render(target, data, images = []) {
  target.replaceChildren();
  if (data.title && (data.kind !== 'knowledge' || !/^\s*#\s/.test(data.body))) {
    target.append(element('h1', data.title));
  }
  if (data.description) target.append(element('p', data.description));
  if (data.kind === 'info') {
    target.append(element('p', data.url));
    return;
  }
  if (!data.body) {
    if (!data.title) target.append(element('p', '输入正文后，这里会同步显示阅读效果。'));
    return;
  }
  const body = document.createElement('div');
  if (!markdown) body.append(element('pre', data.body));
  else {
    const sources = new Map([...pictures].map(([name, item]) => [name, item.url]));
    for (const image of images) sources.set(image.url, pictures.get(image.name)?.url);
    const content = mapOutsideCode(data.body, text => text.replace(/!\[\[([^|\]\n]+)(?:\|[^\]\n]+)?\]\]/g, '![](<$1>)'));
    body.innerHTML = markdown.render(content, { sources });
  }
  target.append(body);
}
function renderLive() {
  $('count').textContent = $('body').value.length.toLocaleString() + ' 字符';
  render($('live'), { title: $('title').value, description: $('description').value,
    kind: $('kind').value, body: $('body').value });
}
editor.oninput = () => {
  markDirty(true);
  clearTimeout(timer);
  timer = setTimeout(renderLive, 160);
};
editor.addEventListener('invalid', event => {
  if ($('extra').contains(event.target)) $('extra').open = true;
}, true);

async function preview() {
  const kind = $('kind').value, info = kind === 'info';
  const input = {
    ...editing, kind, publication: 'published', title: $('title').value.trim(),
    description: $('description').value.trim(), date: $('date').value, url: $('url').value.trim(),
    tags: $('tags').value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean),
    slug: $('slug').value || 'post-' + $('date').value.replaceAll('-', '') + '-' + crypto.randomUUID().slice(0, 8),
    ...(kind === 'knowledge' ? { topic: $('topic').value, order: Number($('order').value) } : { category: $('category').value.trim() }),
    ...(info ? { body: '', images: [] } : {
      secondaryDate: $('secondary-date').value,
      ...await prepareImages($('body').value, [...pictures.values()].map(item => item.file)),
    }),
  };
  $('slug').value = input.slug;
  const plan = await api('preview', input);
  snapshot = { input, proof: plan.proof, head: plan.head, reviewed: true };
  $('publish').textContent = '发布到' + labels[kind];
  $('operation').textContent = (editing ? '更新' : '新增') + ' · ' + labels[kind] + ' · ' + plan.images.length + ' 张配图';
  $('path').textContent = plan.path;
  $('warnings').replaceChildren(...plan.warnings.map(text => element('li', text)));
  $('raw').textContent = plan.markdown;
  $('source').open = false;
  message('publish-error');
  const body = plan.markdown.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  render($('rendered'), { ...input, body }, plan.images);
  review.showModal();
  review.querySelector('.scroll').scrollTop = 0;
}
editor.onsubmit = event => {
  event.preventDefault();
  run('正在检查正文和配图…', preview);
};
$('back').onclick = () => review.close();
review.onclose = () => { snapshot = null; };
review.oncancel = library.oncancel = event => { if (busy) event.preventDefault(); };
$('publish').onclick = async () => {
  if (busy || !snapshot) return;
  const actionLabel = $('publish').textContent;
  $('publish').textContent = '正在提交…';
  await run('正在提交…', async () => {
    const result = await api('publish', snapshot);
    markDirty(false);
    publishedPath = $('path').textContent;
    $('submitted').textContent = publishedPath;
    $('commit-link').href = result.commitUrl;
    $('site-link').href = result.url;
    editor.hidden = true;
    $('receipt').hidden = false;
    $('heading').textContent = '发布记录';
    review.close();
    $('receipt-title').focus();
    window.scrollTo(0, 0);
    // Keep the list up to date without making acknowledgement depend on another request.
    catalog.articles = catalog.articles.filter(item => item.path !== publishedPath);
    catalog.articles.unshift({ path: publishedPath, title: $('title').value, kind: $('kind').value, publication: 'published' });
  }, 'publish-error');
  $('publish').textContent = actionLabel;
};

function init() {
  if (window.markdownit) {
    markdown = window.markdownit({ html: false });
    markdown.renderer.rules.link_open = () => '<span class="link">';
    markdown.renderer.rules.link_close = () => '</span>';
    markdown.renderer.rules.image = (tokens, index, _options, env) => {
      const token = tokens[index];
      let path = token.attrGet('src') || '';
      try { path = decodeURIComponent(path); } catch { /* unresolved local image */ }
      const url = env.sources.get(path) || (!/^(?:[a-z]+:|\/)/i.test(path) && env.sources.get(path.split('/').at(-1)));
      const alt = markdown.utils.escapeHtml(token.content || path);
      return url?.startsWith('blob:') ? '<img alt="' + alt + '" src="' + markdown.utils.escapeHtml(url) + '">'
        : '<span class="image-label">图片 · ' + alt + '</span>';
    };
  }
  start();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
