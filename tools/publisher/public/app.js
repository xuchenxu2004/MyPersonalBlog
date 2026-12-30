const $ = id => document.getElementById(id);
const token = document.querySelector('meta[name="publisher-token"]').content;
const form = $('editor');
let catalog = { topics: [], blogCategories: [], resourceCategories: [], tagSuggestions: [] };
let selectedImages = [];
let plan = null;
let revision = 0;
let cleanRevision = -1;
let writtenKind = null;
let writing = false;
let building = false;
let importing = false;
let inboxEntries = [];
let inboxSkipped = 0;
let loadedEntry = null;
let loadedArticle = null;
let articleEntries = [];
let articlesLoaded = false;
let currentView = '';
let articleSkipped = 0;
let refreshingArticles = false;
let historyPath = null;
let historyRequest = 0;
let completedEntry = null;
let suggestedKind = '';
let refreshingInbox = false;
let refreshingMedia = false;
let mediaAudit = null;
const imageLimits={count:12, individual:24*1024*1024, total:48*1024*1024};
let importedDates = {};
let dateValues = {};
let currentDateKind = null;
const primaryDateKeys = {private:'captured',knowledge:'updated',blog:'date',info:'added'};
const secondaryDateKeys = {knowledge:'created',blog:'updated'};
const kindNames = {private:'私人收件箱',knowledge:'知识库',blog:'博客',info:'精选信息'};
const publicationNames={draft:'草稿',published:'可发布',archived:'已归档'};
const statusNames = {unread:'未读',reading:'整理中',processed:'已整理',archived:'已归档'};
const kind = () => document.querySelector('input[name="kind"]:checked').value;
const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
$('date').value = today();
const fields = ['title','description','slug','date','secondary-date','category','order','url','tags','body','topic','entry-status','image-profile','publication'];
const previewPorts = { knowledge: 4174, blog: 4175, info: 4176 };

