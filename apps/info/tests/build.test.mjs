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

test('首页按检索、最近收录、分类浏览组织，空分类和空专题不占入口', () => {
  const home = readFileSync(join(dist, 'index.html'), 'utf8');
  const directory = readFileSync(join(dist, 'resources/index.html'), 'utf8');
  const recent = home.indexOf('<h2>最近收录</h2>');
  assert.ok(home.includes('id="home-query"') && home.indexOf('id="home-query"') < recent);
  assert.ok(recent > 0 && home.indexOf('class="category-links"') > recent);
  const categories = new Set(Array.from(directory.matchAll(/data-category="([^"]+)"/g), m => m[1]));
  const options = directory.match(/<select id="category"[^>]*>(.*?)<\/select>/s)?.[1] || '';
  const visibleCategories = Array.from(options.matchAll(/<option value="([^"]+)"/g), m => m[1]);
  assert.deepEqual(new Set(visibleCategories), categories);
  const links = Array.from(home.matchAll(/href="\/resources\/\?category=([^"]+)"/g), m => decodeURIComponent(m[1])
    .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
  assert.deepEqual(new Set(links), categories);
  for (const [, path] of home.matchAll(/href="\/(collections\/[^/]+\/)" class="collection-card"/g)) {
    assert.match(readFileSync(join(dist, path, 'index.html'), 'utf8'), /class="resource-card"/);
  }
});

test('所有信息库页面使用正确的站点品牌全称', () => {
  for (const page of pages) {
    const html = readFileSync(join(dist, page), 'utf8');
    assert.match(html, /<title>[^<]* · XUCHENXU2004<\/title>/, page);
  }
});

test('每页只有一个主标题，资源条目同时保留站内详情和独立原站链接', () => {
  for (const page of pages) {
    const html = readFileSync(join(dist, page), 'utf8');
    assert.equal((html.match(/<h1\b/g) || []).length, 1, page);
    const cards = Array.from(html.matchAll(/<article class="resource-card"[^>]*>(.*?)<\/article>/gs), m => m[1]);
    if (page === 'index.html' || page === 'resources/index.html') assert.ok(cards.length > 0, page);
    for (const card of cards) {
      assert.match(card, /class="resource-detail-link" href="\/resources\/[^"]+\//, page);
      assert.match(card, /href="https?:\/\/[^"]+" target="_blank" rel="noopener noreferrer" class="source-link"/, page);
    }
  }
});
