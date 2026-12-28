// Run after a static build; fails CI on missing routes, local assets, or broken HTML landmarks.
import assert from 'node:assert/strict';
import { existsSync, statSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicCatalog } from '../catalog.mts';
import { tagPath } from '../src/lib/tag-path.mjs';

const app = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(app, process.env.KNOWLEDGE_OUTPUT_DIR || 'dist');
const flatten = nodes => nodes.flatMap(node => [node, ...flatten(node.children)]);
const excluded = [];
const nodes = flatten(publicCatalog(excluded));
const tags = new Set(nodes.filter(n => n.kind === 'article').flatMap(n => n.tags));
const sections = ['/', '/posts/', '/categories/', '/archives/', '/archive/', '/tags/', '/search/', '/about/', '/reading/', '/guide/'];
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? files(path) : [path];
});
const isFile = path => existsSync(path) && statSync(path).isFile();
function hasDestination(url) {
  const path = resolve(root, '.' + decodeURIComponent(url.split(/[?#]/, 1)[0]));
  const rel = relative(root, path);
  if (rel.startsWith('..')) return false;
  return isFile(path) || isFile(join(path, 'index.html'));
}
assert.ok(existsSync(root), 'Run pnpm build before auditing.');
for (const path of [...sections, ...nodes.map(node => node.url), ...[...tags].map(tagPath)]) {
  assert.ok(hasDestination(path), 'Missing expected route: ' + path);
}
for (const path of excluded) {
  const url = '/' + path.replace(/(?:\/index)?\.md$/, '');
  assert.ok(!hasDestination(url), 'Non-public source has a generated route: ' + path);
}
for (const path of ['/404.html', '/pagefind/pagefind.js', '/pagefind/pagefind-ui.js', '/favicon.svg']) {
  assert.ok(hasDestination(path), 'Missing generated asset: ' + path);
}
const htmlFiles = files(root).filter(path => path.endsWith('.html'));
const broken = [];
let images = 0;
for (const path of htmlFiles) {
  // Example markup occurs both in Nova's copy button and as text in code blocks.
  const html = readFileSync(path, 'utf8')
    .replace(/\sdata-code=(?:"[^"]*"|'[^']*')/g, '')
    .replace(/<code\b[^>]*>[\s\S]*?<\/code>/gi, '');
  const name = relative(root, path);
  const redirect = html.match(/<meta[^>]*http-equiv="refresh"[^>]*url=([^"]+)/i);
  if (redirect) {
    assert.ok(hasDestination(new URL(redirect[1], 'https://local.invalid').pathname), name + ': broken redirect');
    continue;
  }
  assert.equal([...html.matchAll(/<h1(?:\s|>)/gi)].length, 1, name + ': expected one h1');
  // Only root-relative navigations/assets, not external links or inline code.
  for (const match of html.matchAll(/\s(?:href|src)=(["'])(\/(?!\/)[^"'<>]*?)\1/g)) {
    const url = match[2].replaceAll('&amp;', '&');
    if (!hasDestination(url)) broken.push(name + ': ' + url);
    if (url.startsWith('/media/')) images++;
  }
}
assert.deepEqual([...new Set(broken)], [], 'Broken internal routes/assets');
console.log(`Build audit passed: ${htmlFiles.length} HTML pages, ${nodes.length} catalog routes, ${tags.size} tags, ${images} media references.`);
