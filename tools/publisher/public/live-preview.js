/* Markdown-it runs locally. HTML and navigation are deliberately disabled. */
(() => {
  const md = window.markdownit({html:false, linkify:true, typographer:false, breaks:false});
  const escape = md.utils.escapeHtml;
  const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };
  const imageName = value => decode(value).normalize('NFC').toLowerCase();
  function imageSource(path, context) {
    // Only explicitly selected raster files or already-public media may render.
    const name = imageName(path.replace(/^\.\//,''));
    if (!name.includes('/') && !name.includes('\\')) {
      const selected = context.selected?.get(name);
      if (selected?.startsWith('blob:')) return selected;
    }
    const processed = context.processed?.get(path);
    if (processed && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(processed)) return processed;
    if (['blog','knowledge'].includes(context.kind) && path.startsWith('/media/')) {
      const pieces=path.slice(7).split('/').map(decode);
      if(pieces.every(p=>p && p!=='.' && p!=='..' && !/[\\/\x00-\x1f]/.test(p)) && /\.(png|jpe?g|gif|webp)$/i.test(pieces.at(-1))) {
        return '/preview-media/'+context.kind+'/'+pieces.map(encodeURIComponent).join('/');
      }
    }
    return null;
  }
  function imageMarkup(path, alt, env, width) {
    const source=imageSource(path,env);
    if (!source) return '<span class="md-image-placeholder">▧ '+escape(alt || path || '图片')+' <small>· 未选择附件或外部图片未加载</small></span>';
    const size=Number.isInteger(width)&&width>0&&width<=3000?' width="'+width+'"':'';
    return '<img src="'+escape(source)+'" alt="'+escape(alt)+'"'+size+' loading="lazy" decoding="async">';
  }
  md.renderer.rules.image=(tokens,i,options,env,self)=>{
    const t=tokens[i];return imageMarkup(t.attrGet('src')||'',self.renderInlineAsText(t.children||[],options,env),env);
  };
  // Links are displayed but not active in the editor, so importing a note cannot navigate away.
  md.renderer.rules.link_open=()=>'<span class="md-preview-link">';
  md.renderer.rules.link_close=()=>'</span>';
  md.inline.ruler.before('image','obsidian_image',(state,silent)=>{
    if (!state.src.startsWith('![[',state.pos)) return false;
    const end=state.src.indexOf(']]',state.pos+3);
    if(end===-1||end>=state.posMax) return false;
    const input=state.src.slice(state.pos+3,end);
    const match=input.match(/^([^\n|]+\.(?:png|jpe?g|gif|webp))(?:\|([^\n|]+))?$/i);
    if(!match) return false;
    if(!silent){const token=state.push('obsidian_image','',0); token.meta={path:match[1],option:match[2]||''};}
    state.pos=end+2;return true;
  });
  md.renderer.rules.obsidian_image=(tokens,i,options,env)=>{
    const {path,option}=tokens[i].meta;
    return imageMarkup(path,/^\d+$/.test(option)?path:option||path,env,/^\d+$/.test(option)?Number(option):undefined);
  };
  // Task markers become non-interactive checkboxes only inside list items.
  md.core.ruler.after('inline','preview_tasks',state=>{
    for(let i=2;i<state.tokens.length;i++){
      const t=state.tokens[i];
      if(t.type!=='inline'||state.tokens[i-1].type!=='paragraph_open'||state.tokens[i-2].type!=='list_item_open')continue;
      const first=t.children?.[0];if(first?.type!=='text')continue;
      const match=first.content.match(/^\[([ xX])\]\s+/);if(!match)continue;
      first.content=first.content.slice(match[0].length);
      const check=new state.Token('preview_checkbox','',0);check.meta={checked:match[1].toLowerCase()==='x'};t.children.unshift(check);
      state.tokens[i-2].attrJoin('class','md-task');
    }
  });
  md.renderer.rules.preview_checkbox=(tokens,i)=>'<input type="checkbox" disabled'+(tokens[i].meta.checked?' checked':'')+' aria-label="任务状态"> ';
  // Keep actual table semantics while adding a dedicated scrolling container.
  md.renderer.rules.table_open=()=>'<div class="md-table-wrap"><table>\n';
  md.renderer.rules.table_close=()=>'</table></div>\n';
  const fence=md.renderer.rules.fence;
  md.renderer.rules.fence=(tokens,i,options,env,self)=>{
    const lang=tokens[i].info.trim().split(/\s+/)[0];
    return (lang==='mermaid'?'<div class="md-diagram-note">Mermaid 流程图 · 当前显示源码</div>':'')+fence(tokens,i,options,env,self);
  };
  window.StudioPreview = {
    imageName,
    render(body,context={}) {return md.render(String(body||''),context);},
    stripFrontmatter(markdown){return String(markdown||'').replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,'').trimStart();}
  };
})();

