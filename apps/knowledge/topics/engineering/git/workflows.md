---
title: Git 工作流｜提交、同步、分支与回退
description: 用博客更新演练选择性提交、比较远端、暂存未完成工作、处理冲突和恢复旧版本。
order: 20
tags: [Git, GitHub, 分支管理, 版本控制]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# Git 工作流｜提交、同步、分支与回退

假设今天只想发布一篇笔记，但工作区里还有发布台和首页的改动。先把笔记单独做成一次提交，再决定何时推送。以下示例从博客仓库根目录执行，主开发分支以 `site-foundation` 为例。

## 只提交这篇笔记

```sh
git status -sb
git diff --cached --stat
git add -- apps/knowledge/topics/engineering/git/workflows.md
git diff --cached
```

检查暂存区里的**全部文件**。如果之前已经暂存了其他工作，先停下来确认归属。误选的文件可用 `git restore --staged -- 文件路径` 移出暂存区，编辑内容仍在。一个文件里混有两项任务时，用 `git add -p` 分块选择已跟踪的改动。

```sh
git commit -m "docs: 补充 Git 同步和回退示例"
git show --stat HEAD
```

提交保存在本机。可以分几次提交，最后一次推送。新建专题时，记得一起检查分类首页和文中引用的配套文章。

## 推送前看清双方差异

```sh
git fetch origin
git branch -vv
git rev-list --left-right --count HEAD...@{u}
git log --oneline --left-right HEAD...@{u}
git diff --stat HEAD @{u}
```

`@{u}` 代表当前分支跟踪的上游。如果没有上游，先用 `git branch -r` 找到远端分支，比较时写全名，例如 `origin/site-foundation`。计数左边是本地独有的提交，右边是上游独有的提交。最后一条比较双方文件最终内容。

| 计数示例 | 下一步 |
| --- | --- |
| `0 0` | 双方提交一致，仍可能有未提交编辑 |
| `2 0` | 查看 `git log --oneline @{u}..HEAD`，确认两条都要发布，再执行 `git push` |
| `0 3` | 工作区干净后执行 `git merge --ff-only @{u}` |
| `2 3` | 双方都前进了。检查提交图，按协作约定合并；仅对自己的未发布提交考虑 `git rebase @{u}` |

推送会发送当前分支上远端缺少的提交。若站点配置了自动部署，还要检查构建结果和线上页面。

## 写到一半需要同步

适用于上游有新提交、本地尚未产生分叉的情况。

```sh
git stash push -u -m "同步前保存笔记草稿"
git stash list
git pull --ff-only
git stash apply 'stash@{0}'
git status
```

确认第一步确实创建了新记录、列表首项名称正确，才继续。`-u` 包含未跟踪文件，忽略文件仍留在原地。拉取失败就先处理分叉。恢复后检查正文和图片，确认无遗漏再执行 `git stash drop 'stash@{0}'`。

## 独立分支写作与合并

从干净且已同步的主开发分支开始。新电脑先按 [安装与连接指南](/topics/engineering/git/setup/) 克隆项目。

```sh
git switch site-foundation
git switch -c docs/git-notes
```

完成编辑并提交后，团队协作可执行 `git push -u origin docs/git-notes`，在 GitHub 创建目标为 `site-foundation` 的拉取请求。若选择本地合并，则走下面这条路径：

```sh
git switch site-foundation
git pull --ff-only
git merge docs/git-notes
```

若同一段文字被双方改过，运行 `git status` 找到冲突文件。编辑出最终内容并清除冲突标记，再用 `git add -- 文件路径` 标记已解决。合并时用 `git merge --continue`，变基时用 `git rebase --continue`。决定取消时，按当前操作选择 `git merge --abort` 或 `git rebase --abort`。

合并后在仓库根目录运行 `pnpm --dir apps/knowledge build`，再运行 `pnpm --dir apps/knowledge test`。确认无误后推送目标分支。

## 恢复旧内容前，先确定范围

| 目标 | 做法 |
| --- | --- |
| 对照旧稿，保留当前工作区 | `git show HEAD~1:README.md` 查看上一版 |
| 需要运行旧版 | `git worktree add --detach ../blog-review HEAD~1` 在旁边开独立目录。检查完且没有新改动时用 `git worktree remove ../blog-review` 清理 |
| 恢复一个文件 | 先保存当前编辑，再执行 `git restore --source=HEAD~1 -- README.md`，检查差异后提交 |
| 撤销最近一次未推送的普通提交，继续编辑 | 先确认当前分支和工作区，再用 `git reset --soft HEAD~1`，改动保留在暂存区 |
| 已推送错误提交 | 从同步后的目标分支执行 `git revert 提交编号`，检查新生成的反向提交，再推送 |
| 保留本地进度，同时修复线上版本 | 从最新远端另开工作区，按下面的流程处理 |

例如，本地还有半篇草稿，线上却需要撤销一次错误发布：

```sh
git fetch origin
git worktree add -b fix/undo-post ../blog-fix origin/site-foundation
cd ../blog-fix
git log -5 --oneline
```

找到出错的普通提交，执行 `git revert 提交编号`。验证后推送 `git push -u origin fix/undo-post`，再将修复合入目标分支。原目录的草稿保留在原处。

若想彻底回到远端状态，先把本地提交建分支备份，另行保存未提交内容。`reset --hard` 会丢弃已跟踪文件的本地编辑，分支备份无法保护这些编辑。强推还会改写远端历史，连 `--force-with-lease` 也不能替你判断哪些提交值得保留。日常线上纠错优先用反向提交。

按操作查找 [Git 命令速查](/topics/engineering/git/commands/)。

## 参考资料

- [Goat_Yang · Git 常见场景应用](https://goatyang.com/software-tools/version-control/git/git-common-workflows.html)
- [Git 官方手册 · revert](https://git-scm.com/docs/git-revert)
