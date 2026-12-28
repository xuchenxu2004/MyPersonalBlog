import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import sharp from 'sharp';
import { publish } from './git-publish.mjs';
import { prepare } from './publisher.mjs';
import { handlePublisherRequest } from './server.mjs';

const input = {
  kind: 'blog', slug: 'test-studio-release', title: '测试', body: '正文', description: '摘要',
  publication: 'published', date: '2026-12-28', category: '技术实践', topic: 'topics/ai/llm-applications',
};
const plan = await prepare(input);
const image = (await sharp({ create: { width: 2, height: 2, channels: 3, background: '#abcdef' } }).png().toBuffer()).toString('base64');

// Every Git subprocess is restricted to local file transport in this test
// process. No actual working tree, user Git config or server is involved.
function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'xu-studio-publish-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'workspace');
  const remote = join(temp, 'origin.git');
  mkdirSync(root);
  const env = { ...process.env, GIT_ALLOW_PROTOCOL: 'file', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  for (const key of ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_NAMESPACE']) delete env[key];
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  const origin = (...args) => git('--git-dir=' + remote, ...args);
  const write = (path, value) => {
    const dest = join(root, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, value);
  };
  git('init', '--initial-branch=main');
  git('init', '--bare', '--initial-branch=main', remote);
  git('config', 'user.name', 'Studio Test');
  git('config', 'user.email', 'publisher@example.invalid');
  git('remote', 'add', 'origin', remote);
  write('editor.txt', 'initial');
  for (const part of ['ai', 'ai/llm-applications']) write('apps/knowledge/topics/' + part + '/index.md', '# 测试');
  git('add', 'editor.txt', 'apps/knowledge/topics');
  git('commit', '-m', 'initial');
  git('push', '-u', 'origin', 'main');
  const base = git('rev-parse', 'HEAD');
  let saves = 0;
  function save(note) {
    saves++;
    write(note.relative, note.markdown);
    for (const asset of note.assets) write(asset.relative, asset.bytes);
    return { path: note.relative, backup: null, images: note.assets.map(asset => asset.relative) };
  }
  const send = (item, replace = false) => publish(item, replace, { root, save, allowedOrigins: [remote] });
  return { root, git, remote, origin, write, send, base, saves: () => saves };
}

test.before(() => {
  process.env.GIT_ALLOW_PROTOCOL = 'file';
  process.env.GIT_CONFIG_GLOBAL = '/dev/null';
  process.env.GIT_CONFIG_NOSYSTEM = '1';
});

test('仅推送审核过的文章与配图，保留其他已暂存、未暂存、未跟踪内容和本地标签', async t => {
  const { root, git, origin, write, send, base } = fixture(t);
  const note = await prepare({ ...input, body: '![测试](pic.png)', images: [{ name: 'pic.png', base64: image }] });
  git('config', 'push.followTags', 'true');
  git('tag', '-a', '-m', '本地标签', 'local');
  write('editor.txt', 'staged');
  git('add', 'editor.txt');
  write('editor.txt', 'unstaged');
  write('private-inbox/note.md', 'private');
  const before = git('status', '--porcelain');
  const result = await send({ plan: note });
  assert.equal(result.url, 'https://blog.xuchenxu2004.com/posts/' + input.slug + '/');
  assert.equal(result.sha, origin('rev-parse', 'main'));
  assert.equal(origin('rev-parse', 'main^'), base);
  assert.equal(origin('tag'), '');
  assert.deepEqual(origin('diff', '--name-only', base, 'main').split('\n').sort(), [note.relative, ...result.images].sort());
  assert.equal(origin('show', 'main:' + note.relative), note.markdown.trimEnd());
  assert.equal(git('status', '--porcelain'), before);
  assert.equal(git('show', ':editor.txt'), 'staged');
  assert.equal(readFileSync(join(root, 'editor.txt'), 'utf8'), 'unstaged');

  const revision = { ...note, previousDigest: 'existing', markdown: note.markdown + '\n修订\n' };
  await assert.rejects(send({ plan: revision }), /确认覆盖/);
  const revised = await send({ plan: revision }, true);
  assert.notEqual(revised.sha, result.sha);
  const duplicate = await send({ plan: revision }, true);
  assert.equal(duplicate.unchanged, true);
  assert.equal(duplicate.sha, revised.sha);
  assert.equal(git('status', '--porcelain'), before);
});

test('嵌套知识主题与精选信息使用各自的文章地址', async t => {
  const { send } = fixture(t);
  const knowledge = await prepare({ ...input, kind: 'knowledge', body: '![[pic.png]]', images: [{ name: 'pic.png', base64: image }] });
  const info = await prepare({ ...input, kind: 'info', url: 'https://example.org' });
  assert.equal((await send({ plan: knowledge })).url, 'https://lib.xuchenxu2004.com/' + input.topic + '/' + input.slug + '/');
  assert.equal((await send({ plan: info })).url, 'https://info.xuchenxu2004.com/resources/' + input.slug + '/');
});

test('拒绝私人、草稿、历史恢复、越界路径及非本篇配图', async () => {
  for (const extra of [
    { kind: 'private' }, { publication: 'draft' }, { publication: 'archived' }, { restore: true },
    { relative: 'apps/blog/src/content/posts/../extra.md' }, { relative: 'apps/blog/src/content/posts/index.md' },
    { relative: '.github/workflows/ci.yml' }, { assets: [{ relative: 'apps/blog/public/media/other/extra.webp', bytes: Buffer.from('other') }] },
  ]) await assert.rejects(publish({ plan: { ...plan, ...extra } }, false, { root: '/missing' }), /只允许|仅允许|仅可/);
});

test('拒绝误配的仓库、其他分支、已暂存的目标、单独引用的本地图片和额外提交', async t => {
  const { root, git, send, saves, write, base, origin } = fixture(t);
  await assert.rejects(publish({ plan }, false, { root }), /origin/);
  git('remote', 'set-url', '--push', 'origin', root);
  await assert.rejects(send({ plan }), /origin/);
  git('config', '--unset-all', 'remote.origin.pushurl');
  git('switch', '-c', 'test');
  await assert.rejects(send({ plan }), /main/);
  git('switch', 'main');
  write('apps/blog/public/media/reused.webp', 'local');
  await assert.rejects(send({ plan: { ...plan, reusedPaths: ['/media/reused.webp'] } }), /引用图片/);
  write(plan.relative, 'staged');
  git('add', plan.relative);
  await assert.rejects(send({ plan }), /暂存/);
  git('commit', '-m', 'extra local commit');
  await assert.rejects(send({ plan }), /未同步/);
  assert.equal(origin('rev-parse', 'main'), base);
  assert.equal(saves(), 0);
});

test('网络中断或拒绝后只重试已审核的同一个提交，不重复写入，不带入此后的改动', async t => {
  const { send, remote, git, origin, saves, write, base } = fixture(t);
  const hook = join(remote, 'hooks/pre-receive');
  mkdirSync(dirname(hook), { recursive: true });
  writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const item = { plan };
  await assert.rejects(send(item), /尚未确认推送/);
  assert.equal(item.pending.sha, git('rev-parse', 'HEAD'));
  assert.equal(origin('rev-parse', 'main'), base);
  rmSync(hook);
  write(plan.relative, 'changed after review');
  await assert.rejects(send(item), /已变化/);
  write(plan.relative, plan.markdown);
  const result = await send(item);
  assert.equal(origin('rev-parse', 'main'), result.sha);
  assert.equal(origin('rev-parse', 'main^'), base);
  assert.equal((await send(item)).sha, result.sha);
  assert.equal(saves(), 1);
});

test('远端领先或已分叉时，不写入文件或推送本机提交', async t => {
  const { origin, base, send, saves, git } = fixture(t);
  const other = origin('-c', 'user.name=Other', '-c', 'user.email=other@example.invalid',
    'commit-tree', base + '^{tree}', '-p', base, '-m', 'remote update');
  origin('update-ref', 'refs/heads/main', other, base);
  // The stale local tracking ref must not be used to infer the live remote.
  assert.equal(git('rev-parse', 'origin/main'), base);
  await assert.rejects(send({ plan }), /未同步/);
  assert.equal(saves(), 0);
  assert.equal(origin('rev-parse', 'main'), other);
  assert.equal(git('rev-parse', 'HEAD'), base);
});

test('本地提交失败时保留文章，修复后可通过新的审核预览发布', async t => {
  const { root, send, base, origin } = fixture(t);
  const hook = join(root, '.git/hooks/pre-commit');
  mkdirSync(dirname(hook), { recursive: true });
  writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const item = { plan };
  await assert.rejects(send(item), /提交未完成/);
  assert.equal(item.saved.path, plan.relative);
  assert.equal(item.pending, undefined);
  assert.equal(readFileSync(join(root, plan.relative), 'utf8'), plan.markdown);
  assert.equal(origin('rev-parse', 'main'), base);
  rmSync(hook);
  const result = await send({ plan: { ...plan, previousDigest: 'existing' } }, true);
  assert.equal(origin('rev-parse', 'main'), result.sha);
});

test('提交钩子额外写入文件时，阻止任何推送', async t => {
  const { send, root, origin, base } = fixture(t);
  const hook = join(root, '.git/hooks/pre-commit');
  mkdirSync(dirname(hook), { recursive: true });
  writeFileSync(hook, '#!/bin/sh\necho injected > unexpected\ngit add unexpected\n', { mode: 0o755 });
  const item = { plan };
  await assert.rejects(send(item), /审核内容不一致/);
  assert.equal(origin('rev-parse', 'main'), base);
  assert.ok(existsSync(join(root, plan.relative)));
  assert.equal(item.pending, undefined);
});

test('发布接口限制本机来源、令牌、审核编号、参数与确认状态', async () => {
  async function request(url, data, token, origin = 'http://127.0.0.1:4180') {
    const req = Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []);
    Object.assign(req, { url, method: data ? 'POST' : 'GET', headers: {
      host: '127.0.0.1:4180', origin, 'x-publisher-token': token, 'content-type': 'application/json',
    } });
    const result = {};
    await handlePublisherRequest(req, {
      setHeader() {}, writeHead(status) { result.status = status; },
      end(body) { result.body = data ? JSON.parse(body) : body; },
    });
    return result;
  }
  const token = (await request('/')).body.match(/name="publisher-token" content="([^"]+)"/)[1];
  const draft = await request('/api/preview', { ...input, publication: 'draft' }, token);
  const clean = { id: draft.body.id, reviewed: true, allowReplace: false };
  assert.equal((await request('/api/publish', clean, token, 'https://example.org')).status, 403);
  assert.equal((await request('/api/publish', clean, 'fake')).status, 403);
  const send = extra => request('/api/publish', { ...clean, ...extra }, token);
  assert.match((await send({ id: 'missing' })).body.error, /预览已失效/);
  assert.match((await send({ reviewed: false })).body.error, /请确认/);
  assert.match((await send({ path: '.env' })).body.error, /只接受/);
  assert.match((await send({})).body.error, /仅可/);
});
