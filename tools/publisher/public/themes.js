const byId = id => document.getElementById(id);
const token = document.querySelector('meta[name="publisher-token"]')?.content;
const base = token ? 'http://127.0.0.1:4175' : location.origin;
const devices = [
  { id: 'desktop', title: '电脑', width: 1200 },
  { id: 'mobile', title: '手机', width: 390 },
];
let comparison;
let busy = false;
const cards = byId('cards');
const page = byId('page');
const refresh = byId('refresh');
const sizeButtons = document.querySelectorAll('[data-size][type="button"]');
const screens = new ResizeObserver(entries => {
  for (const {target, contentRect} of entries) {
    if (!contentRect.width) continue;
    const frame = target.querySelector('iframe');
    const scale = contentRect.width / Number(frame.width);
    frame.style.height = Math.ceil(contentRect.height / scale) + 'px';
    frame.style.transform = 'scale(' + scale + ')';
  }
});

function renderFrames() {
  screens.disconnect();
  cards.replaceChildren();
  if (!comparison || !page.value) return;
  const url = new URL(page.value, base);
  if (url.origin !== base) throw new Error('预览只支持本机博客。');
  byId('open').href = url.href;
  url.searchParams.set('sample', comparison.built);
  for (const device of devices) {
    const card = byId('card').content.firstElementChild.cloneNode(true);
    card.dataset.device = device.id;
    card.querySelector('h2').textContent = device.title;
    card.querySelector('.badge').textContent = device.width + ' px';
    const frame = card.querySelector('iframe');
    frame.title = device.title + ' · ' + page.selectedOptions[0].text;
    frame.width = device.width;
    frame.src = url.href;
    cards.append(card);
    screens.observe(card.querySelector('.screen'));
  }
}

function render() {
  const selected = page.value || new URLSearchParams(location.search).get('page');
  page.replaceChildren();
  for (const entry of comparison?.pages || []) {
    if (entry.path.startsWith('/') && new URL(entry.path, base).origin === base) {
      page.add(new Option(entry.title, entry.path));
    }
  }
  if ([...page.options].some(entry => entry.value === selected)) page.value = selected;
  byId('controls').hidden = !page.value;
  byId('built').textContent = comparison ? '生成于 ' + new Date(comparison.built).toLocaleString('zh-CN', {hour12:false}) : '';
  refresh.hidden = !token;
  refresh.textContent = comparison ? '更新预览' : '生成预览';
  byId('note').textContent = token
    ? '请保持 pnpm blog:preview 在 4175 端口运行。更新预览只会重新构建本机博客。'
    : '本页为只读预览。运行 pnpm blog:compare 可重新生成。';
  if (!comparison) byId('message').textContent = '点击「生成预览」构建 Mizuki 博客，再运行 pnpm blog:preview 查看页面。';
  renderFrames();
}

async function load(rebuild = false) {
  if (busy) return;
  busy = true;
  const message = byId('message');
  const log = byId('log');
  log.hidden = true;
  refresh.disabled = true;
  try {
    if (!token) {
      const result = await fetch('./manifest.json', {cache:'no-store'});
      if (!result.ok) throw new Error('请重新运行 pnpm blog:compare 生成预览页面。');
      comparison = await result.json();
    } else {
      const options = { headers:{ 'X-Publisher-Token': token } };
      if (rebuild) {
        message.textContent = '正在构建本机博客，完成后会自动更新预览…';
        options.method = 'POST';
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify({ action: 'preview', current: 'mizuki' });
      }
      const response = await fetch('/api/themes', options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.ok === false) throw new Error(data.message + '\n' + data.log);
      comparison = (rebuild ? data.state : data).comparison;
    }
    message.textContent = rebuild ? '预览已更新。' : '';
    render();
  } catch (error) {
    message.textContent = '';
    log.textContent = error.message;
    log.hidden = false;
    refresh.hidden = !token;
  } finally {
    busy = false;
    refresh.disabled = false;
  }
}
page.addEventListener('change', () => {
  const url = new URL(location.href);
  url.searchParams.set('page', page.value);
  history.replaceState(null, '', url);
  renderFrames();
});
sizeButtons.forEach(button => button.addEventListener('click', () => {
  cards.dataset.size = button.dataset.size;
  sizeButtons.forEach(el => el.setAttribute('aria-pressed', String(el === button)));
}));
refresh.addEventListener('click', () => load(true));
load();
