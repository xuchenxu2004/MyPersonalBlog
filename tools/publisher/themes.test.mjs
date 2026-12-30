import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { buildBlog, themeState } from './themes.mjs';
import { handlePublisherRequest } from './server.mjs';

const preview = { action: 'preview', current: 'mizuki' };

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'xu-studio-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function buildFixture(theme, directory) {
  assert.equal(theme, 'mizuki');
  const pages = {
    'index.html': '<title>XUCHENXU2004 - Blog</title><main id="main-grid"></main>',
    'archive/index.html': '归档',
    'nav/index.html': '快捷导航',
    'pagefind/pagefind.js': '/* test */',
    'posts/first/index.html': '<title>知识 &amp; 学习 - XUCHENXU2004</title><h1>站点横幅</h1>',
  };
  for (const [path, html] of Object.entries(pages)) {
    mkdirSync(join(directory, dirname(path)), { recursive: true });
    writeFileSync(join(directory, path), html);
  }
  return { ok: true };
}

test('预览面板仅允许本机访问，校验令牌、来源与操作，不再接受旧主题切换请求', async () => {
  async function request(url, token, data, origin = 'http://127.0.0.1:4180', host = '127.0.0.1:4180') {
    const req = Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []);
    Object.assign(req, {
      url, method: data ? 'POST' : 'GET',
      headers: { host, origin, 'content-type': 'application/json', 'x-publisher-token': token },
    });
    const result = {};
    await handlePublisherRequest(req, {
      setHeader() {}, writeHead(status) { result.status = status; }, end(body) { result.body = body; },
    });
    return result;
  }
  const panel = await request('/themes/');
  assert.equal(panel.status, 200);
  const token = panel.body.match(/name="publisher-token" content="([^"]+)"/)?.[1];
  assert.ok(token && token !== '__PUBLISHER_TOKEN__');
  assert.match(panel.body, /Mizuki/);
  for (const size of ['desktop', 'mobile', 'both']) assert.ok(panel.body.includes('data-size="' + size + '"'));
  for (const resource of ['/themes/themes.css', '/themes/themes.js']) assert.equal((await request(resource)).status, 200);
  assert.equal((await request('/themes/', null, null, undefined, 'example.org')).status, 403);
  assert.equal((await request('/api/themes')).status, 403);
  const info = JSON.parse((await request('/api/themes', token)).body);
  assert.deepEqual(info.themes, ['mizuki']);
  assert.equal(info.current, 'mizuki');
  assert.equal((await request('/api/themes', token, preview, 'https://example.org')).status, 403);
  assert.equal((await request('/api/themes', 'expired', preview)).status, 403);
  for (const data of [
    { ...preview, theme: '../private' }, { ...preview, current: 'astropaper' },
    { action: 'preview' }, { action: 'rebuild' },
    { ...preview, action: 'apply', theme: 'classic' }, { ...preview, action: 'restore' },
  ]) assert.equal((await request('/api/themes', token, data)).status, 400);
});

test('旧设置不会覆盖 Mizuki，预览只读取构建后的文章，静态面板没有凭证', async t => {
  const root = workspace(t);
  const settings = join(root, '.theme.local.json');
  writeFileSync(settings, '{"current":"classic"}');
  assert.equal(themeState(root).preview, null);
  const result = await buildBlog(preview, buildFixture, root);
  assert.equal(result.state.preview, 'mizuki');
  assert.deepEqual(result.state.comparison.pages.map(p => p.path), ['/', '/archive/', '/nav/', '/posts/first/']);
  assert.equal(result.state.comparison.pages.at(-1).title, '知识 & 学习');
  assert.equal(readFileSync(settings, 'utf8'), '{"current":"classic"}');
  const panel = join(root, 'dist/_themes');
  assert.doesNotMatch(readFileSync(join(panel, 'index.html'), 'utf8'), /publisher-token|__PUBLISHER_TOKEN__/i);
  for (const asset of ['themes.js', 'themes.css', 'manifest.json']) assert.ok(existsSync(join(panel, asset)));
});

test('失败、不完整及并发构建保留上次预览，后续可以重新构建', async t => {
  const root = workspace(t);
  const run = runner => buildBlog({ action: 'rebuild' }, runner, root);
  await run(buildFixture);
  const previous = themeState(root);
  const marker = join(root, 'dist/last-success');
  writeFileSync(marker, 'before');
  assert.equal((await run(() => ({ ok: false }))).ok, false);
  await assert.rejects(run(() => ({ ok: true })), /不完整/);
  await assert.rejects(run(() => { throw new Error('test failure'); }), /test failure/);
  const pending = run(async (...args) => {
    await assert.rejects(run(buildFixture), /构建正在进行/);
    assert.equal(readFileSync(marker, 'utf8'), 'before');
    assert.deepEqual(themeState(root), previous);
    return buildFixture(...args);
  });
  assert.ok((await pending).ok);
  assert.equal(existsSync(marker), false);
  assert.deepEqual(readdirSync(join(root, '.cache')), []);
});