async function api(path, data) {
  const options = { method: data === undefined ? 'GET' : 'POST', headers: { 'X-Publisher-Token':token } };
  if (data !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }
  const res = await fetch('/api/' + path, options);
  const result = await res.json();
  if (!res.ok) throw Object.assign(new Error(result.error || '请求失败。'), {detail:result});
  return result;
}
function error(id, message) { const el=$(id);el.textContent=message||'';el.hidden=!message; }
function list(id, values) {
  const target=$(id); target.replaceChildren();
  for (const value of values) { const li=document.createElement('li');li.textContent=value;target.append(li); }
}
// Live reading preview is separate from the server-verified writing plan.
let liveTimer;
const liveObjectUrls = new Map();
function switchPreview(mode) {
  const live=mode==='live';
  document.documentElement.dataset.previewMode=live?'live':'review';
  window.StudioReading?.syncLayout();
  $('live-preview-panel').hidden=!live;
  $('review-panel').hidden=live;
  $('show-live').setAttribute('aria-pressed',String(live));
  $('show-review').setAttribute('aria-pressed',String(!live));
}
function renderLivePreview() {
  if (!window.StudioPreview) {
    $('live-markdown').textContent='Markdown 渲染器未加载，请重启发布台并刷新。';
    return;
  }
  for(const [file,url] of liveObjectUrls)if(!selectedImages.includes(file)){URL.revokeObjectURL(url);liveObjectUrls.delete(file);}
  for(const file of selectedImages)if(!liveObjectUrls.has(file))liveObjectUrls.set(file,URL.createObjectURL(file));
  const selected=new Map([...liveObjectUrls].map(([file,url])=>[StudioPreview.imageName(file.name),url]));
  const title=$('title').value.trim(), description=$('description').value.trim(), body=$('body').value;
  $('live-title').textContent=title;$('live-title').hidden=!title;
  $('live-description').textContent=description;$('live-description').hidden=!description;
  $('live-empty').hidden=Boolean(title||description||body.trim());
  if(body.length>500000){$('live-markdown').textContent='正文超过实时预览大小限制（500 KB），请拆分文章。';return;}
  $('live-markdown').innerHTML=StudioPreview.render(body,{kind:kind(),selected});
}
function scheduleLivePreview() {
  clearTimeout(liveTimer);liveTimer=setTimeout(renderLivePreview,140);
}
$('show-live').addEventListener('click',()=>{switchPreview('live');renderLivePreview();});
$('show-review').addEventListener('click',()=>switchPreview('review'));
window.addEventListener('pagehide',event=>{if(!event.persisted)for(const url of liveObjectUrls.values())URL.revokeObjectURL(url);});
function invalidate() {
  revision++;
  scheduleLivePreview();
  plan=null;
  $('empty-preview').hidden=false;
  $('preview').hidden=true;
  $('asset-list').replaceChildren();
  $('save').disabled=true;
  $('saved').hidden=true;
  $('online-receipt').hidden=true;
  $('build-area').hidden=true;
  $('source-actions').hidden=true;
  error('review-error','');
}
function options(select, options) {
  const previous=select.value;
  select.replaceChildren();
  for (const item of options) {
    const opt=document.createElement('option');opt.value=item.path;opt.textContent=item.label;select.append(opt);
  }
  if ([...select.options].some(o=>o.value===previous))select.value=previous;
}
function configureDates(value) {
  if(currentDateKind!==value){
    if(currentDateKind)dateValues[currentDateKind]={primary:$('date').value,secondary:$('secondary-date').value};
    const saved=dateValues[value];
    $('date').value=saved?.primary??(importedDates[primaryDateKeys[value]]||today());
    $('secondary-date').value=saved?.secondary??(importedDates[secondaryDateKeys[value]]||'');
    currentDateKind=value;
  }
  $('secondary-date-field').hidden=!secondaryDateKeys[value];
  $('secondary-date-label').textContent=value==='blog'?'修订日期（可选）':'创建日期（可选）';
}
function resetDates(dates={}) {
  importedDates=dates;
  dateValues={};currentDateKind=null;
  configureDates(kind());
}
function getDateHints() {
  const hints={...importedDates};
  for(const [target,values] of Object.entries(dateValues)){
    if(target==='private')continue;
    if(values.primary)hints[primaryDateKeys[target]]=values.primary;
    if(secondaryDateKeys[target]&&values.secondary)hints[secondaryDateKeys[target]]=values.secondary;
  }
  return hints;
}
const enteredTags = () => $('tags').value.split(/[,，]/).map(t=>t.trim()).filter(Boolean);
const tagKey = value => value.normalize('NFKC').replace(/^#+\s*/,'').trim().toLowerCase();
function renderTagOptions() {
  const current=new Set(enteredTags().map(tagKey));
  const search=tagKey($('tag-search').value);
  const matches=(catalog.tagSuggestions??[]).filter(t=>tagKey(t.label).includes(search));
  const container=$('tag-options');container.replaceChildren();
  for(const tag of matches.slice(0,50)){
    const button=document.createElement('button');button.type='button';button.className='tag-option';
    const selected=current.has(tagKey(tag.label));
    button.textContent=tag.label+(tag.count?' · '+tag.count:'');
    button.setAttribute('aria-pressed',String(selected));
    button.disabled=writing;
    button.addEventListener('click',()=>{
      const values=enteredTags();const key=tagKey(tag.label);
      $('tags').value=(selected?values.filter(t=>tagKey(t)!==key):[...values,tag.label]).join(', ');
      invalidate();renderTagOptions();
    });
    container.append(button);
  }
  $('tag-hint').textContent=matches.length===0?'没有匹配的标签，可在上方直接输入新名称。':matches.length>50?'请继续搜索以查找其余标签。':'可以直接输入新标签；已使用次数仅统计可公开内容。';
}
function updateArticleLock(){
  const locked=Boolean(loadedArticle);
  $('edit-article-hint').hidden=!locked;
  if(locked)$('edit-article-hint').textContent='正在维护：'+loadedArticle.path+'。文件名、站点和知识目录已锁定，避免改变原链接。';
  $('slug').readOnly=locked;
  $('generate-slug').disabled=locked;
  $('topic').disabled=locked;
  document.querySelectorAll('input[name="kind"]').forEach(el=>{el.disabled=locked;});
}
function applyKind() {
  const value=kind();
  configureDates(value);
  $('topic-field').hidden=value!=='knowledge';
  $('order-field').hidden=value!=='knowledge';
  $('category-field').hidden=value==='knowledge';
  // Only show daily/required fields outside the disclosure.
  if(value==='private')$('advanced-fields').append($('category-field'));
  else $('common-fields').insertBefore($('category-field'),$('publication-field'));
  (value==='info'?$('common-fields'):$('advanced-fields')).append($('source-field'));
  $('status-field').hidden=value!=='private';
  $('publication-field').hidden=value==='private';
  $('source-label').textContent=value==='info'?'来源网址（必填）':value==='private'?'来源网址（可选）':'来源网址（可选，附在正文末尾）';
  updateHint();
  $('image-field').hidden=!['knowledge','blog'].includes(value);
  $('date-label').textContent=({private:'收集日期',knowledge:'更新日期',blog:'发表日期',info:'收录日期'})[value];
  $('category-label').textContent=value==='blog'?'博客分类':'资源类别';
  $('category').placeholder='选择建议或输入新分类';
  $('category-options').replaceChildren();
  const values=value==='blog'?catalog.blogCategories:catalog.resourceCategories;
  for(const category of values){const opt=document.createElement('option');opt.value=category;$('category-options').append(opt);}
  $('body-note').textContent=({private:'私人内容不会进入公开站点。附件继续保存在原 Obsidian 笔记中。',knowledge:'公开文档会自动连接到知识库目录。请检查所有正文、图片与引用。',blog:'选择「可发布」后，审核页可一键发布，也可只保存到本机。',info:'公开信息库只发布上方摘要与来源链接，不会复制此处的正文。'})[value];
  if (!['knowledge','blog'].includes(value)) selectedImages=[];
  renderImages();
  updateArticleLock();
  invalidate();
}
function formatBytes(n) {
  return n>=1024*1024?(n/1024/1024).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B';
}
function renderProfileNote() {
  const notes={standard:'普通插图：WebP 质量 82；适合大多数文章。',diagram:'截图和图表：缩小后无损编码，尽量保留文字及边缘。',photography:'摄影照片：WebP 质量 90，保留更多细节。'};
  $('profile-note').textContent=notes[$('image-profile').value]+' 原图不修改；新图片重新编码并清除原图 EXIF 等元数据。';
}
function renderImages() {
  const target=$('image-list');target.replaceChildren();
  selectedImages.forEach((file,index)=>{
    const row=document.createElement('li');row.className='image-row';
    const text=document.createElement('span');text.textContent=file.name+' · '+formatBytes(file.size);
    const insert=document.createElement('button');insert.type='button';insert.className='text-button';insert.textContent='插入引用';
    insert.addEventListener('click',()=>{
      const body=$('body');
      const name=encodeURIComponent(file.name).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
      body.setRangeText('\n![图片说明]('+name+')\n',body.selectionStart,body.selectionEnd,'end');
      invalidate();body.focus();
    });
    const remove=document.createElement('button');remove.type='button';remove.className='text-button';remove.textContent='移除';
    remove.addEventListener('click',()=>{selectedImages.splice(index,1);renderImages();invalidate();});
    row.append(text,insert,remove);target.append(row);
  });
  $('image-count').textContent=selectedImages.length+' / 12 张 · '+formatBytes(selectedImages.reduce((n,f)=>n+f.size,0))+' / 48 MB（单张原图至多 24 MB）';
  $('clear-images').hidden=selectedImages.length===0;
  $('images').value='';
  renderProfileNote();
}
function renderAssetPreviews(images) {
  const target=$('asset-list');target.replaceChildren();
  $('asset-preview').hidden=!images.length;
  $('asset-summary').textContent=images.length+' 个公开图片文件 · 合计 '+formatBytes(images.reduce((n,a)=>n+a.size,0));
  for(const item of images){
    const figure=document.createElement('figure');
    const img=document.createElement('img');img.src=item.preview;img.alt='处理后图片预览';img.loading='lazy';
    const caption=document.createElement('figcaption');
    for(const message of [(item.sources||[item.name]).join('、'),item.originalWidth+' × '+item.originalHeight+' → '+item.width+' × '+item.height+' px'+(item.frames>1?' · '+item.frames+' 帧':''),formatBytes(item.originalBytes)+' → '+formatBytes(item.size)+(item.alreadyExists?' · 沿用同内容文件':''),item.path]){
      const p=document.createElement('p');p.textContent=message;caption.append(p);
    }
    figure.append(img,caption);target.append(figure);
  }
}
function fileBase64(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve({name:file.name,base64:String(reader.result).split(',')[1]});
    reader.onerror=reject;reader.readAsDataURL(file);
  });
}
function updateSave() {
  const locked=writing||importing||!plan||!$('reviewed').checked||(plan.exists&&!$('replace').checked);
  const eligible=plan && plan.kind!=='private' && !plan.restore && plan.publication==='published';
  $('online-action').hidden=!eligible;
  $('publish-now').disabled=locked||!eligible;
  $('save').disabled=locked||Boolean(plan?.pending);
  $('save').hidden=Boolean(plan?.pending);
  const publishLabel = eligible ? '发布到' + kindNames[plan.kind] : '确认发布';
  $('publish-now').textContent = writing && eligible ? '正在处理…' : plan?.pending ? '重试推送' : publishLabel;
  $('save').className = eligible ? 'button' : 'button primary';
}
function currentPayload(images) {
  return {
    kind:kind(), title:$('title').value,description:$('description').value,slug:$('slug').value,
    date:$('date').value,secondaryDate:$('secondary-date').value,dateHints:getDateHints(),category:$('category').value,topic:$('topic').value,order:$('order').value,
    url:$('url').value,tags:enteredTags(),
    body:$('body').value,images,imageProfile:$('image-profile').value,status:$('entry-status').value,suggestedKind,
    publication:$('publication').value,...(loadedArticle?{editPath:loadedArticle.path,editDigest:loadedArticle.digest}:{}),
  };
}
function setKind(value) {
  const input=document.querySelector('input[name="kind"][value="'+value+'"]');
  if(input){input.checked=true;applyKind();}
}
function updateHint() {
  const hasHint=suggestedKind && suggestedKind!=='private' && suggestedKind!==kind();
  $('import-hint').hidden=!hasHint;
  if(hasHint) {
    $('import-hint-text').textContent='笔记建议去向：'+kindNames[suggestedKind]+'。当前去向由你亲自确认。';
    $('use-suggested').textContent='切换到'+kindNames[suggestedKind];
  }
}
function formHasContent() {
  return ['title','description','slug','url','tags','body'].some(name=>$(name).value.trim()) || selectedImages.length>0;
}
function setImporting(active) {
  importing=active;
  $('import').disabled=active;
  $('preview-button').disabled=active;
  updateSave();
}
function mayReplace() {
  return !writing && !importing && (!formHasContent() || revision===cleanRevision || window.confirm('当前编辑区的未保存内容将被替换，是否继续？'));
}
function populateNote(note,name,entry=null) {
  $('article-metadata').open=false;
  switchPreview('live');
  // Import is always private, regardless of frontmatter publication flags.
  loadedEntry=entry;loadedArticle=null;completedEntry=null;$('publication').value='draft';
  suggestedKind=note.suggestedKind||'';
  selectedImages=[];$('image-profile').value='standard';
  setKind('private');
  for(const name of ['title','description','slug','category','url','body']) $(name).value=note[name]||'';
  $('tags').value=(note.tags||[]).join(', ');
  resetDates(note.dates||{});
  $('order').value=String(note.order??100);
  $('entry-status').value=note.status||'unread';
  const topic=$('topic');
  if(note.topic && [...topic.options].some(option=>option.value===note.topic))topic.value=note.topic;
  else topic.selectedIndex=0;
  $('import-status').textContent=(entry?'已从私人收件箱载入：':'已导入：')+name+(note.ignoredFields.length?'；未沿用的自定义属性：'+note.ignoredFields.join('、'):'')+'。导入时默认私人保存，去向由你手动确认。';
  if(note.topic && topic.value!==note.topic) $('import-status').textContent+=' 原知识目录未匹配，请手动选择。';
  updateHint();renderTagOptions();invalidate();error('edit-error','');
  if(entry)cleanRevision=revision;
}
async function importNote(file) {
  if(!mayReplace()){$('import').value='';return;}
  const snapshot=revision;
  setImporting(true);
  try {
    if (file.size>500_000) throw new Error('请选择小于 500 KB 的 Markdown 文档。');
    const imported=await api('import',{name:file.name,markdown:await file.text()});
    if(snapshot!==revision)throw new Error('导入期间编辑区已变化，已保留当前内容。请重新选择文件。');
    populateNote(imported,file.name);
  } catch(e) { error('edit-error',e.message); }
  finally { setImporting(false);$('import').value=''; }
}
function clearEditor() {
  $('article-metadata').open=false;
  switchPreview('live');
  for(const name of ['title','description','slug','category','url','tags','body']) $(name).value='';
  $('order').value='100';$('topic').selectedIndex=0;$('entry-status').value='unread';
  selectedImages=[];$('image-profile').value='standard';loadedEntry=null;loadedArticle=null;completedEntry=null;suggestedKind='';$('publication').value='draft';
  $('import-status').textContent='导入笔记或直接填写。';
  setKind('private');
  resetDates();$('tag-search').value='';renderTagOptions();
  cleanRevision=revision;
  error('edit-error','');
}
function populateArticle(note){
  // Explicitly opening a site article is not the same as importing a private note.
  populateNote(note,note.title);
  suggestedKind='';setKind(note.kind);
  resetDates(note.dates||{});
  $('publication').value=note.publication;
  $('slug').value=note.slug;
  if(note.kind==='knowledge')$('topic').value=note.topic;
  $('import-status').textContent='已载入现有文章，可修改正文、元数据和发布状态。';
  loadedArticle={path:note.relative,digest:note.digest};
  updateArticleLock();updateHint();invalidate();cleanRevision=revision;
}
async function loadArticle(entry,onError){
  if(!mayReplace())return false;
  const snapshot=revision;
  setImporting(true);error('article-error','');
  try{
    const note=await api('articles/read',{path:entry.path});
    if(snapshot!==revision)throw new Error('编辑区已变化，请重新载入。');
    populateArticle(note);navigate('editor');$('title').focus();$('title').scrollIntoView({block:'center'});return true;
  }catch(e){if(onError)onError(e.message);else error(currentView==='home'?'dashboard-error':'article-error',e.message);return false;}
  finally{setImporting(false);}
}
function renderArticles(){
  const site=$('article-site').value,filter=$('article-filter').value;
  const scope=articleEntries.filter(e=>site==='all'||site===e.kind);
  function filterOptions(id,values,label){
    const select=$(id),previous=select.value;
    const choices=[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
    if(select.options.length===choices.length+1&&[...select.options].every((o,i)=>o.value===['',...choices][i]))return;
    select.replaceChildren(new Option(label,''),...choices.map(value=>new Option(value,value)));
    select.value=choices.includes(previous)?previous:'';
  }
  filterOptions('article-category',scope.map(e=>e.category),'全部分类');
  filterOptions('article-tag',scope.flatMap(e=>e.tags||[]),'全部标签');
  const shown=StudioCatalog.filter(articleEntries,{query:$('article-search').value,site,publication:filter,category:$('article-category').value,tag:$('article-tag').value,order:$('article-sort').value});
  $('article-count').textContent='符合条件 '+shown.length+' 项'+(shown.length>300?'（搜索以查找其余条目）':'')+(articleSkipped?' · '+articleSkipped+' 项格式或路径不适用，未列出':'');
  const target=$('article-list');target.replaceChildren();
  if(!shown.length){const empty=document.createElement('div');empty.className='inbox-empty';empty.textContent='没有符合条件的文章。';target.append(empty);}
  for(const entry of shown.slice(0,300)){
    const row=document.createElement('div');row.className='inbox-entry article-entry';
    const content=document.createElement('div');content.className='entry-content';
    const title=document.createElement('p');title.className='entry-title';title.textContent=entry.title;
    const meta=document.createElement('p');meta.className='entry-meta';
    const state=document.createElement('span');state.className='entry-state publication-'+entry.publication;state.textContent=publicationNames[entry.publication];
    meta.append(state,document.createTextNode(' · '+[kindNames[entry.kind],entry.category,entry.date,...entry.tags].filter(Boolean).join(' · ')));
    content.append(title,meta);
    const actions=document.createElement('div');actions.className='article-actions';
    const edit=document.createElement('button');edit.type='button';edit.className='button';edit.textContent='编辑';edit.setAttribute('aria-label','编辑 '+entry.title);edit.addEventListener('click',()=>loadArticle(entry));
    const history=document.createElement('button');history.type='button';history.className='button';history.textContent='历史';history.setAttribute('aria-label','查看 '+entry.title+' 的历史版本');history.addEventListener('click',()=>showHistory(entry));
    if (entry.kind === 'blog' && entry.publication === 'published') {
      const visit = document.createElement('a');
      visit.className = 'button'; visit.textContent = '预览 ↗';
      visit.setAttribute('aria-label', '预览 ' + entry.title);
      visit.href = 'http://127.0.0.1:4175/posts/' + encodeURIComponent(entry.slug) + '/';
      visit.target = '_blank'; visit.rel = 'noopener noreferrer';
      actions.append(visit);
    }
    actions.append(edit,history);row.append(content,actions);target.append(row);
  }
}
async function refreshArticles(){
  if(refreshingArticles)return;
  refreshingArticles=true;$('refresh-articles').disabled=true;error('article-error','');
  try{
    const result=await api('articles');articleEntries=result.entries;articleSkipped=result.skipped;articlesLoaded=true;renderArticles();renderDashboard();error('dashboard-error','');
    if(historyPath){const entry=articleEntries.find(e=>e.path===historyPath);if(entry)await showHistory(entry);else closeHistory();}
  }catch(e){error('article-error',e.message);error('dashboard-error',e.message);}
  finally{refreshingArticles=false;$('refresh-articles').disabled=false;}
}
function closeHistory(){historyPath=null;historyRequest++;$('history-panel').hidden=true;$('history-list').replaceChildren();}
async function showHistory(entry){
  const request=++historyRequest;historyPath=entry.path;
  $('history-panel').hidden=false;$('history-title').textContent=entry.title+' · '+entry.path;
  const target=$('history-list');target.replaceChildren();target.textContent='正在读取版本…';error('history-error','');
  try{
    const result=await api('articles/versions',{path:entry.path});
    if(request!==historyRequest)return;
    target.replaceChildren();
    if(!result.versions.length){const empty=document.createElement('div');empty.className='inbox-empty';empty.textContent='暂无可定位的历史版本。首次覆盖保存后将自动记录。';target.append(empty);}
    for(const version of result.versions){
      const row=document.createElement('div');row.className='inbox-entry';
      const content=document.createElement('div');content.className='entry-content';
      const title=document.createElement('p');title.className='entry-title';title.textContent=version.title;
      const meta=document.createElement('p');meta.className='entry-meta';meta.textContent=new Date(version.savedAt).toLocaleString()+' · '+publicationNames[version.publication]+' · '+formatBytes(version.size);
      const button=document.createElement('button');button.type='button';button.className='button';button.textContent='恢复预览';button.addEventListener('click',()=>previewRestore(entry,version));
      content.append(title,meta);row.append(content,button);target.append(row);
    }
    if(result.skipped){const p=document.createElement('p');p.className='subtle';p.textContent=result.skipped+' 个异常版本未显示。';target.append(p);}
  }catch(e){if(request===historyRequest){target.replaceChildren();error('history-error',e.message);}}
}
async function previewRestore(entry,version){
  if(!mayReplace())return;
  const snapshot=revision;
  setImporting(true);error('history-error','');
  try{
    const note=await api('articles/read',{path:entry.path});
    if(note.digest!==entry.digest)throw new Error('文章已更新，请刷新文章列表再恢复。');
    const result=await api('articles/restore-preview',{path:entry.path,id:version.id,digest:note.digest});
    if(snapshot!==revision)throw new Error('编辑区已变化，请重新选择历史版本。');
    populateArticle(note);navigate('editor');renderReview(result);$('review-heading').scrollIntoView({block:'center'});
  }catch(e){error('history-error',e.message);}
  finally{setImporting(false);}
}
$('refresh-articles').addEventListener('click',refreshArticles);
$('article-search').addEventListener('input',renderArticles);
$('article-site').addEventListener('change',renderArticles);
$('article-filter').addEventListener('change',renderArticles);
for(const id of ['article-category','article-tag','article-sort'])$(id).addEventListener('change',renderArticles);
$('article-clear-filters').addEventListener('click',()=>{
  $('article-search').value='';$('article-category').value='';$('article-tag').value='';
  $('article-filter').value='all';$('article-sort').value='modified';
  $('article-site').value='all';
  renderArticles();
});
$('close-history').addEventListener('click',closeHistory);
function renderInbox() {
  const query=$('inbox-search').value.trim().toLowerCase();
  const status=$('inbox-filter').value;
  const shown=inboxEntries.filter(entry=>{
    const text=[entry.title,entry.description,entry.url,entry.category,entry.slug,...entry.tags].join(' ').toLowerCase();
    const matches=status==='all'||(status==='active'?['unread','reading'].includes(entry.status):entry.status===status);
    return matches && (!query||text.includes(query));
  });
  const pending=inboxEntries.filter(e=>['unread','reading'].includes(e.status)).length;
  $('inbox-count').textContent='共 '+inboxEntries.length+' 条记录 · '+pending+' 条待处理 · 当前显示 '+shown.length+' 条'+(inboxSkipped?' · '+inboxSkipped+' 条格式异常未显示':'');
  const container=$('inbox-list');container.replaceChildren();
  if(!shown.length){
    const empty=document.createElement('div');empty.className='inbox-empty';empty.textContent=inboxEntries.length?'没有符合筛选条件的记录。':'收件箱还没有记录。选择私人收件箱并保存第一条信息。';container.append(empty);return;
  }
  for(const entry of shown){
    const row=document.createElement('div');row.className='inbox-entry';
    const content=document.createElement('div');content.className='entry-content';
    const title=document.createElement('p');title.className='entry-title';title.textContent=entry.title;
    const meta=document.createElement('p');meta.className='entry-meta';
    const state=document.createElement('span');state.className='entry-state';state.textContent=statusNames[entry.status]||'未读';
    meta.append(state,document.createTextNode(' · '+[entry.date,entry.category,...entry.tags].filter(Boolean).join(' · ')));
    content.append(title,meta);
    if(entry.description){const desc=document.createElement('p');desc.className='entry-desc';desc.textContent=entry.description;content.append(desc);}
    if(entry.url){const source=document.createElement('p');source.className='entry-meta';source.textContent=entry.url;content.append(source);}
    const button=document.createElement('button');button.type='button';button.className='button';button.textContent='载入整理';button.setAttribute('aria-label','载入整理：'+entry.title);button.addEventListener('click',()=>loadInboxEntry(entry.slug));
    row.append(content,button);container.append(row);
  }
}
async function refreshInbox() {
  if(refreshingInbox)return;
  refreshingInbox=true;$('refresh-inbox').disabled=true;error('inbox-error','');
  try{const result=await api('inbox');inboxEntries=result.entries;inboxSkipped=result.skipped;renderInbox();$('pending-inbox').textContent='('+inboxEntries.filter(e=>['unread','reading'].includes(e.status)).length+')';}
  catch(e){error('inbox-error',e.message);}
  finally{refreshingInbox=false;$('refresh-inbox').disabled=false;}
}
async function loadInboxEntry(slug,onError) {
  if(!mayReplace())return false;
  const snapshot=revision;
  setImporting(true);
  try{
    const note=await api('inbox/read',{slug});
    if(snapshot!==revision)throw new Error('编辑区已变化，请重新载入。');
    populateNote(note,note.title,{slug:note.slug,digest:note.digest,title:note.title,status:note.status});
    navigate('editor');$('title').focus();$('title').scrollIntoView({block:'center'});return true;
  }catch(e){if(onError)onError(e.message);else error('inbox-error',e.message);return false;}
  finally{setImporting(false);}
}
function renderMedia(){
  if(!mediaAudit)return;
  const {entries,missing,totalBytes,duplicateFiles,undetected}=mediaAudit;
  const stats=$('media-stats');stats.replaceChildren();
  for(const [label,value] of [['图片文件',entries.length],['占用空间',formatBytes(totalBytes)],['内容重复',duplicateFiles],['未检测到引用',undetected]]){
    const box=document.createElement('div'), number=document.createElement('strong'), text=document.createElement('span');
    number.textContent=value;text.textContent=label;box.append(number,text);stats.append(box);
  }
  const query=$('media-search').value.toLowerCase().trim(),site=$('media-site').value,filter=$('media-filter').value;
  const matches=entries.filter(item=>(site==='all'||site===item.site)&&(!query||item.path.toLowerCase().includes(query))&&
    (filter==='all'||(filter==='undetected'&&!item.referenceCount)||(filter==='duplicate'&&item.duplicateCount>1)||(filter==='referenced'&&item.referenceCount>0)));
  $('media-count').textContent='符合条件 '+matches.length+' 个文件'+(matches.length>300?'（请搜索以查看其余结果）':'');
  const container=$('media-list');container.replaceChildren();
  if(!matches.length){const e=document.createElement('div');e.className='inbox-empty';e.textContent='没有符合条件的图片。';container.append(e);}
  for(const item of matches.slice(0,300)){
    const row=document.createElement('div');row.className='inbox-entry';
    const content=document.createElement('div');content.className='entry-content';
    const name=document.createElement('p');name.className='entry-title';name.textContent=item.path;
    const meta=document.createElement('p');meta.className='entry-meta';
    meta.textContent=kindNames[item.site]+' · '+formatBytes(item.size)+' · '+(item.referenceCount?'检测到 '+item.referenceCount+' 篇文档引用':'未检测到引用')+(item.duplicateCount>1?' · '+item.duplicateCount+' 个同内容文件':'');
    content.append(name,meta);
    if(item.references.length){const details=document.createElement('details');details.className='entry-meta';const summary=document.createElement('summary');summary.textContent='引用文档';details.append(summary);for(const ref of item.references){const p=document.createElement('p');p.textContent=ref;details.append(p);}content.append(details);}
    row.append(content);container.append(row);
  }
  const missingShown=missing.filter(item=>site==='all'||site===item.site);
  $('media-missing').hidden=!missingShown.length;
  list('media-missing-list',missingShown.slice(0,40).map(item=>kindNames[item.site]+'：'+item.url+'（'+item.references.length+' 篇文档）').concat(missingShown.length>40?['另有 '+(missingShown.length-40)+' 个路径需核对']:[]));
}
async function refreshMedia(){
  if(refreshingMedia)return;
  refreshingMedia=true;$('refresh-media').disabled=true;$('refresh-media').textContent='正在检查…';error('media-error','');
  try{mediaAudit=await api('media');renderMedia();}
  catch(e){error('media-error',e.message);}
  finally{refreshingMedia=false;$('refresh-media').disabled=false;$('refresh-media').textContent='重新检查';}
}
$('refresh-media').addEventListener('click',refreshMedia);
$('media-search').addEventListener('input',renderMedia);
$('media-site').addEventListener('change',renderMedia);
$('media-filter').addEventListener('change',renderMedia);
$('refresh-inbox').addEventListener('click',refreshInbox);
$('inbox-search').addEventListener('input',renderInbox);
$('inbox-filter').addEventListener('change',renderInbox);

$('use-suggested').addEventListener('click',()=>{if(suggestedKind)setKind(suggestedKind);});
function generateSlug(){
  const ascii=$('title').value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48).replace(/-+$/,'');
  const suffix=crypto.randomUUID().slice(0,8);
  $('slug').value=(ascii||('note-'+today()))+'-'+suffix;
}
$('generate-slug').addEventListener('click',()=>{
  if($('slug').value && !window.confirm('替换当前文件短名？'))return;
  generateSlug();invalidate();
});
$('use-template').addEventListener('click',async()=>{
  if(importing||writing)return;
  if($('body').value.trim()){error('edit-error','正文已有内容。为避免覆盖，请在空白正文中使用模板。');return;}
  const snapshot=revision,targetKind=kind();
  $('use-template').disabled=true;
  try{
    const template=await api('template',{kind:targetKind});
    if(snapshot!==revision||targetKind!==kind()||$('body').value.trim())throw new Error('编辑区已变化，请重新选择模板。');
    $('body').value=template.body;
    if(!$('category').value&&template.category)$('category').value=template.category;
    invalidate();error('edit-error','');$('body').focus();
  }catch(e){error('edit-error',e.message);}
  finally{$('use-template').disabled=false;}
});
$('import').addEventListener('change',event=>{const file=event.target.files[0];if(file&&!importing)importNote(file);});
document.querySelectorAll('input[name="kind"]').forEach(el=>el.addEventListener('change',applyKind));
fields.forEach(name=>$(name).addEventListener('input',invalidate));
$('tags').addEventListener('input',renderTagOptions);
$('tag-search').addEventListener('input',renderTagOptions);
$('image-profile').addEventListener('change',renderProfileNote);
$('images').addEventListener('change',event=>{
  const newlySelected=[...event.target.files];event.target.value='';
  if(!newlySelected.length)return;
  const combined=[...selectedImages];
  for(const candidate of newlySelected){
    if(!/\.(png|jpe?g|gif|webp)$/i.test(candidate.name)){error('edit-error','请选择 PNG、JPG、GIF 或 WebP 图片。');return;}
    if(combined.some(f=>f.name.normalize('NFC').toLowerCase()===candidate.name.normalize('NFC').toLowerCase())){
      error('edit-error','存在同名图片，请先移除旧选项或重命名。');return;
    }
    combined.push(candidate);
  }
  if(combined.length>imageLimits.count||combined.some(f=>f.size>imageLimits.individual)||combined.reduce((n,f)=>n+f.size,0)>imageLimits.total){error('edit-error','最多 12 张图片，每张原图不超过 24 MB，合计不超过 48 MB。');return;}
  selectedImages=combined;renderImages();invalidate();error('edit-error','');
});
$('clear-images').addEventListener('click',()=>{selectedImages=[];renderImages();invalidate();});
function renderReview(result){
  plan=result;
  switchPreview('review');
  const processed=new Map(result.images.map(item=>[item.path.slice(item.path.indexOf('/media/')),item.preview]));
  try {
    if(!window.StudioPreview)throw new Error('渲染器未加载');
    $('review-rendered').innerHTML=StudioPreview.render(StudioPreview.stripFrontmatter(result.markdown),{kind:result.kind,processed});
  }catch(e){$('review-rendered').textContent='无法渲染审核副本，请查看下方实际 Markdown 源码。';}
  $('empty-preview').hidden=true;$('preview').hidden=false;
  $('visibility').textContent=result.kind==='private'?'私人保存：文件位于 Git 忽略目录，不参与网站构建。':
    (result.restore?'历史版本恢复 · ':'')+'源码状态：'+(publicationNames[result.publication]||'可发布')+'。'+(result.publication==='published'?'重新构建部署后可显示。':'不生成公开文章页面；源码和 public 图片仍可能公开。');
  $('path').textContent=result.path;$('output').textContent=result.markdown;
  $('warnings').hidden=!result.warnings.length;list('warnings-list',result.warnings);
  renderAssetPreviews(result.images);
  $('reviewed').checked=false;$('replace').checked=false;$('replace-field').hidden=!result.exists;
  $('review-label').textContent=result.kind==='private'?'我已经确认私人文件的内容与路径。':'我确认正文、来源、标签和图片均可公开，且不含私人信息。';
  const eligible=result.publication==='published'&&!result.restore;
  $('save').className=eligible?'button local-save':'button primary';
  $('save').textContent=result.restore?'确认恢复历史版本':result.kind==='private'?'确认私人保存':eligible?'仅保存到本机':'保存到本机';
  updateSave();
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(importing||writing)return;
  if(!$('slug').value.trim() && $('title').value.trim() && !loadedArticle)generateSlug();
  invalidate();error('edit-error','');
  $('preview-button').disabled=true;
  $('preview-button').textContent=selectedImages.length?'正在处理图片…':'正在生成预览…';
  // Snapshot fields and selected images before requesting the preview.
  const values=currentPayload([]);
  const snapshotRevision=revision;
  const imagesSnapshot=selectedImages.slice();
  try {
    const images=await Promise.all(imagesSnapshot.map(fileBase64));
    const result=await api('preview',{...values,images});
    if(snapshotRevision!==revision||JSON.stringify(values)!==JSON.stringify(currentPayload([])))throw new Error('内容已变更，请重新生成审核预览。');
    renderReview(result);
    if(window.matchMedia('(max-width: 900px)').matches)$('review-heading').scrollIntoView({block:'start'});
  } catch(e) { error('edit-error',e.message);$('article-metadata').open=true; }
  finally { $('preview-button').disabled=importing;$('preview-button').textContent='下一步：审核内容'; }
});
$('reviewed').addEventListener('change',updateSave);$('replace').addEventListener('change',updateSave);
$('save').addEventListener('click',()=>writeReviewed(false));
$('publish-now').addEventListener('click',()=>writeReviewed(true));
async function writeReviewed(publish){
  if(!plan||writing||importing||$(publish?'publish-now':'save').disabled)return;
  let refreshTags=false;
  const current=plan;const source=loadedEntry;writing=true;updateSave();error('review-error','');
  const controls=[...form.querySelectorAll('input,select,textarea,button')].filter(el=>!el.disabled);
  // Preserve the reviewed snapshot until the write response returns.
  controls.forEach(el=>el.disabled=true);
  try{
    const result=await api(publish?'publish':'commit',{id:current.id,reviewed:$('reviewed').checked,allowReplace:$('replace').checked});
    let reloadWarning='';
    if(current.kind!=='private'){
      try{populateArticle(await api('articles/read',{path:result.path}));}
      catch(e){clearEditor();reloadWarning='\n已保存，但编辑区重新载入失败；请从文章管理重新载入。';}
    }
    // Re-loading the saved note selects Live. Keep the receipt visible after writing.
    switchPreview('review');
    $('preview').hidden=true;plan=null;
    $('empty-preview').hidden=true;
    $('saved').hidden=false;$('saved').textContent='已保存：'+result.path+(result.backup?'\n旧版本备份：'+result.backup:'')+(result.images.length?'\n已写入 '+result.images.length+' 张图片。':'')+'\n尚未推送 GitHub 或部署网站。'+reloadWarning;
    if(publish){
      $('saved').textContent=(result.unchanged?'GitHub 已有相同内容，本次未重复提交。':'已推送至 GitHub，等待 Cloudflare 构建部署。')+
        '\n'+result.path+' · '+result.sha.slice(0,7)+reloadWarning;
      $('online-receipt').hidden=false;
      $('online-commit').href=result.commitUrl;
      $('online-page').href=result.url;
    }
    writtenKind=current.kind;cleanRevision=revision;
    $('build-area').hidden=current.kind==='private';
    $('build-log').hidden=true;
    if(current.kind!=='private') {
      refreshTags=true;
      if(!$('media-panel').hidden)refreshMedia();
      refreshArticles();
      const blogPost = current.kind === 'blog' && current.publication === 'published';
      $('site-link').href='http://127.0.0.1:'+previewPorts[current.kind]+'/' +
        (blogPost ? 'posts/' + encodeURIComponent(result.path.split('/').pop().slice(0,-3)) + '/' : '');
      $('site-link').textContent = blogPost ? '打开文章预览 ↗' : '打开站点预览 ↗';
      $('site-link').hidden = current.kind === 'blog';
      if(source){
        completedEntry={...source};$('source-actions').hidden=false;
        $('source-result').textContent='原收件记录「'+source.title+'」仍保留在私人目录，可单独更新处理状态。';
        $('source-status').textContent='';$('mark-processed').disabled=source.status==='processed';
        if(source.status==='processed')$('source-status').textContent='原记录已经标为已整理。';
      }
    } else {
      refreshInbox();
      // Re-read only the saved local record so the next promotion uses the current digest.
      try {
        const note=await api('inbox/read',{slug:$('slug').value});
        loadedEntry={slug:note.slug,digest:note.digest,title:note.title,status:note.status};
      } catch {}
    }
  }catch(e){
    if(e.detail?.retryable){
      current.pending=true;
      error('review-error',e.message+'\n本地提交 '+e.detail.sha.slice(0,7)+' 已保留。网络故障可在 15 分钟内重试，版本冲突请先检查 Git。');
    }else{
      if(e.detail?.saved)plan=null;
      error('review-error',e.message+(e.detail?.saved?' 请重新载入已保存的文章。':''));
    }
  }
  finally{controls.forEach(el=>el.disabled=false);writing=false;updateArticleLock();updateSave();if(refreshTags)api('catalog').then(data=>{catalog=data;renderTagOptions();}).catch(()=>{});}
}
$('mark-processed').addEventListener('click',async()=>{
  if(!completedEntry||writing)return;
  const source=completedEntry;$('mark-processed').disabled=true;
  try{
    const result=await api('inbox/status',{slug:source.slug,digest:source.digest,status:'processed'});
    $('source-status').textContent='已标为已整理。原记录仍保留，仅更新本地处理状态。';
    if(loadedEntry?.slug===source.slug){loadedEntry={...source,status:'processed',digest:result.digest};$('entry-status').value='processed';}
    completedEntry=null;
    refreshInbox();
  }catch(e){$('source-status').textContent=e.message;$('mark-processed').disabled=false;}
});
$('build').addEventListener('click',async()=>{
  if(building||!writtenKind)return;building=true;$('build').disabled=true;$('build').textContent='正在构建…';$('build-log').hidden=false;$('build-log').textContent='正在验证本地静态构建。';
  try{const result=await api('build',{kind:writtenKind});if(writtenKind==='blog')$('site-link').hidden=!result.ok;$('build-log').textContent=result.message+'\n'+result.log+(result.ok&&writtenKind==='knowledge'?'\n如预览仍为旧版，请重新启动 pnpm knowledge:preview。':'');}
  catch(e){$('build-log').textContent=e.message;}
  finally{building=false;$('build').disabled=false;$('build').textContent='验证本地构建';}
});
api('catalog').then(data=>{catalog=data;options($('topic'),data.topics);applyKind();renderTagOptions();}).catch(e=>error('edit-error',e.message));
applyKind();


