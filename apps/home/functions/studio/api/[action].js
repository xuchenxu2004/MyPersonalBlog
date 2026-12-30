import { handleAuth, requireOwner } from '../../../studio-server/auth.mjs';
import { github, StudioError } from '../../../studio-server/github.mjs';
import { catalog, read, prepare } from '../../../studio-server/articles.mjs';

const headers = {
  'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex',
};
const reply = (body,status = 200) => Response.json(body,{status,headers});
const failure = (error,status) => reply({error},status);
const encoder = new TextEncoder();
async function parse(request) {
  const max = 8 * 1024 * 1024;
  const reader = request.body?.getReader();
  if (!reader) throw new StudioError('请求内容为空。');
  const parts = [];
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new StudioError('文章与配图超出大小限制。',413);
    }
    parts.push(value);
  }
  try {
    const input = await new Response(new Blob(parts)).json();
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch {}
  throw new StudioError('请求内容无效。');
}

// A 15 minute review receipt covers the exact rendered source, media, repository
// revision and authenticated session. No article or GitHub token goes in it.
async function review(token, head, plan, proof) {
  const expires = proof === undefined ? Date.now() + 900000 : Number(String(proof).split('.')[0]);
  const data = JSON.stringify(['xu-studio-v1',expires,head,plan.path,plan.markdown,
    plan.assets.map(a => [a.path,a.digest])]);
  const key = await crypto.subtle.importKey('raw',encoder.encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  if (proof === undefined) {
    const bytes = await crypto.subtle.sign('HMAC',key,encoder.encode(data));
    return expires + '.' + btoa(String.fromCharCode(...new Uint8Array(bytes)));
  }
  if (typeof proof !== 'string' || !/^\d{13}\.[A-Za-z0-9+/]{43}=$/.test(proof) || Date.now() >= expires) return false;
  const signature = Uint8Array.from(atob(proof.split('.')[1]), c => c.charCodeAt(0));
  return crypto.subtle.verify('HMAC',key,signature,encoder.encode(data));
}

// Read-only exception for the production library. No Studio token crosses origins.
async function privateReader(request, env) {
  const origin = 'https://lib.xuchenxu2004.com';
  if (request.headers.get('Origin') !== origin || request.method !== 'GET')
    return failure('仅允许知识库读取。',403);
  const send = (body, status = 200) => Response.json(body,{status,headers:{
    ...headers, 'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Credentials':'true',
    Vary:'Origin, Cookie', 'Cross-Origin-Resource-Policy':'same-site',
  }});
  try {
    await requireOwner(request,env);
  } catch (error) {
    return send({authenticated:false},error instanceof Response ? error.status : 502);
  }
  const value = new URL(request.url).searchParams.get('book');
  if (value === null) return send({authenticated:true});
  if (!/^(?:[4-9]|1\d|2[01])$/.test(value)) return send({error:'册号无效'},400);
  // Each production secret covers six consecutive books, separated by colons.
  // A book holds period-separated Drive IDs: PDF, optional guide, 16 sections.
  const offset = Number(value) - 4;
  const group = env['IELTS_DRIVE_' + (1 + Math.floor(offset / 6))];
  const ids = group?.split(':')[offset % 6]?.split('.') || [];
  const guide = value === '18' || value === '19';
  if (ids.length !== (guide ? 18 : 17) || ids.some(id => !/^[\w-]{20,80}$/.test(id)))
    return send({error:'本册尚未配置'},503);
  return send({book:value, pdf:ids[0], guide:guide ? ids[1] : null, parts:ids.slice(-16)});
}

export async function onRequest({request,env,params}) {
  const action = params.action, method = request.method;
  if (action === 'ielts') return privateReader(request,env);
  try {
    if (!['login','callback'].includes(action) && (request.headers.get('X-Xu-Studio') !== '1' ||
        !['same-origin', null].includes(request.headers.get('Sec-Fetch-Site'))))
      return failure('仅允许从发布台操作。',403);
    if (method === 'POST' && (request.headers.get('Origin') !== 'https://xuchenxu2004.com' ||
        request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'))
      return failure('仅允许本站提交 JSON。',403);
    const auth = await handleAuth(request,env,action);
    if (auth) return auth;
    if (!['catalog','read','preview','publish'].includes(action)) return failure('没有该操作。',404);
    if (method !== (action === 'catalog' ? 'GET' : 'POST')) return failure('请求方法不支持。',405);
    const token = await requireOwner(request,env);
    const repo = github(token);
    const input = method === 'POST' ? await parse(request) : {};
    if (action === 'publish' && (input.reviewed !== true || typeof input.proof !== 'string'))
      return failure('请先完成审核。',400);
    const snapshot = await repo.snapshot();
    if (action === 'catalog') return reply(await catalog(snapshot));
    if (action === 'read') return reply(await read(snapshot,input.path));
    const {head} = snapshot;
    if (action === 'publish' && input.head !== head) return failure('main 已有新提交，请核对后重新审核。',409);
    const plan = await prepare(snapshot,action === 'preview' ? input : input.input);
    if (action === 'preview') {
      const {path,markdown,images,warnings} = plan;
      return reply({head,path,markdown,images,warnings,proof:await review(token,head,plan)});
    }
    if (!(await review(token,head,plan,input.proof))) return failure('审核已过期或内容已变化，请重新审核。',409);
    return reply(await repo.publish(head,plan));
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof StudioError) return failure(error.message,error.status);
    return failure(action === 'publish' ? '尚未确认提交，请先查看 GitHub 最近提交，再决定是否重试。' : '暂时无法完成请求，请稍后重试。',502);
  }
}
