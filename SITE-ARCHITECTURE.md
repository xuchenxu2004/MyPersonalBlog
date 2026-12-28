# XUCHENXU2004 · 个人站点架构

[MyPersonalBlog](https://github.com/xuchenxu2004/MyPersonalBlog) 的默认分支和四个个人站的生产分支都是 `main`。四站各自生成静态文件，独立部署到 Cloudflare Pages。发布台有站长网页版与 Mac 本机版。第五个导航入口 [Minecraft Wiki](https://mc.xuchenxu2004.com) 由[独立仓库](https://github.com/xuchenxu2004/Minecraft-Wiki)维护，本仓库的推送不会更新 Wiki。

## 应用和内容来源

| 应用 | 技术 | 开发 / 预览端口 | 数据来源 |
| --- | --- | --- | --- |
| [主页](apps/home/README.md) | Astro + Vue，默认 Pure | 5173 / 4173 | 个人资料、博客公开文章 |
| [博客](apps/blog/README.md) | Astro，Mizuki 主题 | 5175 / 4175 | `apps/blog/src/content/posts/` |
| [知识库](apps/knowledge/README.md) | Astro + Starlight | 5174 / 4174 | `apps/knowledge/topics/` 与旧站索引 |
| [信息库](apps/info/README.md) | Astro | 5176 / 4176 | `apps/info/src/content/resources/` |

主页在构建时直接读取博客的公开文章，生成最近文章、Pagefind 搜索和 RSS。修改博客正文后要同时验证主页。知识库从主题目录生成导航与公开文档集合，修改源 Markdown 即可。信息库保留个人摘要和来源链接。

## 在线写作和发布

主页页脚的 [发布台](https://xuchenxu2004.com/studio/) 由 Astro 输出，`apps/home/functions/studio/api/[action].js` 仅处理 `/studio/api/*`。其余页面继续静态托管。站长登录使用 GitHub App，配置见 [在线发布台](tools/publisher/README.md#在线发布台)。服务端验证 GitHub 用户、仓库 ID、写入权限及请求来源。只允许向三个站点约定的普通文章和配图路径写入。

在浏览器选取一篇笔记，审核时发送所选公开内容和处理后的图片。服务端返回有效期 15 分钟的审核凭证。点击发布后，服务端复核内容和版本，通过 GitHub 的 `createCommitOnBranch` 向 `main` 追加一笔提交。若审核过程中出现新提交，则拒绝覆盖。Cloudflare Pages 自动执行命中路径的构建，发布台回执只确认 GitHub 提交。线上写入不会自动更新 Mac 上的仓库。

## 本机写作和审核

1. Mac 可直接双击 [Xu-Studio.command](Xu-Studio.command)。也可在根目录执行 `pnpm install --frozen-lockfile` 和 `pnpm content:install`，再用 `pnpm content:studio` 打开 [本地发布台](http://127.0.0.1:4180/)。
2. 手动导入 Obsidian Markdown，默认保存到私人收件箱。选择公开去向、分类与发布状态后，检查正文、附件和写入路径。
3. 选择「一键发布」提交并推送本次公开文件，或先仅保存到本机并验证构建。文章状态由 `publication` 管理，兼容博客的 `draft` 和信息库的 `published` 字段。
4. `private-inbox/` 与 `content-staging/` 在 Git 忽略范围内，另行备份。公开仓库中的草稿源码仍可能被读取，请勿在站点目录存放私人资料。

详见[发布台](tools/publisher/README.md)、[Obsidian 工作流](OBSIDIAN-WORKFLOW.md)、[分类](CONTENT-TAXONOMY.md)、[元数据](CONTENT-METADATA.md)、[图片与附件](MEDIA-WORKFLOW.md)及[文章版本管理](ARTICLE-LIFECYCLE.md)。

## 开发和验证

使用 Node.js 24.13.0 和 pnpm 10.11.0。每个应用有独立的依赖和锁文件。以信息库为例，在仓库根目录运行以下命令。其余应用可替换为 `home`、`blog` 或 `knowledge`。

```sh
pnpm --dir apps/info install --frozen-lockfile
pnpm --dir apps/info check
pnpm --dir apps/info build
pnpm --dir apps/info test
```

博客另运行 `pnpm --dir apps/blog test:themes`。根目录的 `pnpm content:test` 同时检查旧站迁移、发布台及预览流程。开发时运行 `pnpm home:dev`、`pnpm blog:dev`、`pnpm knowledge:dev` 或 `pnpm info:dev`。

生产构建默认使用下表正式域名。开发模式的跨站入口默认使用本机开发端口，Wiki 默认使用正式域名，可用 `PUBLIC_MC_URL` 覆盖。静态预览的链接在构建时写入。在单独的终端中设置以下变量，即可让四份预览互相跳转。

```sh
export PUBLIC_HOME_URL=http://127.0.0.1:4173
export PUBLIC_KNOWLEDGE_URL=http://127.0.0.1:4174
export PUBLIC_BLOG_URL=http://127.0.0.1:4175
export PUBLIC_INFO_URL=http://127.0.0.1:4176
pnpm home:build
pnpm knowledge:build
pnpm blog:build
pnpm info:build
```

分别启动对应的 `:preview` 命令。知识库直接在应用内构建和预览会使用 `dist/`。根命令和发布台使用 `apps/knowledge/.vitepress/dist/`，兼容现有 Pages 输出配置。两种方式都使用 Astro。

### 旧主页原型

`apps/home-vite-prototype/` 保留历史 Vite 原型，独立安装和构建，不参与四站部署。需要查看时运行 `pnpm --dir apps/home-vite-prototype install --frozen-lockfile`，再运行 `pnpm home:legacy:dev`。它与正式主页共用 5173 端口。正式主页自带的摄影风格可通过 `PUBLIC_HOME_THEME=legacy` 切换，无需安装原型。

## 生产部署

| 站点 | 项目名 | 正式域名 | Pages 地址 | 构建根目录 | 构建命令 | 输出目录（相对根目录） |
| --- | --- | --- | --- | --- | --- | --- |
| 主页 | xu-home | xuchenxu2004.com | xu-home.pages.dev | apps/home | pnpm build | dist |
| 博客 | xu-blog | blog.xuchenxu2004.com | xu-blog-38d.pages.dev | apps/blog | pnpm build | dist |
| 知识库 | xu-knowledge | lib.xuchenxu2004.com | xu-knowledge.pages.dev | 仓库根目录 | pnpm knowledge:build | apps/knowledge/.vitepress/dist |
| 信息库 | xu-info | info.xuchenxu2004.com | xu-info.pages.dev | apps/info | pnpm build | dist |

根域与 `www` 都指向主页。GitHub Actions 在推送到 `main` 和目标为 `main` 的拉取请求中运行[自动检查](.github/workflows/ci.yml)。Pages 独立监听下表中的路径，推送后需要分别核对检查结果、Pages 生产提交和实际域名。

| 项目 | 包含路径 | 预览分支 |
| --- | --- | --- |
| xu-home | `apps/home/*`、`apps/blog/src/content/*` | 所有非生产分支，排除 `minecraft-blog`、`site-foundation`、`archive/*`、`mc/*` |
| xu-blog | `apps/blog/*` | 同上 |
| xu-knowledge | `apps/knowledge/*`、`package.json`、`pnpm-lock.yaml` | 同上 |
| xu-info | `apps/info/*` | 同上 |

如某站异常，在对应 Pages 项目中恢复上一份成功部署，再在 `main` 上修复或撤销问题提交。涉及博客正文时同时核对主页的搜索和 RSS。常规发布无需修改 DNS。

## 旧站兼容与历史分支

2026 年 12 月 28 日，四站经 [PR #1](https://github.com/xuchenxu2004/MyPersonalBlog/pull/1) 整合到 `main`。`site-foundation`、`minecraft-blog` 和 `archive/*` 用于历史查阅。旧克隆若仍显示 `origin/HEAD -> origin/site-foundation`，可用 `git remote set-head origin main` 刷新本机别名。[历史配置快照](https://github.com/xuchenxu2004/MyPersonalBlog/blob/ac205037a2a971c60db6f6626655306e3ac20436/SITE-ARCHITECTURE.md)保留了迁移前的 DNS、旧分支和原型记录。

- 13 篇旧站正文已迁至知识库。[/archive/](https://lib.xuchenxu2004.com/archive/) 按原有 5 个栏目浏览，[/archives/](https://lib.xuchenxu2004.com/archives/) 按时间浏览。
- [博客快捷导航](https://blog.xuchenxu2004.com/nav/) 由 [quick-links.ts](apps/blog/src/data/quick-links.ts) 维护。主页的 [_redirects](apps/home/public/_redirects) 承接旧路径。
- 改动路径时同步维护[旧站索引](apps/knowledge/archive/index.md)和跳转，通过 `pnpm check:legacy` 核对 48 条跳转、栏目锚点、笔记、插图及导航链接。
- 本机迁移备份中的空标题草稿保存在 `private-inbox/legacy-20261228/drafts/`，补全后可用发布台手动导入。