// P0 Studio shell: presentation and navigation only; existing review/write APIs remain unchanged.
const views = {
  home: ['工作台','最近编辑与内容统计','dashboard'],
  articles: ['内容管理','浏览和维护各站点文章。','articles-panel'],
  maintenance: ['站点维护','低频维护工具与本机设置。','settings-panel'],
  inbox: ['私人收件箱','整理已保存的私人记录，原始笔记不受影响。','inbox-panel'],
  editor: ['内容编辑器','导入、编辑并保存 Markdown。','editor'],
  knowledge: ['知识库','维护知识文档、分类与历史版本。','articles-panel'],
  blog: ['博客','维护文章、发布状态与历史版本。','articles-panel'],
  info: ['信息库','管理精选信息和来源链接。','articles-panel'],
  drafts: ['待处理草稿','查看所有站点的草稿；草稿不等于私人存储。','articles-panel'],
  media: ['媒体资源','核对已公开图片、引用与重复文件。','media-panel'],
  themes: ['博客排版预览','查看 Mizuki 博客在不同屏幕上的效果。','themes-panel'],
  publish: ['发布部署','在本机验证站点构建，正式发布请使用文章审核页。','publish-panel'],
  settings: ['系统设置','管理本机工作区的显示和使用说明。','settings-panel'],
};
const siteViews = ['knowledge','blog','info'];
const panelIds = [...new Set(Object.values(views).map(v=>v[2]))];
function navigate(view) {
  if(!Object.hasOwn(views,view))view='home';
  if(currentView===view)return;
  currentView=view;
  document.documentElement.dataset.studioView=view;
  window.StudioReading?.syncLayout();
  if(location.hash!=='#'+view)location.hash=view;
  const [title,description,panel] = views[view];
  $('view-title').textContent=title;
  $('view-description').textContent=description;
  document.title=title+' · XUCHENXU2004 Studio';
  for(const id of panelIds)$(id).hidden=id!==panel;
  for(const link of document.querySelectorAll('.studio-menu [data-view]')){
    const active=link.dataset.view===view || (link.dataset.view==='articles'&&panel==='articles-panel') || (link.dataset.view==='maintenance'&&['media','themes','publish','settings'].includes(view));
    if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  $('quick-import').hidden=view!=='home';
  $('back-maintenance').hidden=!['media','themes','publish'].includes(view);
  if(panel==='articles-panel'){
    closeHistory();
    $('article-site').value=siteViews.includes(view)?view:'all';
    $('article-site').closest('label').hidden=false;
    $('article-filter').value=view==='drafts'?'draft':'all';
    $('article-search').value='';$('article-category').value='';$('article-tag').value='';$('article-sort').value='modified';
    $('articles-heading').textContent='文章列表';
    $('view-title').textContent='内容管理';
    $('view-description').textContent='浏览和维护各站点文章。';
    $('advanced-filters').open=false;
    renderArticles();refreshArticles();
  }
  if(view==='home'){refreshArticles();refreshInbox();}
  if(view==='inbox')refreshInbox();
  if(view==='media')refreshMedia();
  window.scrollTo({top:0,behavior:'instant'});
}
function newEntry(view=currentView){
  if(!mayReplace())return;
  clearEditor();
  const selected=views[view]?.[2]==='articles-panel'?$('article-site').value:view;
  if(siteViews.includes(selected))setKind(selected);
  navigate('editor');$('title').focus();
}
function renderDashboard(){
  if(!articlesLoaded)return;
  for(const site of siteViews)$('stat-'+site).textContent=articleEntries.filter(e=>e.kind===site).length;
  $('stat-drafts').textContent=articleEntries.filter(e=>e.publication==='draft').length;
  const rows=$('recent-list');rows.replaceChildren();
  const sorted=[...articleEntries].sort((a,b)=>(b.modifiedAt||b.date||'').localeCompare(a.modifiedAt||a.date||'')).slice(0,7);
  if(!sorted.length){const p=document.createElement('p');p.className='subtle';p.textContent='尚无可管理的文章。';rows.append(p);}
  for(const entry of sorted){
    const row=document.createElement('button');row.type='button';row.className='recent-row';
    const title=document.createElement('strong');title.textContent=entry.title;
    const site=document.createElement('span');site.textContent=kindNames[entry.kind];
    const state=document.createElement('span');state.className='state-pill publication-'+entry.publication;state.textContent=publicationNames[entry.publication];
    const date=document.createElement('time');date.textContent=entry.modifiedAt?new Date(entry.modifiedAt).toLocaleDateString('zh-CN'):entry.date||'—';
    row.append(title,site,state,date);row.addEventListener('click',()=>loadArticle(entry));rows.append(row);
  }
}
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.go)));
document.querySelectorAll('.studio-menu [data-view]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();navigate(link.dataset.view);}));
document.querySelector('.studio-brand').addEventListener('click',event=>{event.preventDefault();navigate('home');});
window.addEventListener('hashchange',()=>{const view=location.hash.slice(1);if(view==='main')return;navigate(view);});
$('header-new').addEventListener('click',()=>newEntry());
$('quick-import').addEventListener('click',()=>{navigate('editor');$('import').click();});
$('dashboard-refresh').addEventListener('click',()=>{refreshArticles();refreshInbox();});
document.querySelectorAll('[data-build]').forEach(button=>button.addEventListener('click',async()=>{
  if(building)return;
  building=true;
  const buttons=[...document.querySelectorAll('[data-build]')];
  buttons.forEach(b=>b.disabled=true);
  $('studio-build-log').hidden=false;$('studio-build-log').textContent='正在构建 '+kindNames[button.dataset.build]+'…';
  try{const result=await api('build',{kind:button.dataset.build});$('studio-build-log').textContent=result.message+'\n'+result.log;}
  catch(e){$('studio-build-log').textContent=e.message;}
  finally{building=false;buttons.forEach(b=>b.disabled=false);}
}));
const appearance=$('studio-appearance');
try{appearance.value=localStorage.getItem('xu-studio-appearance')||'system';}catch{}
if(!appearance.value)appearance.value='system';
function applyAppearance(){document.documentElement.dataset.appearance=appearance.value;}
appearance.addEventListener('change',()=>{applyAppearance();try{localStorage.setItem('xu-studio-appearance',appearance.value);}catch{}});
applyAppearance();
navigate(location.hash.slice(1)||'home');

// Global catalog search: authenticated requests to the existing loopback API only.
const searchDialog=$('global-search-dialog'),searchQuery=$('global-query'),searchScope=$('global-scope');
let searchRecords=[],searchSequence=0,searchLoading=false,searchOpening=false,searchFailures=[],searchSkipped=0,visibleSearch=[];
function renderGlobalSearch(){
  visibleSearch=StudioCatalog.filter(searchRecords,{query:searchQuery.value,site:searchScope.value});
  const target=$('global-search-results');target.replaceChildren();
  const count=$('global-search-count');
  count.textContent=(searchLoading?'正在读取内容…':'共 '+visibleSearch.length+' 项'+(visibleSearch.length>100?' · 显示前 100 项':'')+(searchSkipped?' · '+searchSkipped+' 项格式异常未列出':''));
  error('global-search-error',searchFailures.join('；'));
  if(!visibleSearch.length&&!searchLoading){
    const empty=document.createElement('p');empty.className='inbox-empty';empty.textContent='没有匹配内容。可调整关键词或搜索范围。';target.append(empty);
  }
  for(const entry of visibleSearch.slice(0,100)){
    const row=document.createElement('button');row.type='button';row.className='global-result';row.disabled=searchOpening;
    const main=document.createElement('span');main.className='global-result-content';
    const title=document.createElement('strong');title.textContent=entry.title||'未命名';
    const meta=document.createElement('small');
    meta.textContent=[kindNames[entry.kind],entry.kind==='private'?statusNames[entry.status]:publicationNames[entry.publication],entry.category,...(entry.tags||[])].filter(Boolean).join(' · ');
    main.append(title,meta);
    if(entry.description){const desc=document.createElement('span');desc.className='global-result-description';desc.textContent=entry.description;main.append(desc);}
    const action=document.createElement('span');action.className='global-result-action';action.textContent=entry.kind==='private'?'整理 →':'编辑 →';
    row.append(main,action);row.addEventListener('click',()=>openSearchResult(entry));target.append(row);
  }
}
async function refreshGlobalSearch(){
  const request=++searchSequence;searchLoading=true;searchRecords=[];searchFailures=[];searchSkipped=0;
  $('global-search-refresh').disabled=true;renderGlobalSearch();
  const sources=await Promise.allSettled([api('articles'),api('inbox')]);
  if(request!==searchSequence)return;
  for(const [index,result] of sources.entries()){
    if(result.status==='fulfilled'){
      searchRecords.push(...result.value.entries.map(entry=>index===1?{...entry,kind:'private'}:entry));
      searchSkipped+=result.value.skipped||0;
    }else searchFailures.push((index===0?'站点文章':'私人收件箱')+'读取失败：'+result.reason.message);
  }
  searchLoading=false;$('global-search-refresh').disabled=false;renderGlobalSearch();
}
function openGlobalSearch(){
  if(searchDialog.open)return;
  searchQuery.value='';searchScope.value='all';
  searchDialog.showModal();searchQuery.focus();refreshGlobalSearch();
}
async function openSearchResult(entry){
  if(searchOpening||searchLoading)return;
  searchOpening=true;
  for(const button of $('global-search-results').querySelectorAll('button'))button.disabled=true;
  let message='';
  try{
    const saved=entry.kind==='private'?await loadInboxEntry(entry.slug,value=>message=value):await loadArticle(entry,value=>message=value);
    if(saved){searchDialog.close();$('title').focus();$('title').scrollIntoView({block:'center'});}
  }finally{
    searchOpening=false;
    for(const button of $('global-search-results').querySelectorAll('button'))button.disabled=false;
    if(message)error('global-search-error',message);
  }
}
$('global-search-open').addEventListener('click',openGlobalSearch);
$('global-search-close').addEventListener('click',()=>searchDialog.close());
$('global-search-refresh').addEventListener('click',refreshGlobalSearch);
searchQuery.addEventListener('input',renderGlobalSearch);
searchScope.addEventListener('change',renderGlobalSearch);
searchQuery.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();if(visibleSearch.length)openSearchResult(visibleSearch[0]);}
  if(event.key==='ArrowDown'&&visibleSearch.length){event.preventDefault();$('global-search-results').querySelector('button')?.focus();}
});
document.addEventListener('keydown',event=>{
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&!event.altKey){event.preventDefault();openGlobalSearch();}
});
