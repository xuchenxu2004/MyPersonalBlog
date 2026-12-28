const repo = 'xuchenxu2004/MyPersonalBlog';
const rest = '/repos/' + repo;
const oid = /^[a-f0-9]{40}$/;
const changed = 'GitHub 上的 main 已更新。请先核对最新内容，再重新审核。';

export class StudioError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function github(token) {
  async function request(path, body) {
    const res = await fetch('https://api.github.com' + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'xu-studio',
        Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (res.status === 401) throw new StudioError('登录已过期，请重新登录。', 401);
    if (!res.ok) throw new StudioError('GitHub 暂时无法处理请求，请检查授权和仓库权限。', 502);
    return res.json();
  }
  async function snapshot() {
    const commit = await request(rest + '/commits/main');
    const head = commit.sha, tree = commit.commit?.tree?.sha;
    if (!oid.test(head) || !oid.test(tree)) throw new StudioError('无法读取 main 版本。', 502);
    const result = await request(rest + '/git/trees/' + tree + '?recursive=1');
    if (result.truncated || result.sha !== tree) throw new StudioError('仓库目录不完整，已停止操作。', 502);
    const files = new Map(result.tree.map(entry => [entry.path, entry]));
    // Use pinned blob IDs only, never a client-supplied expression, ref or URL.
    async function texts(paths) {
      const docs = new Map();
      for (let offset = 0; offset < paths.length; offset += 40) {
        const group = paths.slice(offset, offset + 40);
        const fields = group.map((path, index) => {
          const file = files.get(path);
          if (!oid.test(file?.sha) || file.mode !== '100644') throw new StudioError('请检查仓库文件类型。');
          return 'f' + index + ': object(oid:"' + file.sha + '"){... on Blob{text isTruncated}}';
        });
        const query = 'query {repository(owner:"xuchenxu2004", name:"MyPersonalBlog"){' + fields.join(' ') + '}}';
        const data = await request('/graphql', {query});
        if (data.errors || !data.data?.repository) throw new StudioError('读取 GitHub 文件失败。', 502);
        group.forEach((path, index) => {
          const file = data.data.repository['f' + index];
          if (!file?.isTruncated && typeof file?.text === 'string') docs.set(path, file.text);
        });
      }
      return docs;
    }
    return {head,files,texts};
  }
  async function publish(head, plan) {
    const query = 'mutation Publish($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}';
    const input = {
      branch: {repositoryNameWithOwner: repo, refName: 'refs/heads/main'},
      expectedHeadOid: head, message: {headline: 'content(' + plan.kind + '): 发布 ' + plan.slug},
      fileChanges: { additions: [{path:plan.path, contents:base64(new TextEncoder().encode(plan.markdown))},
        ...plan.assets.map(({path,contents}) => ({path,contents}))] },
    };
    const response = await request('/graphql', {query,variables:{input}});
    const sha = response.data?.createCommitOnBranch?.commit?.oid;
    if (!oid.test(sha)) {
      if (response.errors?.some(e => e.type === 'STALE_DATA' || /expected|head oid/i.test(e.message)))
        throw new StudioError(changed, 409);
      throw new StudioError('GitHub 未确认提交，请检查仓库权限、分支规则和最近提交。', 502);
    }
    return {sha,commitUrl:'https://github.com/' + repo + '/commit/' + sha, url:plan.url};
  }
  return {snapshot,publish};
}

function base64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
