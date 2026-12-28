import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');
const pages = readdirSync(dist, { recursive: true }).filter(path => path.endsWith('.html'));
const portals = [
  process.env.PUBLIC_HOME_URL || 'https://xuchenxu2004.com',
  process.env.PUBLIC_BLOG_URL || 'https://blog.xuchenxu2004.com',
  process.env.PUBLIC_KNOWLEDGE_URL || 'https://lib.xuchenxu2004.com',
  process.env.PUBLIC_MC_URL || 'https://mc.xuchenxu2004.com',
];

test('四个栏目和公开资源都有独立页面，未发布模板不进入页面或搜索数据', () => {
  for (const section of ['', 'archive/', 'collections/', 'resources/']) {
    assert.ok(pages.includes(section + 'index.html'), section);
  }
  assert.ok(pages.some(path => /^resources\/.+\/index\.html$/.test(path)));
  assert.ok(!pages.includes('resources/template/index.html'));
  for (const page of pages) {
    assert.doesNotMatch(readFileSync(join(dist, page), 'utf8'), /待筛选资源模板|\/resources\/template\//, page);
  }
});

test('所有页面都保留跨站导航，站内链接及静态资源指向实际文件', () => {
  for (const page of pages) {
    const html = readFileSync(join(dist, page), 'utf8');
    const nav = html.match(/<nav\b[^>]*class="site-nav"[^>]*>(.*?)<\/nav>/s)?.[1];
    assert.ok(nav, page);
    const links = Array.from(nav.matchAll(/href="([^"]+)"/g), match => match[1]);
    for (const link of ['/', ...portals]) assert.ok(links.includes(link), page + ' → ' + link);
    for (const [, href] of html.matchAll(/(?:src|href)="(\/(?!\/)[^"]*)"/g)) {
      const pathname = decodeURIComponent(new URL(href, 'https://info.xuchenxu2004.com').pathname);
      const path = join(dist, pathname, pathname.endsWith('/') ? 'index.html' : '');
      assert.ok(statSync(path, {throwIfNoEntry:false})?.isFile(), page + ' → ' + href);
    }
  }
});
