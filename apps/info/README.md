# XUCHENXU2004 · 信息库

[信息库](https://info.xuchenxu2004.com) 使用 Astro 静态生成，按分类、标签、专题和收录时间整理公开精选资源。私人收件箱位于仓库根目录的 `private-inbox/`，不进入 Git 或站点构建。

## 开发与部署

使用 Node.js ≥ 22.23.4 和 pnpm 10.11.0。信息库有独立的依赖和锁文件。从仓库根目录执行以下命令，停止开发服务器后再构建。**先运行 `pnpm build`，再用 `pnpm test` 验证最新的 `dist/` 产物。**

```sh
cd apps/info
pnpm install --frozen-lockfile
pnpm dev       # http://127.0.0.1:5176
pnpm check
pnpm build
pnpm test
pnpm preview   # http://127.0.0.1:4176
```

安装后也可在仓库根目录运行 `pnpm info:dev`、`pnpm info:build` 和 `pnpm info:preview`。Cloudflare Pages 项目 `xu-info` 从 `main` 分支的 `apps/info` 执行 `pnpm build`，发布 `dist/`。

## 站点导航

`src/layouts/SiteLayout.astro` 中的信息库入口始终指向本站 `/`。其他站点通过 `PUBLIC_INFO_URL` 指向信息库。下表列出本站对外链接的默认值，开发端口使用 `http://127.0.0.1`。

| 目标 | 变量 | 构建默认地址 | 开发默认值 |
| --- | --- | --- | --- |
| 主页 | `PUBLIC_HOME_URL` | `https://xuchenxu2004.com` | 5173 |
| 博客 | `PUBLIC_BLOG_URL` | `https://blog.xuchenxu2004.com` | 5175 |
| 知识库 | `PUBLIC_KNOWLEDGE_URL` | `https://lib.xuchenxu2004.com` | 5174 |
| Minecraft Wiki | `PUBLIC_MC_URL` | `https://mc.xuchenxu2004.com` | 正式域名 |

静态预览沿用构建时写入的地址。产物测试会核对跨站链接，需与构建使用相同的环境变量。联调本地主页时，可在 `apps/info` 目录运行以下命令。

```sh
(
  export PUBLIC_HOME_URL=http://127.0.0.1:4173
  pnpm build && pnpm test && pnpm preview
)
```

使用页眉的「站点」菜单前往其他站点，按 Esc 关闭菜单。首页和目录页可用 Cmd + K 或 Ctrl + K 聚焦搜索框。目录的筛选条件保存在网址里，列表和卡片的显示偏好保存在本机浏览器。

## 收录与发布

1. 复制[收件箱模板](../../templates/inbox-entry.md)到 `private-inbox/` 保存私人资料。确认可公开后，再将精选内容写入 `src/content/resources/` 下的 Markdown 文件。发布状态只控制页面展示，私人内容必须留在应用目录之外。
2. 填写 `title`、`description`、`url`、`category`、`tags`、`added` 和 `published`。来源限 HTTP 或 HTTPS。发布台默认新建草稿，可在「文章管理」中编辑或归档。
3. 只有 `published: true` 且 `publication` 缺省或为 `published` 的条目才会生成详情页，并进入搜索、统计、专题和收录归档。
4. `src/categories.json` 决定固定类别及顺序，公开资源使用的其他类别会追加到筛选项。首页和目录只展示已有公开资源的分类，空专题仍保留原网址。发布台也可新增类别。详见[内容分类与命名规范](../../CONTENT-TAXONOMY.md)。

## 页面与主题

| 路由 | 用途 |
| --- | --- |
| `/` | 全局搜索、最近六条资源、有内容的专题和分类 |
| `/resources/` | 紧凑列表或卡片视图，可组合筛选分类、标签和关键词 |
| `/resources/<id>/` | 资源摘要、原始来源、标签和相关资源 |
| `/collections/` | 专题合集总览 |
| `/collections/<id>/` | 按分类或标签匹配的专题页 |
| `/archive/` | 按收录年月组织的公开资源 |

- 旧首页链接中的 `q`、`category` 和 `tag` 参数会随跳转保留到资源目录。
- `src/lib/resources.ts` 管理公开筛选、排序、路由和专题匹配，在 `topicGroups` 中维护专题。`src/components/ResourceCard.astro` 的标题进入站内详情，来源链接打开原站。
- 主题参考 [Minted Directory](https://github.com/masterkram/minted-directory-astro)（[许可证](public/licenses/minted-directory.txt)）。`src/themes/minted.css` 管理深浅配色，`src/themes/directory.css` 管理紧凑列表，公共和页面布局在 `src/styles/`。
