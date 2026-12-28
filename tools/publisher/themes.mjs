import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addComparison, comparisonInfo, theme } from './comparison.mjs';

const blog = fileURLToPath(new URL('../../apps/blog/', import.meta.url));
const building = new Set();

function builtTheme(directory) {
  const required = ['index.html', 'archive/index.html', 'nav/index.html', 'pagefind/pagefind.js'];
  if (!required.every(file => existsSync(join(directory, file)))) return null;
  return readFileSync(join(directory, 'index.html'), 'utf8').includes('id="main-grid"') ? theme : null;
}

export function themeState(root = blog) {
  const dist = join(root, 'dist');
  const preview = builtTheme(dist);
  return { current: theme, themes: [theme], preview, comparison: preview ? comparisonInfo(dist) : null };
}

// The Mizuki build also runs style checks, Pagefind and font checks against
// ./dist. Run the complete script in a disposable project rather than passing
// --outDir to only the last command in the build pipeline.
export function blogBuildArgs(output, root = blog) {
  const project = dirname(output);
  for (const source of ['src', 'public', 'scripts', 'package.json', 'tsconfig.json',
    'astro.config.mjs', 'postcss.config.mjs', 'svelte.config.js', 'pagefind.yml']) {
    cpSync(join(root, source), join(project, source), { recursive: true });
  }
  symlinkSync(realpathSync(join(root, 'node_modules')), join(project, 'node_modules'), 'junction');
  return ['--dir', project, 'build'];
}

export async function buildBlog({ action, current, theme: selected }, run, root = blog) {
  if (!['preview', 'rebuild'].includes(action)) throw new Error('无效的主题操作。');
  if ((action === 'preview' && current !== theme) ||
      (current !== undefined && current !== theme) || (selected !== undefined && selected !== theme)) {
    throw new Error('当前博客仅支持 Mizuki，请刷新预览。');
  }
  const dist = resolve(root, 'dist');
  if (building.has(dist)) throw new Error('已有构建正在进行，请等待完成。');
  const cache = join(root, '.cache');
  mkdirSync(cache, { recursive: true });
  const stage = mkdtempSync(join(cache, 'studio-'));
  const candidate = join(stage, 'dist');
  const previous = join(stage, 'previous');
  building.add(dist);
  try {
    const result = await run(theme, candidate);
    if (!result.ok) return { ...result, state: themeState(root) };
    if (!builtTheme(candidate)) throw new Error('Mizuki 构建不完整，已保留原预览。');
    addComparison(candidate);
    if (existsSync(dist)) renameSync(dist, previous);
    try {
      renameSync(candidate, dist);
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, dist);
      throw error;
    }
    rmSync(previous, { recursive: true, force: true });
    return { ...result, state: themeState(root) };
  } finally {
    building.delete(dist);
    // If a filesystem rollback fails, leave the previous build recoverable.
    if (!existsSync(previous)) rmSync(stage, { recursive: true, force: true });
  }
}
