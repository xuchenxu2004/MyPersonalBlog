# XUCHENXU2004 · 个人站点

个人主页、技术博客、知识库和信息库共用仓库、独立部署。Minecraft Wiki 单独维护。项目始于 2026 年 1 月 29 日。

| 站点 | 网址 | 源码 | 生产分支 |
| --- | --- | --- | --- |
| 个人主页 | [xuchenxu2004.com](https://xuchenxu2004.com) | `apps/home/` | `main` |
| 技术博客 | [blog.xuchenxu2004.com](https://blog.xuchenxu2004.com) | `apps/blog/` | `main` |
| 知识库 | [lib.xuchenxu2004.com](https://lib.xuchenxu2004.com) | `apps/knowledge/` | `main` |
| 信息库 | [info.xuchenxu2004.com](https://info.xuchenxu2004.com) | `apps/info/` | `main` |
| Minecraft | [mc.xuchenxu2004.com](https://mc.xuchenxu2004.com) | [独立仓库 Minecraft-Wiki](https://github.com/xuchenxu2004/Minecraft-Wiki) | `main` |

## 发布文章

主页页脚 → [发布台](https://xuchenxu2004.com/studio/) → GitHub 登录 → 选择站点 → 检查并预览 → 一键发布。首次使用需[配置站长登录](tools/publisher/README.md#首次启用站长登录)。在 Mac 上双击 [Xu-Studio.command](Xu-Studio.command) 可使用带私人收件箱的本机版。两种方式都支持直接提交和推送审核过的公开文章。

## 旧站内容去向

- 学习笔记已按主题迁到 `apps/knowledge/topics/`。从知识库「归档」进入 `/archive/`，可按旧站的五个栏目浏览。索引在 `apps/knowledge/archive/index.md`。
- 博客的「快捷导航」沿用 `/nav/`。在 `apps/blog/src/data/quick-links.ts` 维护分组和链接。
- 个人主页的 `apps/home/public/_redirects` 将旧文章和导航地址引到对应的新页面。修改笔记路径时请同步更新旧站索引和跳转，再运行 `pnpm check:legacy`。
- Minecraft 的文章、金色西瓜、附魔书和相关图片由独立 Wiki 维护。原 VitePress 站点已从本工作区移出。

## 分支管理

- `main` 是 GitHub 默认分支、四个 Astro 应用的生产分支和发布台的开发分支。
- `site-foundation` 保留整合前的版本，已通过 [PR #1](https://github.com/xuchenxu2004/MyPersonalBlog/pull/1) 合入 `main`。
- `minecraft-blog` 是旧 MC 站分支，独立于四个个人站。
- `archive/homepage-20261222`：旧主页历史归档，不承担生产部署。

日常开发和拉取请求以 `main` 为目标。GitHub Actions 验证四个应用和本地发布台，Cloudflare Pages 按修改路径独立部署各站。

## 本地开发

使用 Node.js 24.13.0 和 pnpm 10.11.0。在仓库根目录先为目标应用独立安装依赖，例如 `pnpm --dir apps/home install --frozen-lockfile`。Minecraft 请使用独立仓库的开发说明。

- 个人站点：`pnpm home:dev`、`pnpm blog:dev`、`pnpm knowledge:dev`、`pnpm info:dev`。
- 首次启动[本地发布台](tools/publisher/README.md)前执行 `pnpm install --frozen-lockfile` 和 `pnpm content:install`，然后运行 `pnpm content:studio`。
- `pnpm content:test` 验证发布台及旧站内容。站点测试先执行构建，再在对应应用目录运行 `pnpm test`。

生产部署与目录细节参见 [站点架构](SITE-ARCHITECTURE.md)。私人文件不得提交到公开仓库。
