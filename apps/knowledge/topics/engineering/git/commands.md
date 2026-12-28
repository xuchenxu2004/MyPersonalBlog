---
title: Git 命令速查｜从查看改动到找回提交
description: 按任务查询 Git 命令，分清工作区、暂存区、本地提交与远端记录。
order: 30
tags: [Git, 版本控制, 命令速查]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# Git 命令速查｜从查看改动到找回提交

忘了上次做到哪一步时，先运行 `git status -sb`。短状态的第一列表示暂存区相对最近提交的变化，第二列表示工作区相对暂存区的变化。`??` 是未跟踪文件，`MM` 表示暂存后又改过同一个文件。

## 这次提交究竟会包含什么

| 要回答的问题 | 命令 |
| --- | --- |
| 哪些已跟踪的编辑还没暂存？ | `git diff` |
| 现在提交会写入什么？ | `git diff --cached` |
| 已跟踪文件相对上次提交总共改了什么？ | `git diff HEAD` |
| 只检查一个目录？ | `git diff HEAD -- apps/knowledge/topics/` |
| 暂存区是否引入空白错误或冲突标记？ | `git diff --cached --check` |

例子：修改标题后执行 `git add README.md`，接着修改正文。此时 `git diff --cached` 显示标题变化，`git diff` 显示正文变化。直接提交只会记录标题。新建且未跟踪的文件要用 `git status` 查找。

## 配置与仓库

| 操作 | 命令 |
| --- | --- |
| 查看当前项目生效的提交邮箱 | `git config --get user.email` |
| 仅修改当前仓库的署名 | `git config user.name "你的署名"` |
| 初始化或克隆，按需选一个 | `git init -b main` 或 `git clone 仓库地址` |
| 查看远端与上游 | `git remote -v`、`git branch -vv` |
| 定位仓库根目录 | `git rev-parse --show-toplevel` |
| 解释某个文件为什么被忽略 | `git check-ignore -v -- 文件路径` |

## 提交与分支

| 操作 | 命令 |
| --- | --- |
| 暂存指定文件或逐块选择 | `git add -- 文件路径`、`git add -p` |
| 记录暂存区 | `git commit -m "说明修改目的"` |
| 创建并进入新分支 | `git switch -c 分支名` |
| 回到上一个分支 | `git switch -` |
| 把指定分支合入当前分支 | `git merge 分支名` |
| 删除已合并的本地分支 | `git branch -d 分支名` |
| 刷新远端记录 / 只允许快进拉取 | `git fetch origin`、`git pull --ff-only` |
| 首次推送并设置上游 | `git push -u origin 分支名` |
| 暂存未完成的工作 / 查看列表 | `git stash push -u -m "草稿"`、`git stash list` |

## 历史与恢复

| 操作 | 命令 | 注意事项 |
| --- | --- | --- |
| 看分支如何汇合 | `git log --graph --oneline --decorate --all -20` | 最多显示 20 条 |
| 追踪文件改名之前的记录 | `git log --follow -- 文件路径` | 一次传一个文件 |
| 查看某行最后由谁修改 | `git blame -L 10,20 README.md` | 示例查第 10 至 20 行 |
| 取消暂存 | `git restore --staged -- 文件路径` | 保留工作区编辑 |
| 放弃未暂存编辑 | `git restore -- 文件路径` | 从暂存区覆盖工作区，先看差异 |
| 抵消已发布的普通提交 | `git revert 提交编号` | 生成新提交 |
| 找回误操作前的本地提交 | `git reflog -20` | 查到编号后用 `git show 提交编号` 核实，再用 `git branch rescue 提交编号` 保留 |

`reflog` 记录本机引用曾经指向的位置，有保留期限。没有提交或存入 stash 的普通编辑无法靠它可靠找回。

需要按顺序操作时，查看 [安装与 SSH](/topics/engineering/git/setup/) 或 [同步与恢复实例](/topics/engineering/git/workflows/)。

## 参考资料

- [Goat_Yang · Git 常用指令](https://goatyang.com/software-tools/version-control/git/git-command-reference.html)
- [Git 官方命令索引](https://git-scm.com/docs)