/* Local display preferences only: never part of article payloads or review state. */
(() => {
  const KEY='xu-studio-reading-v1', SIDEBAR_KEY='xu-studio-sidebar-v1';
  const defaults=Object.freeze({paper:'auto',layout:'split',top:'all',table:'auto',chinese:'sans',latin:'sans',size:19,line:18,spacing:10});
  const choices={paper:['auto','gray','green','cream','dark'],layout:['split','wide','reading'],top:['all','title','summary','none'],table:['auto','fill','scroll'],chinese:['sans','serif','mono'],latin:['sans','serif','mono']};
  const ranges={size:[14,28],line:[14,24],spacing:[4,20]};
  function normalize(value) {
    const input=value&&typeof value==='object'?value:{};
    const next={...defaults};
    for(const [key,allowed] of Object.entries(choices))if(allowed.includes(input[key]))next[key]=input[key];
    for(const [key,[min,max]] of Object.entries(ranges)){
      const num=Number(input[key]);
      if(input[key]!==null&&input[key]!==''&&Number.isFinite(num))next[key]=Math.max(min,Math.min(max,Math.round(num)));
    }
    return next;
  }
  const labels={size:value=>value+' px',line:value=>(value/10).toFixed(1),spacing:value=>(value/10).toFixed(1)+' em'};
  function sidebarHidden(manual,view,mode,layout){
    return Boolean(manual || (view==='editor' && (layout==='wide' || (layout==='reading' && mode!=='review'))));
  }
  window.StudioReading={defaults,normalize,sidebarHidden,syncLayout(){}};
  // Pure helpers are also used in the unit tests.
  if(typeof document==='undefined')return;
  const $=id=>document.getElementById(id);
  const root=document.documentElement;
  const panel=$('reading-settings'), toggle=$('reading-toggle');
  let state;
  try{state=normalize(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{state=normalize(null);}
  let previousFocus=null, manualSidebarHidden=false;
  try{manualSidebarHidden=localStorage.getItem(SIDEBAR_KEY)==='true';}catch{}
  function setSidebarHidden(value){
    manualSidebarHidden=value;
    try{localStorage.setItem(SIDEBAR_KEY,String(value));}catch{}
  }
  function syncLayout(){
    const active=root.dataset.studioView==='editor'&&root.dataset.previewMode!=='review'&&state.layout==='reading';
    $('exit-reading').hidden=!active;
    const hidden=sidebarHidden(manualSidebarHidden,root.dataset.studioView,root.dataset.previewMode,state.layout);
    root.dataset.sidebarHidden=String(hidden);
    const button=$('sidebar-toggle'), label=hidden?'展开侧边栏':'隐藏侧边栏';
    button.setAttribute('aria-expanded',String(!hidden));
    button.setAttribute('aria-label',label);
    button.title=label;
  }
  window.StudioReading.syncLayout=syncLayout;
  function apply({persist=true}={}){
    // Validated discrete data attributes map to CSS, including under strict CSP.
    for(const [key,value] of Object.entries(state)){
      root.dataset['reader'+key[0].toUpperCase()+key.slice(1)]=String(value);
    }
    for(const key of ['paper','layout','top','table']){
      for(const input of panel.querySelectorAll('input[name="reader-'+key+'"]'))input.checked=input.value===state[key];
    }
    for(const key of ['chinese','latin',...Object.keys(ranges)])$('reader-'+key).value=String(state[key]);
    for(const [key,label] of Object.entries(labels)){
      $('reader-'+key+'-value').textContent=label(state[key]);
      $('reader-'+key).setAttribute('aria-valuetext',label(state[key]));
    }
    syncLayout();
    if(persist)try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}
  }
  function set(key,value){state=normalize({...state,[key]:value});apply();}
  function open(){
    previousFocus=document.activeElement;panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    panel.querySelector('input[name="reader-paper"]:checked')?.focus({preventScroll:true});
  }
  function close(restore=true){
    panel.hidden=true;toggle.setAttribute('aria-expanded','false');
    if(restore)previousFocus?.focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>panel.hidden?open():close());
  $('open-reading-settings').addEventListener('click',open);
  $('reading-close').addEventListener('click',()=>close());
  $('reading-reset').addEventListener('click',()=>{state={...defaults};apply();});
  $('exit-reading').addEventListener('click',()=>set('layout','split'));
  $('sidebar-toggle').addEventListener('click',()=>{
    const hidden=root.dataset.sidebarHidden==='true';
    setSidebarHidden(!hidden);
    // A visible navigation button can also recover from editor reading/wide modes.
    if(hidden&&sidebarHidden(false,root.dataset.studioView,root.dataset.previewMode,state.layout))set('layout','split');
    else syncLayout();
  });
  panel.addEventListener('change',event=>{
    const el=event.target;
    if(el.name?.startsWith('reader-')&&el.checked)set(el.name.slice(7),el.value);
    if(['reader-chinese','reader-latin'].includes(el.id))set(el.id.slice(7),el.value);
  });
  for(const key of Object.keys(ranges))$('reader-'+key).addEventListener('input',event=>set(key,event.target.value));
  document.addEventListener('pointerdown',event=>{
    if(!panel.hidden&&!panel.contains(event.target)&&!toggle.contains(event.target)&&!$('open-reading-settings').contains(event.target))close(false);
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();close();}});
  apply({persist:false});
})();

