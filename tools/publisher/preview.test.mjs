import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {Readable} from 'node:stream';
import {handlePublisherRequest} from './server.mjs';

const sandbox={};
sandbox.window=sandbox;
vm.createContext(sandbox);
for(const file of ['vendor/markdown-it.min.js','live-preview.js']){
  vm.runInContext(readFileSync(new URL('public/'+file,import.meta.url),'utf8'),sandbox);
}
const {render,stripFrontmatter}=sandbox.StudioPreview;

test('实时 Markdown 渲染结构、表格、任务与代码，保留 Mermaid 源码提示',()=>{
  const html=render('# 标题\n\n**加粗** *斜体* ~~删除~~\n\n> 引用\n\n- [x] 完成\n- [ ] 待办\n\n| 名称 | 值 |\n|---|---|\n| A | B |\n\n```mermaid\nflowchart TD\nA-->B\n```');
  for(const text of ['<h1>标题</h1>','<strong>加粗</strong>','<em>斜体</em>','<s>删除</s>','<blockquote>','<input type="checkbox" disabled checked','<table>','<td>B</td>','Mermaid 流程图','flowchart TD'])assert.ok(html.includes(text),text);
  assert.equal(stripFrontmatter('---\ntitle: 示例\n---\n\n# 标题'),'# 标题');
});
test('预览只显示已选择的附件及限定公共媒体，不发出外部图片请求或执行 HTML',()=>{
  const context={kind:'blog',selected:new Map([['a.png','blob:http://127.0.0.1:4180/test']]),processed:new Map([['/media/test.webp','data:image/webp;base64,AAAA']])};
  const html=render('![[a.png|500]]\n\n![图](/media/folder/my%20photo.png)\n\n![转换](/media/test.webp)\n\n![外部](https://example.com/x.png)\n\n![越权](/media/%2e%2e/private.png)\n\n<img src=x onerror=alert(1)>\n\n[链接](https://example.com)\n\n`![[a.png]]`',context);
  assert.match(html,/src="blob:http:\/\/127\.0\.0\.1:4180\/test"[^>]+width="500"/);
  assert.ok(html.includes('src="/preview-media/blog/folder/my%20photo.png"'));
  assert.ok(html.includes('src="data:image/webp;base64,AAAA"'));
  assert.ok(!html.includes('src="https://example.com'));
  assert.ok(!html.includes('src="/preview-media/blog/../'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('href='));
  assert.ok(html.includes('<code>![[a.png]]</code>'));
});
test('预览资源只通过明确的本地资源路由提供，并禁止路径越界',async()=>{
  const request=async url=>{
    const req=Readable.from([]);Object.assign(req,{url,method:'GET',headers:{host:'127.0.0.1:4180'}});
    const result={headers:{}};await handlePublisherRequest(req,{setHeader(k,v){result.headers[k]=v},writeHead(status){result.status=status},end(body){result.body=body}});return result;
  };
  for(const path of ['/vendor/markdown-it.min.js','/live-preview.js'])assert.equal((await request(path)).status,200);
  const panel=await request('/');
  assert.match(panel.body,/id="live-markdown"/);
  assert.match(panel.body,/id="reading-settings"/);
  assert.match(panel.body,/<dialog[^>]+id="global-search-dialog"/);
  assert.match(panel.body,/id="article-category"/);
  assert.match(panel.body,/id="article-tag"/);
  assert.match(panel.body,/id="article-sort"/);
  assert.match(panel.body,/id="sidebar-toggle"[^>]+aria-expanded="true"[^>]+aria-controls="studio-sidebar"/);
  assert.match(panel.headers['Content-Security-Policy'],/img-src 'self' data: blob:/);
  for(const path of ['/preview-media/private/a.png','/preview-media/blog/%2e%2e%2fprivate.png','/preview-media/blog/secret.md','/preview-media/blog/does-not-exist.png'])assert.equal((await request(path)).status,404,path);
});

test('阅读偏好使用大字号默认值，恢复和读取时规范化非法值',()=>{
  const {defaults,normalize}=sandbox.StudioReading;
  assert.equal(defaults.size,19);
  assert.equal(defaults.layout,'split');
  assert.equal(normalize(null).size,19);
  const adjusted=normalize({paper:'cream',layout:'reading',size:26,line:21,spacing:14,chinese:'serif',latin:'mono',table:'scroll',top:'none'});
  assert.deepEqual(JSON.parse(JSON.stringify(adjusted)),{paper:'cream',layout:'reading',top:'none',table:'scroll',chinese:'serif',latin:'mono',size:26,line:21,spacing:14});
  const invalid=normalize({paper:'url(https://example.com)',layout:'hidden',table:'x',size:200,line:-10,spacing:'invalid'});
  assert.equal(invalid.paper,'auto');assert.equal(invalid.layout,'split');assert.equal(invalid.table,'auto');
  assert.equal(invalid.size,28);assert.equal(invalid.line,14);assert.equal(invalid.spacing,10);
  assert.equal(normalize({size:null}).size,19);
});

test('阅读表格保留语义且可通过独立容器滚动',()=>{
  const html=render('| 名称 | 值 |\n|---|---|\n| A | B |');
  assert.match(html,/<div class="md-table-wrap"><table>/);
  assert.match(html,/<thead>/);
  assert.match(html,/<\/table><\/div>/);
});

test('全局侧栏可独立隐藏，编辑器阅读模式与审核模式保持兼容',()=>{
  const {sidebarHidden}=sandbox.StudioReading;
  assert.equal(sidebarHidden(false,'home','live','reading'),false);
  assert.equal(sidebarHidden(true,'home','live','split'),true);
  assert.equal(sidebarHidden(false,'editor','live','split'),false);
  assert.equal(sidebarHidden(false,'editor','live','wide'),true);
  assert.equal(sidebarHidden(false,'editor','live','reading'),true);
  assert.equal(sidebarHidden(false,'editor','review','reading'),false);
  assert.equal(sidebarHidden(true,'editor','review','reading'),true);
});

test('全局搜索可按多个关键词、分类、标签及站点筛选且保留私人范围',()=>{
  const {matches,filter,sort}=sandbox.StudioCatalog;
  const entries=[
    {kind:'blog',title:'Markdown 入门',description:'排版技巧',tags:['写作'],category:'技术',publication:'published',date:'2026-12-01',modifiedAt:'2026-12-20',slug:'markdown'},
    {kind:'knowledge',title:'Markdown 表格',tags:['写作','笔记'],category:'前端',publication:'draft',date:'2026-12-19',modifiedAt:'2026-12-19',slug:'table'},
    {kind:'private',title:'私人阅读',description:'markdown',tags:['笔记'],date:'2026-12-22',status:'unread',slug:'private'},
  ];
  assert.ok(matches(entries[0],'ＭＡＲＫＤＯＷＮ 排版'));
  assert.ok(!matches(entries[0],'markdown 表格'));
  assert.equal(filter(entries,{query:'Markdown',site:'all'}).length,3);
  assert.equal(filter(entries,{site:'private'})[0].slug,'private');
  assert.equal(filter(entries,{publication:'draft',tag:'笔记',category:'前端'})[0].slug,'table');
  assert.equal(filter(entries,{category:'技术',site:'knowledge'}).length,0);
  assert.equal(sort(entries,'modified')[0].slug,'private');
  assert.equal(sort(entries,'date')[1].slug,'table');
  assert.equal(sort(entries,'oldest')[0].slug,'markdown');
  assert.equal(entries[0].slug,'markdown');
});

test('导入完成前继续编辑保留新内容，取消后可以重新选择文件', async () => {
  const controls = new Map();
  function control(id) {
    if (!controls.has(id)) controls.set(id, {
      value: '', options: [], addEventListener() {}, replaceChildren() {}, append() {}, setAttribute() {},
    });
    return controls.get(id);
  }
  const radio = {value:'private'};
  const document = {
    documentElement:{dataset:{}}, getElementById:control, addEventListener() {},
    querySelector: selector => selector.includes('input') ? radio : control(selector),
    querySelectorAll: () => [],
  };
  const context = vm.createContext({
    document, location:{hash:'#editor'}, window:{addEventListener() {}, scrollTo() {}},
    setTimeout() {}, clearTimeout() {},
    fetch: async url => {
      if (url === '/api/catalog') return new Promise(() => {});
      assert.equal(url, '/api/import');
      return {ok:true, json:async () => ({body:'文件正文',ignoredFields:[]})};
    },
  });
  vm.runInContext(readFileSync(new URL('public/app.js', import.meta.url),'utf8'),context);
  const file = {name:'test.md', size:12, text:async () => '文件正文'};
  const pending = context.importNote(file);
  assert.equal(control('import').disabled,true);
  control('body').value='刚输入的文字';
  context.invalidate();
  await pending;
  assert.equal(control('body').value,'刚输入的文字');
  assert.match(control('edit-error').textContent,/已保留当前内容/);
  assert.equal(control('import').disabled,false);
  assert.equal(control('preview-button').disabled,false);
  control('body').value='';
  await context.importNote(file);
  assert.equal(control('body').value,'文件正文');
  assert.equal(control('edit-error').textContent,'');
});

test('审核页只对可发布文章开放推送，连点不会重复提交，重新载入后显示回执', async () => {
  const controls = new Map();
  function get(id) {
    if (!controls.has(id)) controls.set(id, {
      value: '', options: [], addEventListener() {}, replaceChildren() {}, append() {}, insertBefore() {},
      setAttribute() {}, querySelectorAll() { return []; },
    });
    return controls.get(id);
  }
  const radio = { value: 'private' };
  const document = {
    documentElement: { dataset:{} }, getElementById: get, addEventListener() {},
    querySelector: s => s.includes('input') ? radio : get('token'),
    querySelectorAll: () => [], createElement: () => ({append(){}}),
  };
  const requests = [];
  const context = vm.createContext({
    document, location:{hash:'#editor'}, window:{addEventListener(){},scrollTo(){}},
    setTimeout(){}, clearTimeout(){},
    fetch: async (url,options) => {
      if (url === '/api/publish') {
        requests.push(JSON.parse(options.body));
        return {ok:true,json:async()=>({sha:'abcdef123456',url:'https://example.org/',commitUrl:'https://github.com/',path:'test.md',images:[]})};
      }
      if (url === '/api/articles/read') return {ok:true,json:async()=>({
        title:'回执',kind:'blog',slug:'test',relative:'test.md',publication:'published',ignoredFields:[],body:'测试',
      })};
      return new Promise(()=>{});
    },
  });
  vm.runInContext(readFileSync(new URL('public/app.js', import.meta.url),'utf8'),context);
  const plan = {id:'review',kind:'blog',publication:'published',images:[],warnings:[],markdown:'正文'};
  for (const props of [{kind:'private'},{publication:'draft'},{publication:'archived'},{restore:true}]) {
    context.renderReview({...plan,...props});
    assert.equal(get('online-action').hidden,true);
    assert.equal(get('save').className,'button primary');
  }
  context.renderReview(plan);
  assert.equal(get('online-action').hidden,false);
  assert.equal(get('publish-now').textContent,'发布到博客');
  assert.equal(get('save').className,'button');
  assert.equal(get('publish-now').disabled,true);
  get('reviewed').checked=true;
  context.updateSave();
  await Promise.all([context.writeReviewed(true),context.writeReviewed(true)]);
  assert.deepEqual(requests,[{id:'review',reviewed:true,allowReplace:false}]);
  assert.equal(get('review-panel').hidden,false);
  assert.equal(get('online-receipt').hidden,false);
  assert.match(get('saved').textContent,/已推送至 GitHub/);
  assert.doesNotMatch(get('saved').textContent,/重新载入失败/);
});
