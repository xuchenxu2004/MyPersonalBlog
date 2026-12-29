import bank from './questions.json';
import { filterBank, grade, readEntry, storagePrefix } from './model.mjs';

type Question = (typeof bank)[number];
type Entry = { answers: string[]; note: string; review: ''|'wrong'|'mastered'; done: boolean };
const root = document.querySelector<HTMLElement>('[data-ielts]');
if (root) start(root);

function start(page: HTMLElement) {
  const find = <T extends HTMLElement = HTMLElement>(s: string, within: HTMLElement = page) => within.querySelector<T>(s)!;
  const all = (s:string, within: HTMLElement = page) => Array.from(within.querySelectorAll<HTMLElement>(s));
  const states: Record<string, Entry> = {};
  const params = new URLSearchParams(location.search);
  const search = find<HTMLInputElement>('[data-search]');
  const picks = all('[data-pick]');
  const sections = all('[data-exercise]');
  const tabs = all('[data-view]');
  const initial = bank.find(q => q.id === params.get('id'));
  let view = initial?.skill ?? tabs.find(t=> t.dataset.view===params.get('skill'))?.dataset.view ?? 'reading';
  let active = initial?.id || '';
  let filter = 'wrong';
  let visible:Question[] = [];
  function volatile() { find('[data-storage]').textContent='本机存储不可用，记录仅在本页有效'; }
  function save(id:string) {
    try { localStorage.setItem(storagePrefix+id, JSON.stringify(states[id])); }
    catch { volatile(); }
  }
  function scrollToPaper() {
    const anchor = find('[data-paper]');
    if (matchMedia('(max-width: 760px)').matches || anchor.getBoundingClientRect().top < 72) {
      anchor.scrollIntoView({block:'start'});
    }
  }
  function reveal(article:HTMLElement, open:boolean) {
    const toggle = find('[data-reveal]',article);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '收起解析' : find('[data-check]',article) ? '直接看解析' : '查看示范与解析';
    find('[data-model]',article).hidden = !open;
  }
  function clearFeedback(article:HTMLElement) {
    find('[data-result]',article).textContent = '';
    all('[data-mark]',article).forEach(mark => mark.textContent='');
    reveal(article,false);
  }
  function updateWords(article:HTMLElement, value:string) {
    const count = find('[data-words]',article);
    if (count) count.textContent=(value.match(/[a-zA-Z0-9]+(?:['’-][a-zA-Z0-9]+)*/g)?.length ?? 0)+' 词';
  }
  function restore(article:HTMLElement, entry:Entry) {
    all('[data-part]',article).forEach((part,i)=>{
      part.querySelectorAll('input').forEach(input=>{
        if (input.type==='radio') input.checked = input.value === entry.answers[i];
        else input.value=entry.answers[i] || '';
      });
    });
    const text = find<HTMLTextAreaElement>('[data-response]',article);
    if (text) { text.value=entry.answers[0] || ''; updateWords(article,text.value); }
    find<HTMLTextAreaElement>('[data-note]',article).value=entry.note;
    find('summary',article).textContent=entry.note ? '我的笔记 · 已记录' : '我的笔记';
  }
  function render() {
    const isBook = view==='mistakes';
    const pool:Question[]=filterBank(bank,states,view,filter,'');
    visible=filterBank(pool,states,view,filter,search.value);
    const old = active;
    if (!visible.some(q=>q.id===active)) active=visible[0]?.id ?? '';
    const current=visible.findIndex(q=>q.id===active);
    const done=pool.filter(q=>states[q.id].done).length;
    find('[data-progress]').textContent=isBook?pool.length+' 组':'已练 '+done+' / '+pool.length;
    find('[data-meter]').style.width=(pool.length?100*done/pool.length:0)+'%';
    find('[data-reviews]').hidden=!isBook;
    for (const button of all('[data-filter]')) {
      button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    }
    for (const tab of tabs) {
      const kind=tab.dataset.view;
      tab.setAttribute('aria-pressed',String(kind===view));
      if (kind===view) find('[data-group]').textContent=find('b',tab).textContent+(isBook?'':'题库');
      if(kind==='mistakes') find('[data-count]',tab).textContent=bank.filter(q=>states[q.id].review==='wrong').length+' 组';
    }
    picks.forEach(button=>{
      const id=button.dataset.pick!;
      button.hidden=!visible.some(q=>q.id===id);
      if(id===active) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
      const entry=states[id];
      find('small',button).textContent=entry.review==='wrong'?'重练':entry.review==='mastered'?'掌握':entry.done?'已练':'';
    });
    find('[data-none]').hidden=!!active;
    find('[data-empty]').hidden=!!active;
    find('[data-reason]').textContent=search.value?'试试清空搜索或换个关键词。':filter==='wrong'?'答错的阅读题和手动加入的练习会出现在这里。':'在解析下标记已掌握的错题会移到这里。';
    find('[data-pager]').hidden=!active;
    find<HTMLButtonElement>('[data-prev]').disabled=current<=0;
    find<HTMLButtonElement>('[data-next]').disabled=current>=visible.length-1;
    find('[data-index]').textContent=(current+1)+' / '+visible.length;
    const skill = visible[current]?.skill || (isBook?'':view);
    const guide=find<HTMLAnchorElement>('[data-guide]');
    guide.href='/topics/learning/ielts/'+(skill?skill+'/':'');
    guide.textContent=(tabs.find(t=>t.dataset.view===skill)?.querySelector('b')?.textContent || '四科')+'攻略 →';
    sections.forEach(article=>{
      const id=article.dataset.exercise!;
      if (id!==active && !article.hidden) clearFeedback(article);
      article.hidden=id!==active;
      if (article.hidden) return;
      const flag=find('[data-flag]',article);
      const review=states[id].review;
      flag.textContent=review==='wrong'?'移出错题本':review==='mastered'?'重新加入错题':'＋ 加入错题本';
      flag.setAttribute('aria-pressed',String(review==='wrong'));
      find('[data-master]',article).textContent=review==='wrong'?'我已掌握':review==='mastered'?'已掌握 ✓':'标记已练';
    });
    if (old!==active || isBook) {
      const url = new URL(location.href);
      url.searchParams.delete('id');
      url.searchParams.set('skill',view);
      if(active && !isBook) url.searchParams.set('id',active);
      history.replaceState(null,'',url);
    }
  }

  for (const article of sections) {
    const id = article.dataset.exercise!;
    try { states[id]=readEntry(localStorage.getItem(storagePrefix+id)); }
    catch { states[id]=readEntry(null); volatile(); }
    restore(article,states[id]);
    article.addEventListener('input',event=>{
      const input=event.target as HTMLInputElement;
      const entry=states[id];
      if(input.hasAttribute('data-note')) {
        entry.note=input.value;
        find('summary',article).textContent=input.value?'我的笔记 · 已记录':'我的笔记';
      } else {
        const i=Number(input.closest<HTMLElement>('[data-part]')?.dataset.part ?? 0);
        entry.answers[i]=input.value;
        updateWords(article,input.value);
        clearFeedback(article);
      }
      save(id);
    });
  }
  search.addEventListener('input',render);
  page.addEventListener('click',event=>{
    const button=(event.target as Element).closest('button');
    if(!button) return;
    const d=button.dataset;
    if(d.view||'return' in d) {
      view=d.view||'reading'; filter='wrong'; search.value=''; active=''; render(); return;
    }
    if (d.filter) {filter=d.filter; search.value=''; render(); return;}
    if(d.pick || 'prev' in d || 'next' in d) {
      const pos=visible.findIndex(q=>q.id===active);
      const next=d.pick || visible[pos+('prev' in d?-1:1)]?.id;
      if(next) {active=next; render();scrollToPaper();
        if(view!=='mistakes'){
          const url=new URL(location.href);
          url.searchParams.set('id',active);
          url.searchParams.set('skill',view);
          history.replaceState(null,'',url);
        }
      }
      return;
    }
    const article=button.closest<HTMLElement>('[data-exercise]');
    const question=visible.find(q=>q.id===active);
    if(!article || !question) return;
    const entry=states[active];
    const result=find('[data-result]',article);
    if('flag' in d) {
      entry.review=entry.review==='wrong'?'':'wrong';
    } else if('master' in d) {
      entry.done=true;
      if(entry.review==='wrong') entry.review='mastered';
    } else if('retry' in d) {
      if (entry.answers.some(v=>v?.trim()) && !confirm('清空本组作答并重练？笔记和错题状态会保留。')) return;
      entry.answers=[]; restore(article,entry); clearFeedback(article);
    } else if('reveal' in d) {
      const open=button.getAttribute('aria-expanded')!=='true';
      reveal(article,open);
      if(open && !question.parts && entry.answers[0]?.trim()) entry.done=true;
    } else if('check' in d && question.parts) {
      const grades=grade(question.parts,entry.answers);
      if(grades.includes(null)) {
        result.textContent='请先完成第 '+(grades.indexOf(null)+1)+' 小题。'; return;
      }
      all('[data-mark]',article).forEach((mark,i)=>{
        mark.textContent=grades[i]?'✓ 正确':'× 再想想';
        mark.dataset.correct=String(grades[i]);
      });
      const score=grades.filter(Boolean).length;
      entry.done=true;
      if(score!==grades.length) entry.review='wrong';
      result.textContent='答对 '+score+' / '+grades.length+' 题。'+(score!==grades.length?'已加入错题本。':entry.review==='wrong'?'确认能讲出理由后，再标记掌握。':'全部正确！');
      reveal(article,true);
    }
    save(active); render();
  });
  render();
}
