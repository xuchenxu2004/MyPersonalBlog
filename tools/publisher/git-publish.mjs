import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ROOT, commit } from './publisher.mjs';

const run = promisify(execFile);
const repository = 'xuchenxu2004/MyPersonalBlog';
const origins = ['https://github.com/', 'git@github.com:', 'ssh://git@github.com/']
  .flatMap(prefix => [prefix + repository, prefix + repository + '.git']);
const branch = 'refs/heads/main';
const sites = {
  blog: ['apps/blog/src/content/posts/', 'https://blog.xuchenxu2004.com/posts/'],
  knowledge: ['apps/knowledge/topics/', 'https://lib.xuchenxu2004.com/topics/'],
  info: ['apps/info/src/content/resources/', 'https://info.xuchenxu2004.com/resources/'],
};

// Never resolve files from the POST body. The plan is the server's in-memory,
// already reviewed Markdown and its freshly encoded, content-addressed images.
function targets({ kind, publication, restore, relative, markdown, assets, reusedPaths = [] }) {
  if (!Object.hasOwn(sites, kind) || publication !== 'published' || restore)
    throw Error('仅可发布状态为「可发布」的普通博客、知识库文章和精选信息。');
  const [prefix, baseUrl] = sites[kind];
  const parts = relative.slice(prefix.length, -3).split('/');
  const slug = parts.at(-1);
  if (!relative.startsWith(prefix) || !relative.endsWith('.md') ||
      (kind === 'knowledge' ? parts.length < 2 : parts.length !== 1) ||
      !parts.every(part => /^[a-z0-9][a-z0-9-]{0,79}$/.test(part)) ||
      ['index', 'template', 'readme'].includes(slug))
    throw Error('仅允许发布站点普通文章。');

  const files = new Map([[relative, Buffer.from(markdown)]]);
  const publicRoot = 'apps/' + kind + '/public';
  for (const asset of assets) {
    const name = createHash('sha256').update(asset.bytes).digest('hex').slice(0, 20);
    const path = '/media/' + parts.join('/') + '/' + name + '.webp';
    if (kind === 'info' || asset.relative !== publicRoot + path || !markdown.includes(path) ||
        asset.bytes.toString('ascii', 0, 4) !== 'RIFF' || asset.bytes.toString('ascii', 8, 12) !== 'WEBP')
      throw Error('只允许发布当前文章已审核的 WebP 图片。');
    files.set(asset.relative, asset.bytes);
  }

  // Reused public URLs are not part of the image review. Never silently add
  // such files or depend on a topic index which only exists on this machine.
  const dependencies = reusedPaths.map(path => publicRoot + path).filter(path => !files.has(path));
  for (let i = 1; i < parts.length; i++) dependencies.push(prefix + parts.slice(0, i).join('/') + '/index.md');
  return { files, dependencies, url: baseUrl + parts.join('/') + '/', message: 'content(' + kind + '): 发布 ' + slug };
}

function gitClient(root) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_NO_REPLACE_OBJECTS: '1' };
  for (const key of ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_NAMESPACE']) delete env[key];
  return async (args, failure = '无法检查 Git 仓库，请检查本机 Git 与工作区状态。') => {
    try {
      const { stdout } = await run('git', ['--literal-pathspecs', ...args], {
        cwd: root, env, timeout: 30_000, maxBuffer: 2 * 1024 * 1024,
      });
      return stdout.trimEnd();
    } catch {
      // stderr may include credentials, local paths and arbitrary remote text.
      throw Error(failure);
    }
  };
}

async function checkRepo(git, root, allowedOrigins) {
  const wrongOrigin = 'origin 的拉取与推送地址须唯一，且指向 GitHub 的 ' + repository + '。';
  const wrongBranch = '请先切回本地 main 分支，再重新审核。';
  const [top, dir, ref, fetch, push, head] = await Promise.all([
    git(['rev-parse', '--show-toplevel']), git(['rev-parse', '--absolute-git-dir']),
    git(['symbolic-ref', 'HEAD'], wrongBranch),
    git(['remote', 'get-url', '--all', 'origin'], wrongOrigin),
    git(['remote', 'get-url', '--push', '--all', 'origin'], wrongOrigin),
    git(['rev-parse', '--verify', 'HEAD']),
  ]);
  if (realpathSync(root) !== realpathSync(top)) throw Error('发布台必须位于目标仓库根目录。');
  if (ref !== branch) throw Error(wrongBranch);
  if (!allowedOrigins.includes(fetch) || !allowedOrigins.includes(push)) throw Error(wrongOrigin);
  if (['MERGE_HEAD', 'REVERT_HEAD', 'CHERRY_PICK_HEAD', 'rebase-merge', 'rebase-apply', 'sequencer', 'index.lock']
    .some(name => existsSync(join(dir, name)))) throw Error('Git 有未完成的操作，请处理后重试。');
  return head;
}

