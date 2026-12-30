import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/studio/api/[action].js';
import { parseNote, prepareImages } from '../studio-content/client.mjs';
import { readNote } from '../studio-content/note.mjs';
import { catalog, read, prepare } from '../studio-server/articles.mjs';

const root = 'https://xuchenxu2004.com';
const owner = {login:'xuchenxu2004',id:182714139};
const repo = {id:1145274650,owner,full_name:owner.login+'/MyPersonalBlog',archived:false,permissions:{push:true}};
const env = {STUDIO_CLIENT_ID:'test-client-id',STUDIO_CLIENT_SECRET:'session-tests-only'};
const webp = 'UklGRi4AAABXRUJQVlA4ICIAAABQAQCdASoDAAMAAUAmJQBOgCgAAP71/Psnel/iLp7wDBAA';
const base = {kind:'blog',publication:'published',title:'中文标题',slug:'new-post',description:'摘要',
  body:'# 中文标题\n\n正文',date:'2026-12-28',category:'技术实践',tags:['文章'],images:[]};
const topic = 'topics/learning', index = 'apps/knowledge/' + topic + '/index.md';
const path = 'apps/blog/src/content/posts/previous.md';
const original = '---\ntitle: 原标题\ndate: 2026-12-20\ncategory: 写作\ndraft: false\ndescription: 示例\npinned: true\n---\n\n旧正文';
const file = {type:'blob',mode:'100644',size:120,sha:'b'.repeat(40)};
const docs = new Map([[index,'---\ntitle: 学习\n---\n'],[path,original],
  ['apps/blog/src/categories.json','["博客"]'],['apps/info/src/categories.json','["资源"]']]);
function fixture() {
  return {head:'a'.repeat(40),files:new Map([...docs.keys()].map(key => [key,file])),
    texts:async paths => new Map(paths.map(p => [p,docs.get(p)]))};
}

test('import is local and does not adopt source filenames as arbitrary paths, private fields or publish state', async () => {
  const note = parseNote('---\ntitle: 标题\nslug: ../x\nsecret: private\npublication: published\n---\n## 正文','文章.md');
  assert.deepEqual([note.slug,note.title,note.body],['','标题','## 正文']);
  for (const key of ['secret','publication','editDigest','editPath','kind']) assert.ok(!(key in note));
  assert.throws(() => parseNote('---js\ntitle: 标题\n---\n正文'));
  await assert.rejects(prepareImages('正文',[{name:'私人照.png',size:50}]), /移除/);
});

test('catalog only includes ordinary articles, locks edits to their original revision and preserves frontmatter',async()=>{
  const snapshot = fixture();
  snapshot.files.set('private-inbox/entries/private.md',file);
  snapshot.files.set('apps/info/src/content/resources/template.md',file);
  const list = await catalog(snapshot);
  assert.deepEqual(list.articles.map(a => a.title),['原标题']);
  assert.deepEqual(list.topics,[{path:topic,label:'学习'}]);
  assert.deepEqual(list.blogCategories,['博客','写作']);
  const input = await read(snapshot,path);
  const result = await prepare(snapshot,{...input,title:'新标题'});
  assert.equal(readNote(result.markdown).data.pinned,true);
  for (const changes of [{editDigest:'stale'},{slug:'moved'},{editPath:undefined},{kind:'info'}])
    await assert.rejects(prepare(snapshot,{...input,...changes}),e=>e.status===409);
  for (const value of [index,'private-inbox/entries/private.md','package.json','apps/blog/src/content/posts/../index.md'])
    await assert.rejects(read(snapshot,value),e=>e.status===404);
});

