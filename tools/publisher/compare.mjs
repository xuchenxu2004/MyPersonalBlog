import { spawnSync } from 'node:child_process';
import { blogBuildArgs, buildBlog } from './themes.mjs';

const result = await buildBlog({ action: 'rebuild' }, (_theme, directory) => {
  const build = spawnSync('pnpm', blogBuildArgs(directory), {
    stdio: 'inherit', env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  if (build.error) throw build.error;
  return { ok: build.status === 0 };
});
if (!result.ok) process.exitCode = 1;
else console.log('Mizuki 本机预览 http://127.0.0.1:4175/_themes/  ·  如未启动预览，请运行 pnpm blog:preview');
