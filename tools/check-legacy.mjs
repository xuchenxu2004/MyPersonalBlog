// Run with Node 24 from a fresh checkout, before installing any site dependencies.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { quickLinks } from '../apps/blog/src/data/quick-links.ts';

const root = join(import.meta.dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
const library = 'https://lib.xuchenxu2004.com';
const nav = 'https://blog.xuchenxu2004.com/nav/';
const archive = library + '/archive/';
const sections = ['10.微机技术', '20.人工智能', '40.文化有限', '60.生活爱好', '99.指南'];

// Pin both ends so swapping two otherwise valid destinations also fails.
const notes = new Map([
  ['10.微机技术/20.前端开发/08.HTML', 'engineering/web-development/html-basics'],
  ['10.微机技术/20.前端开发/15.CSS', 'engineering/web-development/css-basics'],
  ['10.微机技术/20.前端开发/20. Vue', 'engineering/web-development/vue-basics'],
  ['10.微机技术/22.前端技术/02.前端学习路径', 'engineering/web-development/frontend-roadmap'],
  ['10.微机技术/22.前端技术/05.静态网页生成器', 'engineering/web-development/static-site-generators'],
  ['20.人工智能/10.机器学习/10.神经网络基础知识', 'ai/machine-learning/neural-network-basics'],
  ['40.文化有限/10.校园事物/05.毕业论文开题报告', 'languages/thesis-proposal'],
  ['99.指南/03.简介/01.由此开始', 'engineering/web-development/site-origins'],
  ['99.指南/10. Markdown 学习/20.Markdown入门', 'learning/markdown-basics'],
  ['99.指南/10. Markdown 学习/25.Markdown进阶', 'learning/markdown-advanced'],
  ['99.指南/30. Vitepress 学习/20. VitePress 目录规划', 'engineering/web-development/vitepress-directory'],
  ['99.指南/70.文件整理/20.文件整理', 'learning/file-organization'],
  ['99.指南/80.写作指南/10.写作排版[转载]', 'languages/chinese-typesetting'],
]);
const emptyPages = [
  '10.微机技术/20.前端开发/19.JavaScript',
  '40.文化有限/20.读书笔记/20.文学类/01.窄门',
  '40.文化有限/20.读书笔记/20.文学类/10.局外人',
];

const expected = new Map();
for (const suffix of ['', '/', '/index.html']) {
  expected.set('/nav' + suffix, nav);
  expected.set('/archive' + suffix, archive);
}
function legacyPage(source, target) {
  expected.set('/' + source, target);
  expected.set('/' + source + '.html', target);
}
for (const section of sections) {
  const name = section.slice(3);
  legacyPage(section + '/01.' + name, archive + '#' + name);
}
for (const [source, slug] of notes) legacyPage(source, library + '/topics/' + slug + '/');
for (const source of emptyPages) legacyPage(source, archive);
assert.equal(expected.size, 48);

const seen = new Set();
for (const [index, raw] of read('apps/home/public/_redirects').split('\n').entries()) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const [path, destination, status, ...extra] = line.split(/\s+/);
  const where = '_redirects:' + (index + 1);
  assert.ok(destination && !extra.length, where + ' invalid redirect');
  const source = decodeURIComponent(path);
  assert.ok(!seen.has(source), where + ' duplicate ' + source);
  seen.add(source);
  if (!expected.has(source)) continue;
  assert.equal(path, encodeURI(source), where + ' invalid path encoding');
  assert.equal(status, '301', where + ' expected a permanent redirect');
  assert.equal(destination, encodeURI(expected.get(source)), where + ' wrong target for ' + source);
}
for (const source of expected.keys()) assert.ok(seen.has(source), 'Missing redirect for ' + source);

// Only the simple top-level YAML scalars used by the migrated notes are needed here.
function publicMarkdown(file) {
  const match = read('apps/knowledge/' + file).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  assert.ok(match, file + ' missing frontmatter');
  for (const field of match[1].matchAll(/^(publication|draft):[ \t]*(.*)$/gm)) {
    const value = field[2].replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2');
    assert.equal(value, field[1] === 'publication' ? 'published' : 'false', file + ' is not public');
  }
  return match[2];
}

const index = publicMarkdown('archive/index.md');
const headings = Array.from(index.matchAll(/^##[ \t]+(.+)$/gm), m => m[1].trim());
for (const section of sections) {
  assert.equal(headings.filter(h => h === section.slice(3)).length, 1, 'Missing or duplicate anchor for ' + section);
}
const links = new Set(Array.from(index.matchAll(/\[[^\]\n]+\]\(([^)]+)\)/g), m => m[1]));
assert.ok(links.has(nav) && links.has('/archives/'), 'Missing archive navigation');
assert.match(read('apps/knowledge/src/components/ArchiveDirectory.astro'), /href=["']\/archive\/["']/);
const media = new Set();
for (const slug of notes.values()) {
  assert.ok(links.has('/topics/' + slug + '/'), 'Missing legacy archive entry for ' + slug);
  const segments = slug.split('/');
  for (let i = 1; i < segments.length; i++) {
    publicMarkdown('topics/' + segments.slice(0, i).join('/') + '/index.md');
  }
  const body = publicMarkdown('topics/' + slug + '.md');
  assert.ok(body.replace(/^# .+$/gm, '').trim(), 'Empty article ' + slug);
  for (const [, path] of body.matchAll(/!\[[^\]\n]*\]\((\/media\/[\w./-]+)\)/g)) {
    assert.ok(!path.includes('..'), 'Invalid media path ' + path);
    const file = statSync(join(root, 'apps/knowledge/public', path));
    assert.ok(file.isFile() && file.size > 0, 'Empty or missing image ' + path);
    media.add(path);
  }
}
assert.ok(media.size >= 4, 'Missing legacy illustrations');

assert.match(read('apps/blog/src/pages/nav.astro'), /quickLinks\.map\(/);
assert.match(read('apps/blog/src/config/navBarConfig.ts'), /url:\s*["']\/nav\/["']/);
const minimums = { 官方网站: 3, 搭建参考: 3, 前端学习路径: 1, 博客链接: 8, 其他搭建: 1, 插件网站: 1 };
const groups = new Map();
const urls = new Set();
for (const { title, links } of quickLinks) {
  assert.ok(title.trim() && !groups.has(title), 'Invalid navigation group ' + title);
  groups.set(title, links.length);
  for (const [name, href] of links) {
    const url = new URL(href);
    assert.ok(name.trim() && /^https?:$/.test(url.protocol) && !url.username && !url.password, 'Invalid link ' + name);
    assert.ok(!urls.has(url.href), 'Duplicate link ' + href);
    urls.add(url.href);
  }
}
for (const [title, count] of Object.entries(minimums)) {
  assert.ok(groups.get(title) >= count, title + ' needs at least ' + count + ' links');
}
console.log(`Legacy checks passed: ${expected.size} redirects, ${sections.length} sections, ${notes.size} notes, ${media.size} images, ${groups.size} navigation groups and ${urls.size} links.`);
