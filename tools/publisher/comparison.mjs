import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const theme = 'mizuki';

export function comparisonInfo(directory) {
  const file = join(directory, '_themes', 'manifest.json');
  if (!existsSync(file)) return null;
  const info = JSON.parse(readFileSync(file, 'utf8'));
  return info.active === theme ? info : null;
}

// Use only the rendered pages. Mizuki's first h1 is the site banner.
function pages(directory) {
  const posts = join(directory, 'posts');
  const list = [
    { path: '/', title: '博客首页' },
    { path: '/archive/', title: '文章归档' },
    { path: '/nav/', title: '快捷导航' },
  ];
  if (!existsSync(posts)) return list;
  const site = readFileSync(join(directory, 'index.html'), 'utf8').match(/<title>([^<]+?) - /)?.[1];
  for (const file of readdirSync(posts, { recursive: true }).sort()) {
    if (!file.endsWith('/index.html')) continue;
    const html = readFileSync(join(posts, file), 'utf8');
    const slug = file.slice(0, -'index.html'.length);
    let title = html.match(/<title>([^<]+)<\/title>/)?.[1] || slug;
    const suffix = ' - ' + site;
    if (site && title.endsWith(suffix)) title = title.slice(0, -suffix.length);
    list.push({
      path: '/posts/' + slug.split('/').map(encodeURIComponent).join('/'),
      title: title.replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&'),
    });
  }
  return list;
}

// Add this panel only after local indexing, never to the published build.
export function addComparison(site) {
  const target = join(site, '_themes');
  mkdirSync(target);
  const manifest = { active: theme, themes: [theme], pages: pages(site), built: Date.now() };
  for (const file of ['themes.css', 'themes.js']) {
    copyFileSync(new URL('public/' + file, import.meta.url), join(target, file));
  }
  const template = readFileSync(new URL('public/themes.html', import.meta.url), 'utf8');
  const html = template.replace(/<meta\b[^>]*name="publisher-token"[^>]*>/g, '');
  if (html.includes('__PUBLISHER_TOKEN__')) throw new Error('本机预览模板仍包含发布台凭证占位符。');
  writeFileSync(join(target, 'index.html'), html);
  writeFileSync(join(target, 'manifest.json'), JSON.stringify(manifest));
}
