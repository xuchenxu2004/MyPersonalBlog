// Runs in the blog CI job, which has the complete Astro + Mizuki toolchain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { blogBuildArgs, buildBlog } from './themes.mjs';

test('Mizuki 完整构建生成只读预览、公开文章和搜索索引，隔离草稿与归档', async t => {
  const root = mkdtempSync(join(tmpdir(), 'xu-mizuki-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = await buildBlog({ action: 'preview', current: 'mizuki' }, (_, output) => {
    const args = blogBuildArgs(output);
    // Add fixtures only inside the disposable build project.
    for (const status of ['published', 'draft', 'archived']) {
      const note = ['---', 'title: 测试文章 ' + status, 'date: 2026-01-01',
        'draft: false', 'publication: ' + status, '---', '', '## 正文', '示例内容'].join('\n');
      writeFileSync(join(dirname(output), 'src/content/posts/studio-' + status + '.md'), note, { flag: 'wx' });
    }
    const build = spawnSync('pnpm', args, {
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, encoding: 'utf8', timeout: 120000,
    });
    assert.equal(build.status, 0, (build.error || '') + build.stderr + build.stdout);
    assert.equal(existsSync(join(output, '_themes')), false);
    return { ok: true };
  }, root);
  const read = path => readFileSync(join(root, 'dist', path), 'utf8');
  assert.equal(result.state.preview, 'mizuki');
  const { pages } = result.state.comparison;
  assert.ok(pages.some(p => p.path === '/posts/studio-published/' && p.title === '测试文章 published'));
  assert.match(read('posts/studio-published/index.html'), /示例内容/);
  assert.match(read('nav/index.html'), /快捷导航/);
  assert.match(read('index.html'), /href="\/nav\/"/);
  assert.ok(read('pagefind/pagefind.js').length > 0);
  assert.doesNotMatch(read('_themes/index.html'), /publisher-token|__PUBLISHER_TOKEN__/i);
  for (const name of ['studio-draft', 'studio-archived']) {
    assert.ok(!existsSync(join(root, 'dist/posts', name)));
    for (const page of ['_themes/manifest.json', 'rss.xml', 'sitemap-0.xml']) assert.ok(!read(page).includes(name));
  }
});