test('published Markdown matches all three site formats, and info never includes imported notebook bodies',async()=>{
  const snapshot = fixture();
  const blog = await prepare(snapshot,base);
  assert.equal(readNote(blog.markdown).data.draft,false);
  assert.equal(readNote(blog.markdown).body,'正文');
  const doc = await prepare(snapshot,{...base,kind:'knowledge',topic});
  assert.equal(doc.url,'https://lib.xuchenxu2004.com/topics/learning/new-post/');
  assert.equal(readNote(doc.markdown).body,base.body);
  const info = await prepare(snapshot,{...base,kind:'info',url:'https://example.org/',body:'未发布原文'});
  assert.equal(readNote(info.markdown).data.published,true);
  assert.doesNotMatch(info.markdown,/未发布原文/);
  assert.equal(info.url,'https://info.xuchenxu2004.com/resources/new-post/');
});

test('validation blocks private or hidden targets, unsupported links, unsafe filenames and invalid images',async()=>{
  const snapshot = fixture();
  for (const changes of [
    {kind:'private'}, {publication:'draft'}, {publication:'archived'}, {slug:'../other'}, {slug:'index'},
    {kind:'knowledge',topic:'topics/no-such-topic'}, {kind:'knowledge',topic:'topics/../other'},
    {slug:'previous'}, {date:'2026-02-30'}, {body:'请看 [[私人笔记]]'}, {body:'<script>alert(1)</script>'},
    {body:'![图](file:///a.png)'}, {body:'![图](/media/absent.png)'}, {url:'javascript:void(0)'},
    {body:'![[a.png]]',images:[{name:'a.png',base64:'AA=='}]}, {images:[{name:'a.png',base64:webp}]},
  ]) await assert.rejects(prepare(snapshot,{...base,...changes}));
  const plan = await prepare(snapshot,{...base,body:'![[a.png|示意图]]\n\n`![[example.png]]`',images:[{name:'a.png',base64:webp}]});
  assert.match(plan.markdown,/!\[示意图\]\(\/media\/new-post\/[a-f0-9]{20}\.webp\)/);
  assert.equal(plan.assets.length,1);
  assert.equal(plan.assets[0].path,'apps/blog/public'+plan.images[0].url);
});

function call(action, body, cookie='', headers={}, params='') {
  const request = new Request(root+'/studio/api/'+action+params,{
    method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),
    headers:{Origin:root,'X-Xu-Studio':'1','Content-Type':'application/json',cookie,...headers},
  });
  return onRequest({request,params:{action},env});
}