async function remoteHead(git) {
  const failure = '无法确认 GitHub main 版本，请检查网络及本机 GitHub 登录状态后重试。';
  const line = await git(['ls-remote', '--exit-code', '--refs', 'origin', branch], failure);
  if (!/^[a-f0-9]{40}\trefs\/heads\/main$/.test(line)) throw Error(failure);
  return line.split('\t')[0];
}

// Use the reviewed bytes, independent of the live worktree and index, for the
// final audit. GitHub repositories use SHA-1 object identifiers.
async function matches(git, revision, files) {
  const tree = await git(['ls-tree', '-z', revision, '--', ...files.keys()]);
  const entries = new Set(tree.split('\0'));
  for (const [path, bytes] of files) {
    const oid = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    if (!entries.has('100644 blob ' + oid + '\t' + path)) return false;
  }
  return true;
}

async function checkWorkspace(git, base, paths, dependencies) {
  if (await git(['diff', '--cached', '--ita-invisible-in-index', '--name-only', base, '--', ...paths]))
    throw Error('文章或配图已有暂存改动。请先检查相应文件的暂存状态，再重新审核。');
  if (dependencies.length) {
    const tree = await git(['ls-tree', '-z', base, '--', ...dependencies]);
    const tracked = new Set(tree.split('\0').filter(line => line.startsWith('100644 blob ')).map(line => line.split('\t')[1]));
    if (dependencies.some(path => !tracked.has(path)) || await git(['diff', '--name-only', base, '--', ...dependencies]))
      throw Error('引用图片或知识分类在本机与 GitHub 不一致。请重新选择原图并用相对文件名引用，或先单独同步这些文件。');
  }
}

async function audit(git, base, sha, files) {
  const changes = await git(['diff-tree', '-r', '--no-commit-id', '--no-renames', '--name-only', '-z', base, sha]);
  if (await git(['show', '-s', '--format=%P', sha]) !== base ||
      !changes || changes.split('\0').some(path => path && !files.has(path)) ||
      !await matches(git, sha, files)) {
    throw Error('本地提交和审核内容不一致，已停止推送。请检查 Git 历史与工作区。');
  }
}

function checkSavedFiles(root, files) {
  for (const [path, bytes] of files) {
    try { if (readFileSync(join(root, path)).equals(bytes)) continue; } catch {}
    throw Error('文章或配图已变化，已停止推送。请检查本地文件和 Git 历史。');
  }
}

// Only the server can provide a workspace. Tests supply their own throwaway
// repository, local bare remote and file writer, never production credentials.
export async function publish(item, allowReplace, { root = ROOT, save = commit, allowedOrigins = origins } = {}) {
  const { plan } = item;
  const { files, dependencies, url, message } = targets(plan);
  const paths = [...files.keys()];
  const git = gitClient(root);
  const check = () => checkRepo(git, root, allowedOrigins);
  const changed = 'main 版本已变化或存在未同步的提交。请先检查并同步分支，重新生成审核预览。';
  if (plan.previousDigest !== null && !allowReplace) throw Error('需要单独确认覆盖现有文档。');

  const head = await check();
  const remote = await remoteHead(git);
  const result = (sha, unchanged = false) => ({
    ...item.saved, sha, unchanged, url, commitUrl: 'https://github.com/' + repository + '/commit/' + sha,
  });

  if (item.pending) {
    // A lost network response must never create a second commit or send newer
    // work. Only retry the exact, previously audited single-parent commit.
    if (remote === item.pending.sha) return result(remote);
    if (head !== item.pending.sha || remote !== item.pending.base) throw Error(changed);
  } else {
    if (head !== remote || await check() !== head) throw Error(changed);
    await checkWorkspace(git, head, paths, dependencies);
    item.saved = save(plan, allowReplace);
    if (await matches(git, head, files)) return result(head, true);
    checkSavedFiles(root, files);
    // --only preserves unrelated staged changes. New files first need an
    // intent-to-add record, which does not stage their contents.
    const manual = '本地 Git 提交未完成，请检查 Git 作者配置、钩子及文件状态后重新审核。';
    await git(['add', '--intent-to-add', '--', ...paths], manual);
    await git(['commit', '--only', '-m', message, '--', ...paths], manual);
    const sha = await check();
    await audit(git, head, sha, files);
    item.pending = { sha, base: head };
  }

  const { sha } = item.pending;
  checkSavedFiles(root, files);
  if (await check() !== sha) throw Error(changed);
  // Explicit SHA, branch and tag policy also isolate a concurrent local commit
  // and push.followTags settings. No forced updates or automatic reconciliation.
  try {
    await git(['push', '--no-follow-tags', '--recurse-submodules=no', 'origin', sha + ':' + branch],
      '已生成本地提交，尚未确认推送。请检查网络、GitHub 权限和分支状态后重试。');
  } catch (error) {
    const actual = await remoteHead(git);
    if (actual !== sha) throw actual === item.pending.base ? error : Error(changed);
  }
  return result(sha);
}
