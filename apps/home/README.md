# XUCHENXU2004 · 个人主页

[个人主页](https://xuchenxu2004.com) 使用 Astro 静态生成和 Vue 交互组件，默认采用 Pure 主题。中文和英文分别提供首页（`/`、`/en/`）、关于页（`/about/`、`/en/about/`）和博客搜索（`/search/`、`/en/search/`）。导航可前往博客、知识库、信息库和独立的 Minecraft Wiki。

## 开发与部署

使用 Node.js ≥ 22.23.4 和 pnpm 10.11.0。主页独立安装依赖，构建时需要保留同仓库的博客文章目录。从仓库根目录执行以下命令，停止开发服务器后再构建预览。

```sh
cd apps/home
pnpm install --frozen-lockfile
pnpm dev       # http://127.0.0.1:5173
pnpm check
pnpm build
pnpm test
pnpm preview   # http://127.0.0.1:4173
```

安装后也可在仓库根目录运行 `pnpm home:dev`、`pnpm home:build` 和 `pnpm home:preview`。Cloudflare Pages 项目 `xu-home` 从 `main` 分支的 `apps/home` 执行 `pnpm build`，发布 `dist/`。修改 `apps/blog/src/content/` 也会触发主页构建。

## 发布台

`/studio/` 为站长登录与编辑页面。仅 `/studio/api/*` 由 Pages Functions 处理，普通 Astro 静态预览无法提供 GitHub 登录与发布。生产环境配置、操作与故障恢复见 [XUCHENXU2004 Studio](../../tools/publisher/README.md#在线发布台)。构建需要保留仓库内的 `tools/publisher/public/vendor/`。修改共享 Markdown 预览脚本时也要重新部署主页。

## 站点地址

[环境变量示例](.env.example) 列出可覆盖的地址。下表的开发端口使用 `http://127.0.0.1`。静态预览沿用构建时写入的地址。

| 用途 | 变量 | 构建默认地址 | 开发默认值 |
| --- | --- | --- | --- |
| 主页与 RSS 站点地址 | `PUBLIC_HOME_URL` | `https://xuchenxu2004.com` | 正式域名 |
| 博客 | `PUBLIC_BLOG_URL` | `https://blog.xuchenxu2004.com` | 5175 |
| 知识库 | `PUBLIC_KNOWLEDGE_URL` | `https://lib.xuchenxu2004.com` | 5174 |
| 信息库 | `PUBLIC_INFO_URL` | `https://info.xuchenxu2004.com` | 5176 |
| Minecraft Wiki | `PUBLIC_MC_URL` | `https://mc.xuchenxu2004.com` | 正式域名 |

本地联调时，可在构建命令前指定预览地址。各站预览服务需分别启动。

```sh
PUBLIC_HOME_URL=http://127.0.0.1:4173 \
PUBLIC_BLOG_URL=http://127.0.0.1:4175 \
PUBLIC_KNOWLEDGE_URL=http://127.0.0.1:4174 \
PUBLIC_INFO_URL=http://127.0.0.1:4176 pnpm build
```

## 内容、搜索与订阅

- `src/lib/site.ts` 维护站名、头像、公开链接和双语文案。页面入口在 `src/pages/`，默认主题在 `src/themes/pure/`。
- `src/content.config.ts` 读取 `../blog/src/content/posts/**/*.md`。仅收录 `draft: false` 且 `publication` 缺省或为 `published` 的文章。首页按发布日期倒序展示最近 10 篇，文章链接指向博客。
- `pnpm build` 在 Astro 构建后用 Pagefind 为全部公开博客文章生成全文索引。使用 `pnpm preview` 验证搜索，开发服务器不会生成索引。
- `/rss/` 提供浏览器预览，`/rss.xml` 提供订阅。RSS 采用相同的公开筛选规则，正文中的相对链接按博客文章地址补全。

## 主题与验收

Pure 参考 [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure)（[Apache-2.0 许可证](public/licenses/astro-theme-pure.txt)）。`public/pure-covers/` 中已停用的装饰封面来自[上游模板](https://github.com/cworld1/astro-theme-pure/tree/main/src/assets/projects)。实现细节见 [Pure 源码对照](PURE-AUDIT.md)。

- 构建脚本优先使用 `public/fonts/` 下的 `satoshi-regular.woff2` 和 `satoshi-medium.woff2`。缺少字体时从 Fontshare 下载，失败时回退到官方样式表。遵循 [Fontshare 许可](https://www.fontshare.com/licenses/fs-1-1)，字体文件不随源码分发。中文使用系统字体。
- 桌面和窄屏都要检查站点链接、语言切换和菜单。向下滚动超过 20px 后，常驻导航下显示分隔线，链接位置保持不动。外观按钮按系统、深色、浅色循环，刷新后保留选择。
- 在开发或构建时设置 `PUBLIC_HOME_THEME=legacy` 可切换到摄影主题。其样式和组件参考 Yiov 的[样式教程](https://vitepress.yiov.top/style.html)和[组件教程](https://vitepress.yiov.top/components.html)。`PointerEffects.vue` 与 `SnowEffect.vue` 控制粒子和雪花，遵循减少动态效果偏好。
- Pure 首页和摄影主题共用的 `public/wallpapers/preview-alpine.jpg` 是 AI 示意图。替换时更新 `src/lib/site.ts` 中的 `wallpapers`，首项为默认壁纸。发布照片前检查 EXIF 信息。
