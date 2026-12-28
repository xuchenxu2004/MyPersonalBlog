---
title: 用 VS Code 发布知识库｜从暂存到上线
description: 在 Mac 上实操一篇知识库笔记的预览、选择性提交、推送和线上验收，附分支选择、故障定位和回退步骤。
order: 40
tags: [Git, VS Code, GitHub, Cloudflare Pages, 自动化部署]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# 用 VS Code 发布知识库｜从暂存到上线

写完文章按了「提交」，为什么网站没变？先看 VS Code 左下角的分支，再看 GitHub 上的提交编号，最后看正式页面。三处对应的是本地、远端和读者实际访问的版本。

这篇用 Mac 上的 VS Code Insiders 和 [MyPersonalBlog](https://github.com/xuchenxu2004/MyPersonalBlog) 演练。想先看完整的操作记录，打开[个人站的 100 次提交](/topics/engineering/git/commit-history/)。

## 先记住这六步

| 操作 | 哪里发生变化 | 怎么确认 |
| --- | --- | --- |
| 保存 Save | 编辑器把文件写到本机 | 按 `⌘S`，文件出现在「更改」 |
| 暂存 Stage | Git 选中本次要提交的版本 | 点文件旁的 `+`，再点「暂存的更改」里的文件看差异 |
| 提交 Commit | 本地分支多一个版本 | 在源代码管理图中看到新提交，记下编号 |
| 推送 Push | GitHub 收到当前分支的待推送提交 | 在目标分支找到同一编号 |
| 构建与部署 | GitHub Actions 跑测试，Cloudflare Pages 独立构建命中的站点 | 分别检查工作流和生产部署 |
| 线上验收 | 确认读者拿到新页面 | 直接访问文章，核对入口、正文、附件、检索和版本 |

**日常最短路径**是确认 `main` 已同步，保存并预览，检查暂存区，提交，推送，打开正式链接。若同时改了主题或部署配置，从下面的分支方案开始。

## 1. 打开正确的仓库，选发布方式

在 VS Code 选择「文件 → 打开文件夹」，选 `MyPersonalBlog` 根目录。按 `⌃⇧G`（Control + Shift + G）打开源代码管理。有多个仓库时，先选中 `MyPersonalBlog`。按 `⇧⌘P` 打开命令面板，后文提到的 Git 操作都可以从这里搜索。命令示例在「终端 → 新建终端」执行。

| 改动 | 推荐路径 | 发布前的重点 |
| --- | --- | --- |
| 一篇已审好的文章、错字、配图 | 在已同步的 `main` 上单独提交 | 暂存清单、链接、图片和公开范围 |
| 换主题、改导航、批量迁移或改构建脚本 | 从 `main` 新建短期分支，预览后提 PR | 受影响站点、旧链接、桌面和手机布局 |
| 尚未整理的笔记 | 留在私人收件箱 | 发布前只导入要公开的部分 |

### 动笔前先同步

```sh
git status -sb
git remote -v
git fetch origin
git branch -vv
git rev-list --left-right --count HEAD...origin/main
```

核对 `origin` 指向 `xuchenxu2004/MyPersonalBlog`。下面的计数按当前分支为 `main` 解读，左边是本地独有提交数，右边是远端独有提交数。`fetch` 更新本地记录，不会自动改文章。

- **`0 0`**　两边历史一致。仍要看 `git status` 有没有未完成的修改。
- **`0 2`**　落后两条。工作区干净后运行 `git merge --ff-only origin/main` 快进。
- **`1 0`**　已有一条等待推送。先看 `git log --oneline origin/main..HEAD`，确认它也应该发布。
- **`1 2`**　已分叉。先看[同步与冲突处理](/topics/engineering/git/workflows/)，不要直接强推。

如果当前分支仍是历史上的 `site-foundation`，先保存独立工作。工作区干净后运行 `git switch main`，再重新检查。首次使用 Git 可先读[安装与 GitHub 连接](/topics/engineering/git/setup/)。这个仓库也可以用 HTTPS，已有可用连接就沿用。

### 大改动走预览分支

从干净、已同步的 `main` 运行 `git switch -c docs/knowledge-navigation`，或点左下角分支名，选择「创建新分支」。后面的写作、构建、暂存与提交步骤相同，推送时走第 5 节的分支路线。

## 2. 把内容放对位置

以新笔记 `review-checklist.md` 为例。先看它要解决什么问题，再选[知识分类](/topics/learning/classification-guide/)。这篇讲 Git 发布检查，沿用已有的「软件开发与工程 → Git 与版本控制」。

| 用途 | 路径 |
| --- | --- |
| Markdown 源文件 | `apps/knowledge/topics/engineering/git/review-checklist.md` |
| 同分类的介绍与顺序 | `apps/knowledge/topics/engineering/git/index.md` |
| 可公开的附件 | `apps/knowledge/public/media/engineering/git/review-checklist/` |
| 发布后文章路径 | `/topics/engineering/git/review-checklist/` |

示例文件名仅用于演练。新文章会自动进入目录、标签和检索。通常只需新增正文和附件，有意调整专题导读时才改 `index.md`。新建子分类时要补该目录的 `index.md`。

```md
---
title: 发布前检查清单
description: 推送前逐项核对分支、暂存文件和构建结果。
order: 60
tags: [Git, VS Code]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# 发布前检查清单

## 推送前

- 当前分支与发布目标一致。
- 暂存区只有本次要公开的文件。
- 已经打开实际构建出的页面并检查链接。
```

日期换成实际写作和更新日。若有插图，正文可写 `![暂存区示例](/media/engineering/git/review-checklist/staged.webp)`，同时提交对应的文件。

从 Obsidian 导入时，可在根目录运行 `pnpm content:studio`，打开[本地发布台](http://127.0.0.1:4180/)。首次启动前还需要 `pnpm install --frozen-lockfile` 和 `pnpm content:install`。选知识库及对应分类，预览并保存。发布台只写本地文件，接下来仍要在 VS Code 检查改动。

**公开仓库里的草稿源码也可能被阅读。** 私人笔记留在 `private-inbox/` 或原笔记库。不要将个人配置、凭据、未经审核的截图或整份笔记库放进提交。`src/content/docs/`、`src/generated/` 和构建输出由程序生成，直接编辑可能被下一次构建覆盖。

## 3. 先看页面，再验构建

仓库约定 Node.js 24.13.0 与 pnpm 10.11.0。首次或依赖变化后先安装，平时可以从开发预览开始。

```sh
node -v
pnpm -v
pnpm knowledge:install
pnpm knowledge:dev
```

打开 [127.0.0.1:5174](http://127.0.0.1:5174/)，从分类进入文章，检查标题、目录、代码块、图片和窄屏表格。源 Markdown 会在启动时同步到生成目录。新增文章后若没有刷新，用 `Control + C` 停止服务再启动。

### 日常发布前检查

停止开发服务，在仓库根目录按顺序执行。任何一步失败就先处理错误，避免误看上一次的产物。

```sh
pnpm --dir apps/knowledge check
pnpm --dir apps/knowledge build
pnpm --dir apps/knowledge test
pnpm --dir apps/knowledge preview
```

打开 [127.0.0.1:4174](http://127.0.0.1:4174/)。搜索独特标题，点进正文后刷新一次。测试会校验页面、标题、站内路径、媒体引用和检索资源。外链和页内锚点要手动点开，图片清晰度与正文也要亲自检查。

### 复现 Cloudflare 的构建

当本地正常、线上异常时，用这组命令复查。先停止占用 4174 端口的服务。

```sh
pnpm knowledge:build
KNOWLEDGE_OUTPUT_DIR=.vitepress/dist pnpm --dir apps/knowledge test
pnpm knowledge:preview
```

应用内构建写到 `apps/knowledge/dist/`。根命令用 Astro 构建，写到 `apps/knowledge/.vitepress/dist/`，与 `xu-knowledge` 的生产配置一致。上面的环境变量让测试读取同一份产物，避免旧目录通过测试而新页面仍有错误。

## 4. 在 VS Code 里只提交这次的内容

1. 按 `⌃⇧G`，点击「更改」中的文件名。逐个读差异，确认没有夹带别的工作。新文件还没被 Git 跟踪时，直接打开全文检查。
2. 点目标文件右侧的 `+`。一个已跟踪的文件里混有两项工作时，在差异编辑器中选中相关行，右键选择 `Stage Selected Ranges`。
3. 展开「暂存的更改」，逐一核对。选多了点文件旁的 `−`，编辑仍会保留。不要点「放弃更改」。
4. 在消息框里写 `docs(knowledge): 补充发布前检查清单`，点击「提交」。先分开执行提交和推送，方便核对范围。

**暂存保存的是当时的版本。** 例如先暂存标题，随后又修正文，文件会同时出现在两组里。想连正文一起提交，需要再暂存一次。空暂存区出现「暂存全部并提交」提示时，先取消并核对文件。

下面是同一流程的终端写法。和界面操作选一种即可。示例假定只新增了那篇笔记，真实操作时把路径换成自己的文件。

```sh
git status -sb
git add -- apps/knowledge/topics/engineering/git/review-checklist.md
git diff --cached --name-status
git diff --cached --check
git diff --cached
git commit -m "docs(knowledge): 补充发布前检查清单"
git show --stat --oneline HEAD
```

`git diff --cached` 要看全部已暂存文件。若需要同时更新图片和入口，在提交前分别暂存并复核。正如 [`794425a`](https://github.com/xuchenxu2004/MyPersonalBlog/commit/794425a9903740b24d0fc0571dee5ddff078f293) 的操作记录，导航修复与尚未完成的文章入口可以分两次发布。

## 5. 选择推送目标

### 小改动直接发 main

先确定当前分支为 `main`，重新抓取并检查**所有**待推送提交。理想情况下，此次只有一条新提交，计数为 `1 0`。

```sh
git branch --show-current
git fetch origin
git rev-list --left-right --count HEAD...origin/main
git log --oneline origin/main..HEAD
git diff --stat origin/main..HEAD
```

确认右侧为 0、左侧每条都准备公开后，在命令面板运行 `Git: Push`，或执行 `git push origin main`。推送会把这个分支上远端缺少的提交一起送出。若按钮显示「同步更改」，它还会先拉取再推送，需要检查分叉时建议分开操作。

### 预览分支走 PR

1. 在示例分支执行 `git push -u origin docs/knowledge-navigation`，或点「发布分支」。
2. 在 GitHub 创建 Pull Request，目标选 `main`。在 Files changed 核对修改范围，查看 Actions 和受影响站点的 Pages 预览。
3. 检查通过、页面正确后合并。记下 GitHub 上 `main` 合并后的编号，生产验收用这个编号。
4. 本地工作区干净时，执行 `git switch main` 和 `git pull --ff-only origin main`。

仓库曾用 `site-foundation` 作为开发分支。当前个人四站生产分支均为 `main`，历史分支和独立的 Minecraft Wiki 各自保留原来的用途。

## 6. 怎样确认真正上线

### 核对三处记录

| 去哪里看 | 成功标志 |
| --- | --- |
| [GitHub 的 main 历史](https://github.com/xuchenxu2004/MyPersonalBlog/commits/main/) | 找到目标提交，文件清单与预期一致 |
| [GitHub Actions](https://github.com/xuchenxu2004/MyPersonalBlog/actions/workflows/ci.yml) 与 [Cloudflare 控制台](https://dash.cloudflare.com/) | 对应版本的自动检查通过。Workers & Pages → xu-knowledge → Deployments 中，Production 构建成功，提交编号对应 |
| [正式知识库](https://lib.xuchenxu2004.com/) | 能从分类和搜索找到文章，直达链接刷新正常，正文与插图完整 |

在正式文章页查看网页源代码，搜索 `knowledge-build`。站点构建时会把 Cloudflare 提供的 `CF_PAGES_COMMIT_SHA` 写进这个 meta 标签。也可在 Mac 终端核对，下面用本篇的真实地址演示。

```sh
git rev-parse HEAD
url='https://lib.xuchenxu2004.com/topics/engineering/git/vscode-publishing/'
curl -fsSL "$url" | grep -oE '<meta[^>]*name="knowledge-build"[^>]*>'
```

只有本地 `HEAD` 仍指向刚发布的那条提交时，才直接拿它与 `content` 的完整编号比较。如果后来又推过别的改动，先看本次对应的 Pages 生产编号。没有找到标签时，改查部署详情和实际正文。

### 哪些站点应该重新部署

依据[本仓库的部署配置说明](https://github.com/xuchenxu2004/MyPersonalBlog/blob/main/SITE-ARCHITECTURE.md)，Actions 在推送 `main` 或向它提 PR 时检查四站与发布台。Pages 按修改路径独立决定哪些项目构建，两边都要看。

| 改动范围 | 预计受影响的 Pages 项目 |
| --- | --- |
| `apps/knowledge/` 或根目录的 `package.json`、`pnpm-lock.yaml` | `xu-knowledge` |
| `apps/blog/src/content/` 下的博客正文 | `xu-blog` 和 `xu-home`，主页还要更新最近文章、搜索及 RSS |
| 博客内其他文件 | `xu-blog` |
| `apps/home/` 或 `apps/info/` | 分别对应 `xu-home`、`xu-info` |
| 只改 `tools/publisher/` | 验证本地发布台，通常不会重建公开站点 |

一次改到多个目录就合并检查范围。只发知识库文章时，其他站点仍显示较早的部署编号是正常现象。

## 7. 出错时按最后成功的一步排查

| 现象 | 最先做什么 |
| --- | --- |
| 保存后看不到文件 | 检查打开的仓库，运行 `git status -sb` 和 `git check-ignore -v -- 文件路径`。确认编辑的是源文件 |
| 提交成功，GitHub 看不到 | 看 `git branch -vv` 与 `git log --oneline origin/main..HEAD`，确认有没有推到别的分支 |
| 推送被拒绝 | 在 `Git: Show Git Output` 读报错。权限问题检查当前账号，非快进先抓取并比较，分叉时先整合再测试 |
| GitHub 已更新，Pages 没启动 | 核对生产分支、改动路径、项目名和 Git 集成状态。只改仓库说明通常不会触发站点构建 |
| 部署成功，页面仍旧或 404 | 核对生产编号、正式域名、文章路径、`publication`、上级目录的 `index.md` 与附件大小写 |
| 页面存在但搜不到 | 核对完整构建的 Pagefind 索引，在正式站用独特标题检索，再排除旧标签页缓存 |

### 发布错了怎样恢复

- **还在暂存区**，点 `−` 或执行 `git restore --staged -- 文件路径`，保留编辑。
- **已提交但没推送**，先看 `git show --stat HEAD`。少了一张图可以补交，既有提交无需重写。
- **已经上线，只有文字错误**，修正后做一次新提交，照常验证、推送。
- **线上功能受损**，先在对应 Pages 项目的 Deployments 中选上一份可用的生产部署，执行 `Rollback to this deployment`。这一步只切换线上版本。随后修复 Git 源码，防止下次构建再次带回错误。

若需要完整撤销一个已发布的普通提交，在已同步且干净的 `main` 上新建修复分支。把 `BAD_SHA` 换成已经核实的提交编号，依次执行。

```sh
git switch -c fix/revert-knowledge-note
git show --stat BAD_SHA
git revert BAD_SHA
pnpm --dir apps/knowledge build
pnpm --dir apps/knowledge test
git push -u origin fix/revert-knowledge-note
```

随后走 PR 流程并再次验收生产页。遇到冲突，先运行 `git status`。解决后暂存并执行 `git revert --continue`，决定取消则执行 `git revert --abort`。合并提交要先判断应保留哪侧历史，不要直接套用此例。

## 下次发布时快速复核

- 确认仓库、分支和准备公开的文件。
- 看过暂存差异，附件齐全，构建与测试通过。
- 核对推送范围，记录生产提交编号。
- 分别看 Actions、Pages 和正式页面。留下文章链接，方便以后查找或恢复。

## 参考与延伸

- [VS Code · 选择性暂存和提交](https://code.visualstudio.com/docs/sourcecontrol/staging-commits)、[远端与同步](https://code.visualstudio.com/docs/sourcecontrol/repos-remotes)、[查看 Git 输出](https://code.visualstudio.com/docs/sourcecontrol/troubleshooting)
- [Cloudflare Pages · 构建监听路径](https://developers.cloudflare.com/pages/configuration/build-watch-paths/)、[回退生产部署](https://developers.cloudflare.com/pages/configuration/rollbacks/)
- [知识库构建说明](https://github.com/xuchenxu2004/MyPersonalBlog/blob/main/apps/knowledge/README.md)、[自动检查配置](https://github.com/xuchenxu2004/MyPersonalBlog/blob/main/.github/workflows/ci.yml)、[Git 命令速查](/topics/engineering/git/commands/)