test('end-to-end route requires owner, review and same-origin. Only exact preview plus its assets are committed once',async t=>{
  const session = 'test-session-publish';
  const state = {head:fixture().head,tree:'c'.repeat(40),commits:[]};
  const origin = 'https://api.github.com', repoUrl = origin+'/repos/'+repo.full_name;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if (url==='https://github.com/login/oauth/access_token') return Response.json({access_token:session});
    assert.equal(options.headers.Authorization,'Bearer '+session);
    if (url===origin+'/user') return Response.json(owner);
    if (url===repoUrl) return Response.json(repo);
    if (url===repoUrl+'/commits/main') return Response.json({sha:state.head,commit:{tree:{sha:state.tree}}});
    if (url===repoUrl+'/git/trees/'+state.tree+'?recursive=1')
      return Response.json({sha:state.tree,tree:[{path,...file}],truncated:false});
    if (url===origin+'/graphql') {
      const {query,variables} = JSON.parse(options.body);
      if (query.startsWith('query')) return Response.json({data:{repository:{f0:{text:original,isTruncated:false}}}});
      assert.match(query,/createCommitOnBranch/);
      assert.equal(variables.input.expectedHeadOid,state.head);
      state.commits.push(variables.input);
      state.head='d'.repeat(40);
      return Response.json({data:{createCommitOnBranch:{commit:{oid:state.head}}}});
    }
    throw Error('unexpected URL');
  });
  assert.equal((await call('publish',{})).status,401);
  assert.equal((await call('publish',{},'',{Origin:'https://elsewhere.test'})).status,403);
  assert.equal((await call('preview',{},'',{'X-Xu-Studio':''})).status,403);
  assert.equal((await call('publish')).status,405);
  const login=await call('login');
  const challenge=new URL(login.headers.get('location')).searchParams.get('state');
  const callback=await call('callback',undefined,login.headers.get('set-cookie').split(';')[0],{},'?code=test&state='+challenge);
  const cookie=callback.headers.getSetCookie()[1].split(';')[0];
  const loaded=await (await call('read',{path},cookie)).json();
  assert.equal(loaded.title,'原标题');
  const input = {...base,body:'![[picture.jpeg]]\n正文',images:[{name:'picture.jpeg',base64:webp}]};
  const plan=await (await call('preview',input,cookie)).json();
  assert.equal(plan.path,'apps/blog/src/content/posts/new-post.md');
  assert.doesNotMatch(JSON.stringify(plan), /test-session-publish|session-tests-only/);
  const post={input,proof:plan.proof,head:plan.head,reviewed:true};
  assert.equal((await call('publish',{...post,reviewed:false},cookie)).status,400);
  for(const changes of [{input:{...input,title:'变更标题'}},{proof:'invalid'},{head:'changed'}])
    assert.equal((await call('publish',{...post,...changes},cookie)).status,409);
  assert.equal(state.commits.length,0);
  const published=await (await call('publish',post,cookie)).json();
  assert.equal(published.sha,state.head);
  assert.equal(published.url,'https://blog.xuchenxu2004.com/posts/new-post/');
  assert.equal((await call('publish',post,cookie)).status,409);
  assert.equal(state.commits.length,1);
  const [commit]=state.commits;
  assert.deepEqual(commit.branch,{repositoryNameWithOwner:repo.full_name,refName:'refs/heads/main'});
  assert.equal(commit.fileChanges.additions.length,2);
  assert.equal(Buffer.from(commit.fileChanges.additions[0].contents,'base64').toString(),plan.markdown);
  assert.equal(commit.fileChanges.additions[1].path,'apps/blog/public'+plan.images[0].url);
});

test('中文、英文首页与发布台使用同一显示名', () => {
  const readPage = path => readFileSync(new URL('../dist/' + path + 'index.html', import.meta.url), 'utf8');
  const name = readPage('').match(/<title>([^<]+) · 个人主页<\/title>/)?.[1];
  assert.equal(name, 'XUCHENXU2004');
  for (const path of ['', 'en/']) {
    const page = readPage(path);
    const heading = page.match(/<h1\b[^>]*>(.*?)<\/h1>/s)?.[1];
    const wordmark = page.match(/<a\b[^>]*class="wordmark"[^>]*>([^<]+)<\/a>/);
    assert.equal(heading?.match(/<(?:em|span)\b[^>]*>([^<]+)</)?.[1], name, '/' + path + ' 首页问候语');
    assert.equal(wordmark?.[1], name, '/' + path + ' 导航显示名');
    assert.ok(wordmark[0].includes('aria-label="' + name + '"'), '/' + path + ' 导航无障碍标签');
  }
  assert.ok(readPage('studio/').includes('<title>' + name + ' Studio · 内容发布台</title>'));
});

test('production assets expose only the page, assets and restricted API route',()=>{
  const dist = path => readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
  const html=dist('studio/index.html');
  assert.match(dist('index.html'),/href="\/studio\/"/);
  assert.ok(dist('studio/markdown-it.min.js').length>100000);
  assert.match(html,/<button[^>]*id="publish"[^>]*>确认发布<\/button>/);
  assert.match(html,/提交到 main 分支后将自动部署并公开/);
  assert.doesNotMatch(html,/<script(?![^>]*src=)|<style|STUDIO_CLIENT_SECRET|__PUBLISHER_TOKEN__/);
  assert.deepEqual(JSON.parse(dist('_routes.json')).include,['/studio/api/*']);
  assert.match(dist('_headers'),/frame-ancestors 'none'/);
});
