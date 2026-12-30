import http from 'node:http';
import { blogBuildArgs, buildBlog, themeState } from './themes.mjs';
import { randomUUID } from 'node:crypto';
import { readFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { publish } from './git-publish.mjs';
import { ROOT, catalog, parseImport, prepare, commit, getTemplate, listInbox, getInboxEntry, setInboxStatus, auditMedia, listArticles, getArticle, listArticleVersions, prepareArticleRestore } from './publisher.mjs';

const PORT = 4180;
const ORIGIN = 'http://127.0.0.1:' + PORT;
const token = randomUUID();
const plans = new Map();
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/themes/': ['themes.html', 'text/html; charset=utf-8'],
  '/themes/themes.js': ['themes.js', 'text/javascript; charset=utf-8'],
  '/themes/themes.css': ['themes.css', 'text/css; charset=utf-8'],
  '/vendor/markdown-it.min.js': ['vendor/markdown-it.min.js', 'text/javascript; charset=utf-8'],
  '/live-preview.js': ['live-preview.js', 'text/javascript; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
};
const deployment = {
  PUBLIC_HOME_URL: 'http://127.0.0.1:4173',
  PUBLIC_KNOWLEDGE_URL: 'http://127.0.0.1:4174',
  PUBLIC_BLOG_URL: 'http://127.0.0.1:4175',
  PUBLIC_INFO_URL: 'http://127.0.0.1:4176',
  ASTRO_TELEMETRY_DISABLED: '1',
};
let building = false;
let preparing = false;
let publishing = false;
function reply(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
function prune() {
  const now = Date.now();
  for (const [key, item] of plans) if (item.expires < now) plans.delete(key);
  while (plans.size >= 12) {
    const next = [...plans].find(([, item]) => !item.pending);
    if (!next) throw Error('请先处理待推送的本地提交。');
    plans.delete(next[0]);
  }
}
function registerPlan(res,plan) {
  prune();
  const id=randomUUID();
  plans.set(id,{plan,expires:Date.now()+15*60*1000});
  const images=plan.assets.map(a=>({name:a.source,sources:a.sources,path:a.relative,size:a.bytes.length,originalBytes:a.originalBytes,width:a.width,height:a.height,originalWidth:a.originalWidth,originalHeight:a.originalHeight,frames:a.frames,alreadyExists:a.alreadyExists,preview:'data:image/webp;base64,'+a.bytes.toString('base64')}));
  return reply(res,200,{id,path:plan.relative,markdown:plan.markdown,images,warnings:plan.warnings,exists:plan.previousDigest!==null,kind:plan.kind,publication:plan.publication,restore:plan.restore===true});
}
async function json(req, limit = 2 * 1024 * 1024) {
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('请求超过大小限制。');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
async function build(kind, request = { action: 'rebuild' }) {
  if (!['blog','knowledge','info'].includes(kind)) throw new Error('私人收件箱不参与构建。');
  if (building) throw new Error('已有构建正在进行，请等待完成。');
  building = true;
  try {
    const run = (theme, output) => new Promise((resolve, reject) => {
      const args = theme ? blogBuildArgs(output) : ['--dir', 'apps/' + kind, 'build'];
      const env = { ...process.env, ...deployment };
      // Local checks use installed dependencies. Only Pages needs the root install step.
      if (kind === 'knowledge') env.KNOWLEDGE_OUTPUT_DIR = '.vitepress/dist';
      const child = spawn('pnpm', args, { cwd: ROOT, env, shell: false });
      let log = '', timedOut = false;
      const add = chunk => { log = (log + String(chunk)).slice(-5000); };
      child.stdout.on('data', add); child.stderr.on('data', add);
      const timer = setTimeout(() => { timedOut=true; child.kill('SIGTERM'); }, 120000);
      child.on('error', error => { clearTimeout(timer); reject(error); });
      child.on('close', code => { clearTimeout(timer); resolve({ ok: !timedOut && code === 0, log, message: timedOut ? '构建超时。' : code === 0 ? '本地静态构建通过。' : '构建未通过，请查看日志。' }); });
    });
    return await (kind === 'blog' ? buildBlog(request, run) : run());
  } finally { building = false; }
}
export async function handlePublisherRequest(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-src http://127.0.0.1:4175; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.headers.host !== '127.0.0.1:' + PORT) return reply(res, 403, { error: '仅允许通过 127.0.0.1 访问。' });
  const pathname = new URL(req.url, ORIGIN).pathname;
  try {
    if (req.method === 'GET' && pathname.startsWith('/preview-media/')) {
      // Read only ordinary raster files already located in the chosen public/media tree.
      const parts=pathname.slice('/preview-media/'.length).split('/').map(decodeURIComponent);
      const site=parts.shift();
      if(!['blog','knowledge'].includes(site)||!parts.length||parts.some(p=>!p||p==='.'||p==='..'||/[\\/\x00-\x1f]/.test(p)))return reply(res,404,{error:'图片不可用。'});
      const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp'};
      const ext=parts.at(-1).split('.').at(-1).toLowerCase();
      if(!Object.hasOwn(types,ext))return reply(res,404,{error:'图片不可用。'});
      let file=ROOT;
      try{
        for(const segment of ['apps',site,'public','media',...parts]){
          file=join(file,segment);
          if(lstatSync(file).isSymbolicLink())throw new Error('symlink');
        }
        const stat=lstatSync(file);
        if(!stat.isFile()||stat.size>24*1024*1024)throw new Error('invalid image');
        const bytes=readFileSync(file);
        res.writeHead(200,{'Content-Type':types[ext]});return res.end(bytes);
      }catch{return reply(res,404,{error:'图片不可用。'});}
    }
    if (req.method === 'GET' && Object.hasOwn(files, pathname)) {
      const [name, type] = files[pathname];
      let content = readFileSync(new URL('public/' + name, import.meta.url), 'utf8');
      if (pathname === '/' || pathname === '/themes/') content = content.replace('__PUBLISHER_TOKEN__', token);
      res.writeHead(200, { 'Content-Type': type });
      return res.end(content);
    }
    if (['/api/catalog','/api/inbox','/api/media','/api/articles','/api/themes'].includes(pathname) && req.method === 'GET') {
      if (req.headers['x-publisher-token'] !== token) return reply(res, 403, { error: '本地页面凭证失效，请刷新。' });
      if (pathname === '/api/themes') return reply(res, 200, themeState());
      return reply(res, 200, pathname === '/api/catalog' ? catalog() : pathname === '/api/media' ? await auditMedia() : pathname === '/api/articles' ? listArticles() : listInbox());
    }
    if (req.method !== 'POST' || !pathname.startsWith('/api/')) return reply(res, 404, { error:'不存在的路径。' });
    if (req.headers.origin !== ORIGIN || req.headers['x-publisher-token'] !== token || !req.headers['content-type']?.startsWith('application/json')) return reply(res, 403, { error: '仅允许在本地发布台内操作。' });
    // Originals are submitted solely to this loopback server and kept in
    // memory. Only a reviewed, re-encoded plan can be written to disk.
    if (pathname === '/api/preview') {
      if(preparing)return reply(res,409,{error:'已有审核预览正在处理，请稍候。'});
      preparing=true;
      try{
        const input=await json(req,68*1024*1024);
        const plan = await prepare(input);
        return registerPlan(res,plan);
      }finally{preparing=false;}
    }
    const input = await json(req);
    if (pathname === '/api/articles/read') return reply(res,200,getArticle(input.path));
    if (pathname === '/api/articles/versions') return reply(res,200,listArticleVersions(input.path));
    if (pathname === '/api/articles/restore-preview') return registerPlan(res,prepareArticleRestore(input.path,input.id,input.digest));
    if (pathname === '/api/template') return reply(res, 200, getTemplate(input.kind));
    if (pathname === '/api/inbox/read') return reply(res, 200, getInboxEntry(input.slug));
    if (pathname === '/api/inbox/status') return reply(res, 200, setInboxStatus(input.slug, input.digest, input.status));
    if (pathname === '/api/import') return reply(res, 200, parseImport(input.markdown, input.name));
    if (pathname === '/api/commit' || pathname === '/api/publish') {
      if (publishing) return reply(res, 409, { error: '正在发布，请等待本次操作完成。' });
      const item = plans.get(input.id);
      if (!item || item.expires < Date.now()) throw new Error('预览已失效，请重新生成。');
      if (input.reviewed !== true) throw new Error('请确认已审核即将写入的内容。');
      if (pathname === '/api/publish') {
        if (Object.keys(input).some(key => !['id', 'reviewed', 'allowReplace'].includes(key)))
          throw new Error('发布只接受审核预览编号和确认选项。');
        publishing = true;
        try {
          const result = await publish(item, input.allowReplace === true);
          plans.delete(input.id);
          return reply(res, 200, result);
        } catch (error) {
          const detail = { error: error.message };
          if (item.saved) {
            Object.assign(detail, item.saved, { saved: true });
            if (item.pending) {
              item.expires = Date.now() + 15 * 60 * 1000;
              plans.set(input.id, item);
              const { sha } = item.pending;
              Object.assign(detail, { sha, retryable: true, commitUrl: 'https://github.com/xuchenxu2004/MyPersonalBlog/commit/' + sha });
            } else {
              plans.delete(input.id);
              detail.error = '已保存至本机。' + detail.error;
            }
          }
          return reply(res, 400, detail);
        } finally { publishing = false; }
      }
      if (item.pending) throw new Error('已生成本地提交，请重试推送或检查 Git 历史。');
      const result = commit(item.plan, input.allowReplace === true);
      plans.delete(input.id);
      return reply(res, 200, result);
    }
    if (pathname === '/api/themes') {
      if (input.action !== 'preview') throw new Error('无效的主题操作。');
      return reply(res, 200, await build('blog', input));
    }
    if (pathname === '/api/build') return reply(res, 200, await build(input.kind));
    return reply(res, 404, { error: '不存在的操作。' });
  } catch (error) {
    return reply(res, 400, { error: error instanceof Error ? error.message : '操作失败。' });
  }
}

if (import.meta.main) http.createServer(handlePublisherRequest).listen(PORT, '127.0.0.1', () => console.log('XUCHENXU2004 本地内容发布台：' + ORIGIN + '/\n仅本机可访问。保存只写本机，确认发布后推送至 GitHub main。'));
