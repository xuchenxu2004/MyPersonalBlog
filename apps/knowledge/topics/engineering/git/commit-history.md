---
title: 从 VS Code 到 main｜个人站的 100 次提交
description: 用 Git 专题的 4 个文件还原一次提交，跟踪 3 次合并和四站部署的变化，附 100 条提交索引。
order: 50
tags: [Git, VS Code, GitHub, 个人站点]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# 从 VS Code 到 main｜个人站的 100 次提交

12 月 28 日中午，Git 专题的三篇文章已经推送成功。它们到 15:37 才进入 `main`。中间发生了什么？

**中午推送的目标是 `site-foundation`。** 文章随 [PR #1](https://github.com/xuchenxu2004/MyPersonalBlog/pull/1) 进入 `main`，后来又有一条提交专门把文中的示例分支改成 `main`。沿着同一篇文章看，写入文件、创建提交、推到分支、合并和上线各有自己的证据。

要照着操作，直接看[用 VS Code 发布知识库](/topics/engineering/git/vscode-publishing/)。下文时间均为北京时间，统计截至 2026 年 12 月 28 日的 [`794425a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/794425a9903740b24d0fc0571dee5ddff078f293)，后续发布不改变这份快照。

## 一次提交的 27 秒

打开 [`ae7f900` 的文件差异](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ae7f900)。这次新增 273 行，共 4 个文件。`index.md` 负责专题入口，`setup.md` 讲安装，`workflows.md` 讲协作与恢复，`commands.md` 提供速查。四个文件一起提交，读者进入分类时就能看到完整的一组文章。

| 12 月 28 日 | VS Code Insiders 的 Git 输出 | 此时能确认什么 |
| --- | --- | --- |
| 12:03:45 | `add -A --` 后面列出这 4 个文件 | Git 把指定文件当时的内容放进暂存区 |
| 12:04:02 | `commit --quiet --allow-empty-message --file -` | 本地生成 `ae7f900`，提交说明为「docs: 新增 Git 与版本控制专题及三篇实践笔记」 |
| 12:04:12 | `push origin site-foundation:site-foundation` | 远端跟踪记录出现 `update by push`，目标分支收到了这条提交 |

从第一条记录到最后一条约 27 秒，只覆盖暂存到推送。写作、审核、部署时间要另算。表中省略了与阅读无关的 Git 参数。

- `-A` 后面跟了明确的文件清单，作用范围受清单限制。单独运行 `git add -A` 会扩大范围。
- `--file -` 表示 Git 通过标准输入读取提交说明。即使日志里没有 `-m`，仍可从 `git show -s --format=%B ae7f900` 读出正文。
- `site-foundation:site-foundation` 左边是本地来源，右边是远端目标。推送成功只说明这条分支更新了。

### 同一天的其他操作

| 时间 | 发生的事 | 对照结果 |
| --- | --- | --- |
| 12:32:27–12:33:05 | 暂存四站图标和引用，提交后执行 `pull --tags origin site-foundation`，再推送 | [`3979286`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/3979286) 改了 10 个文件，成为 PR 的分支末端 |
| 15:37:08 | GitHub 合并 PR #1 | [`d9bc3d6`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/d9bc3d6) 连接旧 `main` 和 `site-foundation` |
| 15:42:59 | 更新原来的 Git 工作流教程 | [`0213826`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/0213826) 仅改 `workflows.md`，6 行删除、6 行新增，替换分支示例 |
| 16:08:00–16:08:36 | 本机先用 `stash -u` 保存工作，再切换到 `main`，执行拉取 | 本地 `main` 从 `81b998f` 快进到 `ac20503`，包含合并后的修复 |
| 16:51:15–16:51:54 | 暂存、提交、推送到 `main:main` | `a52c4d0` 涉及 39 个文件，涵盖四站导航、发布台修订、原型依赖和迁移测试 |
| 16:56:04–16:57:05 | 先暂存 4 个文件，移出 Git 专题的 `index.md`，再提交并推送 | [`794425a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/794425a9903740b24d0fc0571dee5ddff078f293) 只包含博客与知识库的 3 个手机导航相关文件 |

四次本机提交都能用 VS Code 的 Git 输出、提交时间和本机引用日志相互核对。第二次在推送前多了一步拉取。日志能说明执行过哪些命令，无法确定当时按了哪个按钮，也不足以证明其余提交都来自同一个编辑器。

### 为什么最后一次少了一个文件

16:56:25，Git 输出里多了一行 `git --literal-pathspecs reset -q HEAD -- apps/knowledge/topics/engineering/git/index.md`。这个带路径的命令把专题入口从暂存区移出，保留工作区的编辑。16:56:48 的提交因此只改了导航和样式。等两篇新文章写完，再把入口和正文一起发布，就不会让读者点进空页面。

在 VS Code 里，对应的操作是点「暂存的更改」下文件右侧的减号。复查 `git show --name-only --format= 794425a`，输出里应该只剩 `Navbar.astro`、`mobile-navbar.css` 和 `knowledge.css`。

## 为什么有 100 条记录，沿主线却只有 81 条

先看最近的一次合并。图中从上往下读，蓝线是 `main`，绿线是整合分支。中午提交的 `ae7f900` 在绿线上，沿着它往下就能找到进入主线的位置。

![整合分支从 81b998f 分出，15 次提交后通过 PR #1 在 d9bc3d6 合入主线。主线再经 11 次提交到达 794425a。](/media/engineering/git/commit-history/merge.svg)

`git log` 会沿着合并提交的所有父节点往回查。加上 `--first-parent` 后，每次遇到合并只跟随第一个父节点，适合看主线何时接收一批改动。

| 合并 | 第一个父节点 | 第二个父节点 | 只在合入侧的提交数 |
| --- | --- | --- | ---: |
| 1 月 30 日 `2d79ce7` | `56b5278`，本地 VitePress 站点 | `dad7a35`，远端初始化记录 | 2 |
| 12 月 20 日 `abdaf8e` | `1947a8f`，改版后的首页 | `68a24ca`，另一条旧仓库历史 | 2 |
| 12 月 28 日 `d9bc3d6` | `81b998f`，旧主线 | `3979286`，四站整合分支 | 15 |

**81 条第一父链记录已经包含 3 次合并。** 再加上 2、2、15 条分支独有记录，合计 100 条，其中 97 条普通提交、3 条合并。换一种算法也能核对，旧 `main` 有 73 条，加上整合分支 15 条、PR 合并 1 条、合并后 11 条，共 100 条。这里不计未合入的历史分支、本机暂存备份或独立 Wiki 仓库。

```sh
git rev-list --count 794425a
git rev-list --first-parent --count 794425a
git log --merges --format='%h %p %s' 794425a
git rev-list --count 'd9bc3d6^1..d9bc3d6^2'
```

### 合并会不会把文件改两遍

比较合并结果与两个父节点，能直接看到最终留下了哪份内容。下面两条命令在这份历史上都没有输出。

```sh
git diff --stat 1947a8f abdaf8e
git diff --stat 3979286 d9bc3d6
```

第一次比较说明 12 月 20 日合入旧历史时保留了原主线的文件。第二次说明 PR #1 合并后的文件树与整合分支末端一致。若改用 `git diff --shortstat 81b998f d9bc3d6`，对比的是旧主线，能看到 765 个文件发生变化。看合并差异前要先选对参照点。

## 发布方式如何演变

### 1 月至 2 月，先让一个站点跑起来

[`91ed373`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/91ed373) 加入 GitHub Pages 工作流，推送 `main` 后由 Actions 构建 VitePress，并上传 `docs/.vitepress/dist`。接下来几次提交分别处理包管理器、锁文件、自定义域名和资源根路径。2 月又接入 Teek 主题、扩展导航，开始集中写技术笔记。早期构思见[写在开始](/topics/engineering/web-development/site-origins/)。

当时有多条提交都叫「文章更新」。例如 `c647970` 调整前端文档，`55ec39e` 还涉及机器学习和开题报告。只看标题很难判断该恢复哪一条。现在给提交起名时，最好直接写明主题和改动结果。

### 12 月 20 日至 26 日，拆开内容和部署

先合回旧历史，清理进入 Git 的 VitePress 缓存。随后 `46953c4` 建立应用目录和本地内容管理流程，[`a378fb4`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a378fb4) 把知识库迁到 Astro 与 Starlight。今天的构建产物路径仍能看到 `.vitepress`，这是为了沿用 Pages 配置。

[`2d4012f`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/2d4012f) 删除旧部署工作流，加入 CI。到 `698ba67`，主页使用 Pure，博客使用 Mizuki，知识库使用 Nova，信息库独立维护。四个站点共享提交历史，Cloudflare Pages 可以按目录分别构建。

### 12 月 28 日，四站回到 main

专题分类、分类指南、Git 笔记和站点图标先落在整合分支。PR 合并后，`432a961` 调整自动检查的目标分支，接下来 6 条提交更新四站说明和仓库文档。`e2da0da` 迁回旧笔记并保留旧链接，`ac20503` 修复预览与主题测试，`a52c4d0` 统一导航、补充测试。最后，`794425a` 单独修复手机端导航。

[第 22 次自动检查](https://github.com/xuchenxu2004/MyPersonalBlog/actions/runs/52260430714) 对 `a52c4d0` 的结果为成功。要知道读者当时看到哪个版本，还需要对照 Pages 的生产部署记录。日常验收方法见[发布指南](/topics/engineering/git/vscode-publishing/)。

## 怎么自己查一条记录

1. 在 VS Code 按 `⇧⌘P`，运行 [Git: Show Git Output](https://code.visualstudio.com/docs/sourcecontrol/troubleshooting)。按仓库名和时间找 `add`、`commit`、`push`，多仓库窗口尤其要核对目标地址。
2. 在仓库根目录执行下面的命令，先看文件和提交，再对照本机分支与远端跟踪分支的变化。

```sh
git log --follow --oneline 794425a -- apps/knowledge/topics/engineering/git/workflows.md
git show --stat ae7f900
git show 0213826 -- apps/knowledge/topics/engineering/git/workflows.md
git reflog show --date=iso HEAD
git reflog show --date=iso origin/main
```

第一条在这份快照中会列出 `0213826` 和 `ae7f900`。最后两条只反映当前这台电脑保留下来的引用变化。重新克隆能拿到项目提交，原机的编辑器日志和 reflog 不会一起克隆。

## 全部 100 条提交索引

按 `git log --reverse --date-order` 排列。每组可展开，日期为 2026 年的月和日。摘要结合提交标题与变更文件整理，重复标题按实际改动区分。可到 [GitHub 历史](https://github.com/xuchenxu2004/MyPersonalBlog/commits/794425a9903740b24d0fc0571dee5ddff078f293/) 浏览，或将编号代入 `git show --stat`。

:::details[01–16　1 月 30 日 · 初始化、部署和域名]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 01-30 | [`81798f3`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/81798f3cba37cafd5b594a06f42f1cc9bea30e4a) | 初始化仓库，加入许可、说明和忽略规则 |
| 01-30 | [`dad7a35`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/dad7a35bf73a198b9b2145b3ccb996684fe42a89) | 修改 README |
| 01-30 | [`56b5278`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/56b5278dec21828c066bcf7105adf1b37199740e) | 提交首套 VitePress 页面、示例和依赖 |
| 01-30 | [`2d79ce7`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/2d79ce7ea2ce12cc9a26ac5941259d22d61209db) | 合入远端初始化记录，保留本地站点 |
| 01-30 | [`91ed373`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/91ed3737295d04f2e2c2f476d6dbb8934f5be2bb) | 为 main 增加 GitHub Pages 部署流程 |
| 01-30 | [`fe87a17`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/fe87a174ad78445e7890a1c0dbf4301115952bfe) | 加入 npm 锁文件 |
| 01-30 | [`7f1b1b7`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/7f1b1b7240d0e14d7ab22c13a68000da75449faf) | Actions 改用 pnpm |
| 01-30 | [`3cbef66`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/3cbef66af71177680810561de7cc7b70e22dbf10) | 更新 pnpm 锁文件 |
| 01-30 | [`d9a78fb`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/d9a78fbe977fec9d133f8d7672f60e743f4a626e) | 调整当时的依赖安装参数 |
| 01-30 | [`951739e`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/951739e38412881f60acb4a6ec795e39550dc186) | 把站点描述和导航改为中文 |
| 01-30 | [`ee13943`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ee13943b0f805ce39ed8906393e5fb0d4315bc85) | 接入自定义域名 |
| 01-30 | [`68a59b1`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/68a59b1a062cb4ab6ae180105730b4fc5f3a3fa2) | 将 CNAME 指向 www 子域 |
| 01-30 | [`b0129e0`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b0129e0529f4661a6c75bff7d1800aaaf97a383b) | 将 CNAME 切到根域 |
| 01-30 | [`de91bd0`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/de91bd036574a66ca1628859d43af95d37383423) | 将 CNAME 切回 www 子域 |
| 01-30 | [`8f7f81a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/8f7f81adea2e6b6a64cfb58e89e7e78b6540565a) | 把自定义域名的资源根路径设为 / |
| 01-30 | [`78ca87a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/78ca87a0c3b6faf5fadaa691c0d2bf61d1e29db7) | 修改博客首页 |

:::

:::details[17–32　1 月 30 日 · 页面、主题和内容目录]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 01-30 | [`bab29c7`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/bab29c796304dd1928684372422958db43ed8428) | 调整版权日期 |
| 01-30 | [`279b540`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/279b540cb667d83825cce93434bb8fc5e07a15e7) | 试验鼠标粒子、跟随组件与主题 |
| 01-30 | [`ccfa833`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ccfa83380905f317102bd2c928a92c6dcfebf261) | 调整页面版式 |
| 01-30 | [`b25d521`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b25d5217bcbe2c2a209d72063be320ba604490d1) | 更新网页图标 |
| 01-30 | [`a436eac`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a436eacd7bccf0c455ff0da60a52f7a63abe3162) | 更新插件 |
| 01-30 | [`a4fe3cc`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a4fe3ccd05ab0c2615761c7f5b682dc023269012) | 移除部分布局和动效组件 |
| 01-30 | [`21753a5`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/21753a531a4377442c303d03df510c6ff31e6db6) | 调整首页导航栏 |
| 01-30 | [`39a66b4`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/39a66b4b2a4afda388ae0d8c5c22bf9948ada64b) | 调整首页样式 |
| 01-30 | [`88a53cb`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/88a53cbd8927981f89949a498ed6fe2dda425049) | 整理指南和前端文章目录 |
| 01-30 | [`12f4890`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/12f48905bfb712df5a011ed0befe0e3dff84f2f7) | 调整首页并搭建文章存储结构 |
| 01-30 | [`dc87ef5`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/dc87ef5d16d45762f8cfb9f812e9185c9edfb5e7) | 调整主题字号 |
| 01-30 | [`cb17968`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/cb179687854e816775a2d1f7a65694b77dfd5665) | 安装组件并修正样式问题 |
| 01-30 | [`bb5a11a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/bb5a11a677c67c88e6358e8762ae037129627b89) | 补充永久链接相关类型声明 |
| 01-30 | [`c7eb9e2`](https://github.com/xuchenxu2004/MyPersonalBlog/commits/c7eb9e2b2fb797c9e14fbae099b43cebafe2dd95) | 增加读书分类 |
| 01-30 | [`5f97ffb`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/5f97ffb74cc0299de6cb4246b3d51c8bbfa154f8) | 补充前端基础笔记 |
| 01-30 | [`51ebae0`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/51ebae0b2697e994baedcb01c86c9c0b809f5728) | 安装插件依赖并更新前端笔记 |

:::

:::details[33–50　1 月 31 日 · 写作、插件和导航]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 01-31 | [`6cbe881`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/6cbe8814542ce5bc0807039a6034b65c01bc1136) | 增加机器学习栏目 |
| 01-31 | [`cd78315`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/cd78315d2365fdf9e9cc8a61e052d427eee1d347) | 调整侧边栏 |
| 01-31 | [`62a8a04`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/62a8a046b7d7dd2508a66aa3efcd201fbf0d923b) | 改进首页下划线、标题下方组件和链接卡片 |
| 01-31 | [`671d08c`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/671d08c2b308892753ebc54d49492609df89446a) | 更新前端基础笔记 |
| 01-31 | [`b630ef1`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b630ef1ef4f081057da12bebe3692f158488f701) | 继续补充前端基础笔记 |
| 01-31 | [`b617a5a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b617a5af252ae98186f46c240d2d0a2e8ef4d7cb) | 修改前端基础笔记正文 |
| 01-31 | [`a9c8dfa`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a9c8dfa591cfc8bd70fc99a058f6332ad1166438) | 更新前端笔记及配套文件 |
| 01-31 | [`db44bc0`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/db44bc0ebfcf7078ce11cce03dc16d6ac8009733) | 小幅调整前端笔记及配套文件 |
| 01-31 | [`1232f23`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/1232f2319a310ad5a631c5bdb2f19a94793201f4) | 继续修改前端笔记正文 |
| 01-31 | [`e879392`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/e87939277748c2b85b011fb570a7f5c4b253e6a5) | 调整前端笔记中的两行内容 |
| 01-31 | [`84aa272`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/84aa27295ddd7acefae5b71c8db14c25a100d3dc) | 增加 Markdown 进阶文档，调整指南和配置 |
| 01-31 | [`5c523ca`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/5c523ca560d73cf372d0da371b9a9b031d8670ef) | 修正 Markdown 进阶文档 |
| 01-31 | [`1d353e7`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/1d353e7a1344303f3f2e6ab6dfc1c55e16b5cd1f) | 调整死链接检查和进阶文档 |
| 01-31 | [`91f0814`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/91f08149062cea8939f520b0f10a48fd677dc80c) | 更新导航栏 |
| 01-31 | [`2fb397a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/2fb397a37c94e65a7aa5d99a25cdea07ad68446f) | 增加软件图标 |
| 01-31 | [`e22523f`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/e22523fde26fddec8e4c2171795b787372ee32f2) | 调整插件和站点配置 |
| 01-31 | [`b67efd2`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b67efd21a44fcc48f5b25f88cf83d1328b578f59) | 更新「编辑本页」的仓库地址 |
| 01-31 | [`f7ca441`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/f7ca441086fdef14a6e17bbd3539509a2dc7d794) | 加入雪花效果 |

:::

:::details[51–68　2 月 1 日至 6 日 · 文档站、Teek 和笔记]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 02-01 | [`9895bb8`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/9895bb84eeb54e3c852e8e9a923c1a122766ae3f) | 整理文档站框架和文章配置 |
| 02-01 | [`47d65e4`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/47d65e425b4b3200b5683a40404c1bbec51f3f55) | 修改「由此开始」、样式及类型声明 |
| 02-01 | [`fbbb9ec`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/fbbb9ec49f3bff714a16af4a3be9a2424e2e6ed6) | 更新 GitHub 介绍 |
| 02-01 | [`c73b925`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/c73b925f5962a534a38aa66308920f7555936c38) | 接入 Teek 主题并整理架构 |
| 02-01 | [`087ba22`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/087ba22d4a579f29559302b3b3dea6c7fd6b47b6) | 调整文章本地链接 |
| 02-01 | [`ffeb06b`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ffeb06b945939f2bf3a0270da7ad2a51bfcda27b) | 简化主页并调整学习导航 |
| 02-01 | [`0aeaf41`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/0aeaf41900e6fd9d179cb4c96ca9cf342dfd3dd3) | 增加网站导航功能 |
| 02-01 | [`6182a9d`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/6182a9d9050e10e44beae0c76fb24f19f0506622) | 更新导航、主页和 Vue 笔记 |
| 02-02 | [`bc7c7f2`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/bc7c7f2f569f50bd29ba9f10af70e248cd189781) | 更新导航和静态网页生成器笔记 |
| 02-02 | [`c647970`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/c647970bf89852efdbafebd55be8037150d6c3ba) | 整理 HTML、CSS、JavaScript、Vue 和前端学习路径 |
| 02-02 | [`55ec39e`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/55ec39e9198ab9e3330801295e6b0e28856109c8) | 整理机器学习、神经网络、开题报告等内容 |
| 02-03 | [`36c26fc`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/36c26fcf211187c70dd8d76d48078ce4a9323e4b) | 更新「由此开始」 |
| 02-03 | [`752d11a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/752d11a1a9bd16143bb26eb1db8df2e9c3a5a9a0) | 简化主页内容 |
| 02-03 | [`0196416`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/01964162715d41bc7219467fd8b21e88bf3cb679) | 修改文件整理和写作排版两篇文章 |
| 02-03 | [`33c4947`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/33c494799509c658695ae282d68c41ad58de1e53) | 更新写作排版 |
| 02-04 | [`84d526e`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/84d526e6575c3dac923cf289603659bd6aef0c9b) | 调整文章信息位置，更新开题报告及文件整理 |
| 02-04 | [`e2c1cd7`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/e2c1cd70e4d497da39ccf689be314c7960c0abc4) | 更新写作排版 |
| 02-06 | [`35369d6`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/35369d63b65317eb2479331c003721850db566e6) | 另一条旧仓库历史的初始提交 |

:::

:::details[69–73　12 月 20 日至 21 日 · 旧历史合并与清理]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 12-20 | [`68a24ca`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/68a24ca254e934a421680e9a3864b1f58691885f) | 在旧仓库历史中删除 README |
| 12-20 | [`1947a8f`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/1947a8f2139864e9efcd84c6b293b6b3da73d1b2) | 改版首页、栏目导读、阅读样式与动效开关 |
| 12-20 | [`abdaf8e`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/abdaf8ebc11ac19c003a76e2b8f0cbdc4c8c07ef) | 接入旧仓库历史，保留主线文件 |
| 12-20 | [`227e667`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/227e66787e7e9be844e1af931102f9c0e4b98265) | 清理 Git 中的 VitePress 依赖缓存 |
| 12-21 | [`81b998f`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/81b998ff555881a9a4fe2023f9bc88f299e9ed32) | 移除无用主题代码、空链接，调整构建警告阈值 |

:::

:::details[74–88　12 月 22 日至 28 日 · 整合分支的 15 次提交]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 12-22 | [`46953c4`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/46953c417cd6fcb510507284821e43f1d2e8e914) | 建立个人站应用结构和本机内容管理流程 |
| 12-22 | [`a378fb4`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a378fb43884e63d52d63d71c5d5b00a9a4651cd5) | 知识库迁入 Astro 与 Starlight |
| 12-23 | [`7a98edc`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/7a98edc5ddfa936991d49879fc38b4ca84d703df) | 发布 RSS 信息订阅笔记 |
| 12-23 | [`a104986`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a104986b6dfc22e224e10aaee65bf4a8c36e4068) | 加入 lave.fun 站点研究和插图 |
| 12-25 | [`99cf0b8`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/99cf0b81aea479da59d6d7d55085c72434b5cd80) | 记录架构及分支部署方式 |
| 12-25 | [`a223c0e`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a223c0e21c6b3244d1898614f73567a2157ee3f0) | 主页接入 Astro Pure |
| 12-26 | [`2d4012f`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/2d4012ff3ea9a7ff4ded54362f5aa111d4f0b560) | 加入新 CI，移除原 GitHub Pages 部署工作流 |
| 12-26 | [`9e2e173`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/9e2e1732bc890522ffb7b437438687a071058435) | 发布信息库 |
| 12-26 | [`a99d5f5`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a99d5f5ee8340c14511c911dd4a3c5c2699655dc) | 博客接入定制 Mizuki 主题 |
| 12-26 | [`13d5616`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/13d56168c95681310042627aa5d4d91d15e7abc3) | 对齐博客插件和 CI 测试 |
| 12-26 | [`698ba67`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/698ba6746a3bf5d5d878f1e426846633432b3621) | 知识库接入 Nova，完善阅读、筛选和检索 |
| 12-28 | [`c5063f9`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/c5063f96f571f23aaeca6c52b5ac39b5357c07df) | 重组知识分类，隐藏空主题 |
| 12-28 | [`b95be4c`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/b95be4cc8cb76dfd12425ad47420b64c526045e2) | 发布知识库文章分类指南 |
| 12-28 | [`ae7f900`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ae7f9003bad7edbb82cfb9d8701e1f6f6dfe3ff6) | 新增 Git 专题入口和三篇基础笔记 |
| 12-28 | [`3979286`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/397928610e43d6726193767e1d33a68fa22a33e0) | 为四个站点设置独立图标 |

:::

:::details[89–100　12 月 28 日 · PR 合并和后续更新]

| 日期 | 编号 | 主要改动 |
| --- | --- | --- |
| 12-28 | [`d9bc3d6`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/d9bc3d641fdbf3a168c476bd315177ffa5c4461b) | 通过 PR #1 将整合分支合入 main |
| 12-28 | [`432a961`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/432a961f7f84222a16d03d7c0ad1132046596d51) | 将推送和拉取请求的检查目标改到 main |
| 12-28 | [`8739d8a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/8739d8ad37fc2a17b85cc4a4dfc89c373559b71e) | 更新主页部署和博客内容联动说明 |
| 12-28 | [`0213826`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/0213826dfaa9dd7f9423a2050ddd8a2da269e91c) | 将 Git 教程中的示例分支改为 main |
| 12-28 | [`89ac76c`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/89ac76c593898224a6e8304d2584e39c77089207) | 更新信息库部署说明 |
| 12-28 | [`7844c12`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/7844c12f29a76e6b2235e08f55db2703ce10ba44) | 更新博客生产分支说明 |
| 12-28 | [`d2d0a10`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/d2d0a109e062e878f1717c6d101a77c2a6f39fed) | 更新仓库 README 中的分支与日常开发说明 |
| 12-28 | [`9f6e441`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/9f6e441c2a4f58147cb664e716db1ba15dc26ec2) | 更新架构文档的部署、预览和回退说明 |
| 12-28 | [`e2da0da`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/e2da0da15525ca3acaf980ab38e59555e1e82c52) | 迁移旧笔记、快捷导航及旧链接，移除旧构建 |
| 12-28 | [`ac20503`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/ac205037a2a971c60db6f6626655306e3ac20436) | 修复 Markdown 预览和 Mizuki 测试 |
| 12-28 | [`a52c4d0`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/a52c4d06553e0d6f0a9039382ad7f2bb9ab3fa6f) | 统一四站导航，修复导入和修订，隔离原型依赖，补迁移测试 |
| 12-28 | [`794425a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/794425a9903740b24d0fc0571dee5ddff078f293) | 修复博客与知识库的手机导航溢出和标题重叠 |

:::
