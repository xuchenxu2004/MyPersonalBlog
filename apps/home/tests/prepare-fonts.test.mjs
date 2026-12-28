import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fontSource, localFontsReady } from '../scripts/prepare-fonts.mjs';

test('selects official normal WOFF2 by exact weight', () => {
  const css = `@font-face {font-family: 'Satoshi'; font-weight: 400; font-style: italic; src: url('https://cdn.fontshare.com/italic.woff2');}
  @font-face {font-family: 'Satoshi'; font-weight: 400; font-style: normal; src: url('https://cdn.fontshare.com/regular.woff2') format('woff2');}
  @font-face {font-family: 'Satoshi'; font-weight: 500; font-style: normal; src: url("https://cdn.fontshare.com/medium.woff2") format('woff2');}`;
  assert.equal(fontSource(css,400),'https://cdn.fontshare.com/regular.woff2');
  assert.equal(fontSource(css,500),'https://cdn.fontshare.com/medium.woff2');
  assert.throws(() => fontSource(css,700));
});

test('两份字体完整时启用本地预加载，缺失或损坏时使用官方样式表', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'home-fonts-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const base = pathToFileURL(dir + '/');
  const sample = Buffer.concat([Buffer.from('wOF2'), Buffer.alloc(1024)]);
  await writeFile(new URL('satoshi-regular.woff2', base), sample);
  assert.equal(await localFontsReady(base), false);
  const medium = new URL('satoshi-medium.woff2', base);
  await writeFile(medium, Buffer.alloc(sample.length));
  assert.equal(await localFontsReady(base), false);
  await writeFile(medium, sample);
  assert.equal(await localFontsReady(base), true);
});
