import test from 'node:test';
import assert from 'node:assert/strict';
import { portalLinks } from '../src/lib/navigation.mjs';

test('知识库在未配置环境变量时保留四个正式站点入口', () => {
  const portals = portalLinks({});
  assert.deepEqual(portals.map(item => item.link), [
    'https://xuchenxu2004.com',
    'https://blog.xuchenxu2004.com',
    'https://info.xuchenxu2004.com',
    'https://mc.xuchenxu2004.com',
  ]);
  assert.equal(portals.at(-1).label, 'Minecraft Wiki');
});

test('开发环境只默认连接同仓库的本地服务，预览地址可逐站覆盖', () => {
  assert.deepEqual(portalLinks({}, true).map(item => item.link), [
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5175',
    'http://127.0.0.1:5176',
    'https://mc.xuchenxu2004.com',
  ]);
  const preview = {
    PUBLIC_HOME_URL: 'http://127.0.0.1:4173',
    PUBLIC_BLOG_URL: 'http://127.0.0.1:4175',
    PUBLIC_INFO_URL: 'http://127.0.0.1:4176',
    PUBLIC_MC_URL: 'http://127.0.0.1:4188',
  };
  for (const dev of [false, true]) {
    assert.deepEqual(portalLinks(preview, dev).map(item => item.link), Object.values(preview));
  }
});