/* Read-only catalog filtering, shared by the global search and article manager. */
(() => {
  const fold = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('zh-CN');
  function matches(entry,query) {
    const keywords=fold(query).trim().split(/\s+/).filter(Boolean);
    const haystack=fold([entry.title,entry.description,entry.slug,entry.path,entry.topic,entry.category,entry.url,...(entry.tags||[])].join(' '));
    return keywords.every(word=>haystack.includes(word));
  }
  function sort(entries,mode='modified'){
    const text=(a,b)=>String(a.title||'').localeCompare(String(b.title||''),'zh-CN')||String(a.path||a.slug).localeCompare(String(b.path||b.slug));
    const date=e=>String(e.date||'');
    const changed=e=>String(e.modifiedAt||e.date||'');
    return [...entries].sort((a,b)=>{
      if(mode==='title')return text(a,b);
      if(mode==='oldest')return (date(a)&&date(b)?date(a).localeCompare(date(b)):date(b).localeCompare(date(a)))||text(a,b);
      if(mode==='date')return date(b).localeCompare(date(a))||text(a,b);
      return changed(b).localeCompare(changed(a))||text(a,b);
    });
  }
  function filter(entries,{query='',site='all',publication='all',category='',tag='',order='modified'}={}){
    return sort(entries.filter(e=>(site==='all'||site===e.kind)&&(publication==='all'||publication===e.publication)&&(!category||category===e.category)&&(!tag||(e.tags||[]).includes(tag))&&matches(e,query)),order);
  }
  window.StudioCatalog={matches,sort,filter};
})();
