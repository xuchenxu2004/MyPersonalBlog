---
title: Git 安装与 GitHub SSH 配置
description: 在 macOS 或 Windows 上配置提交身份，验证 GitHub 连接并选择克隆或初始化仓库。
order: 10
tags: [Git, GitHub, SSH, macOS]
created: "2026-12-28"
updated: "2026-12-28"
publication: published
---

# Git 安装与 GitHub SSH 配置

配置完成后要能回答三个问题：提交会署谁的名字？GitHub 认出的是哪个账号？当前仓库会推到哪里？这三项可以分别检查。

## 安装和署名

在 Mac 终端或 Windows 的 Git Bash 运行 `git --version`。如果系统找不到 Git，Mac 可运行 `xcode-select --install`，已使用 Homebrew 也可运行 `brew install git`。Windows 可安装 [Git for Windows](https://git-scm.com/download/win)，再打开 Git Bash。

```sh
git config --global user.name "你的署名"
git config --global user.email "you@example.com"
```

把示例邮箱换成 GitHub 已验证的邮箱，或从 [邮箱设置](https://github.com/settings/emails) 复制专属的 noreply 地址。只想给某个项目换署名，就在该仓库里去掉 `--global` 再设置。检查生效值及其来源：

```sh
git config --show-origin --get user.name
git config --show-origin --get user.email
```

## 让 GitHub 识别这台电脑

先运行 `ls -la ~/.ssh`。如果已有自己使用的密钥，可以直接加载。只有需要新密钥时才运行下面的命令。建议设置口令，遇到覆盖提示时取消并换用新文件名。

```sh
ssh-keygen -t ed25519 -C "you@example.com"
```

以下假设使用默认文件名。自定义过名称时，两处路径都要相应修改。

```sh
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
ssh-add -l
```

只复制带 `.pub` 后缀的**公钥**。Mac 用 `pbcopy < ~/.ssh/id_ed25519.pub`，Windows Git Bash 用 `clip.exe < ~/.ssh/id_ed25519.pub`。打开 [GitHub SSH 设置](https://github.com/settings/keys)，选择 New SSH key，类型选 Authentication Key，粘贴并保存。私钥留在本机。

```sh
ssh -T git@github.com
```

首次连接时，对照 [GitHub 公布的主机指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) 核实后再接受。欢迎语中的账号应当是目标账号。提示不提供 Shell 属于正常现象。若出现 `Permission denied (publickey)`，先检查 `ssh-add -l` 是否列出了刚加载的密钥，再核对公钥添加到了哪个账号。

## 按项目现状选一种方式

以下 `OWNER` 和 `REPO` 替换为仓库所有者和仓库名。

- **远端已有项目，本机没有副本**。在父目录运行 `git clone git@github.com:OWNER/REPO.git`，再进入新目录。
- **本机已有 Git 仓库**。先用 `git remote -v` 检查地址。只有需要将现有 origin 切换到 SSH 时才执行 `git remote set-url origin git@github.com:OWNER/REPO.git`。
- **全新项目**。在项目目录运行 `git init -b main`。创建 README.md，执行 `git add README.md` 和 `git commit -m "初始化项目说明"`。在 GitHub 创建空仓库后，运行 `git remote add origin git@github.com:OWNER/REPO.git`，再用 `git push -u origin main` 建立跟踪关系。

在项目中运行 `git ls-remote origin HEAD` 可测试读取权限。有提交的远端通常会返回一个提交编号。推送还需要写权限。

下一步阅读 [日常提交与分支协作](/topics/engineering/git/workflows/)。

## 参考资料

- [Goat_Yang · Git 安装与 GitHub SSH 配置](https://goatyang.com/software-tools/version-control/git/git-installation-and-github-ssh.html)
- [GitHub Docs · 生成密钥并添加到代理](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent)
