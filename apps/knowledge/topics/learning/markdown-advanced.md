---
title: Markdown 进阶
description: 在 VitePress 中设置锚点、插入媒体、添加提示框和折叠内容，练习代码高亮、代码组与团队页面。
order: 130
tags: [Markdown, VitePress, 写作排版]
created: '2026-01-31'
updated: '2026-02-01'
publication: published
---

# Markdown 进阶

这篇笔记记录了旧站使用的 VitePress 语法。代码块保留 VitePress 的写法，下面的效果示例用当前知识库支持的样式展示。初次接触 Markdown，可以先看[基础入门语法清单](/topics/learning/markdown-basics/)或[伊奥的 Markdown 教程](https://yiov.top/computer/markdown.html)。

## 基础功能

VitePress 用 [markdown-it](https://github.com/markdown-it/markdown-it) 解析 Markdown，用 [Shiki](https://shiki.matsu.io/) 高亮代码。

### 基本配置

```ts
export default defineConfig({
  markdown:{
      //这里填配置项
  },
})
```

### 标题锚

标题会自动应用锚链接

:::tip[说明]
`[]` 中括号内文字随便输，`()` 括号里的填一个 `#` 号加标题

无论是几级标题，都是一个 `#` 号
:::

**写法**

```md
[点我跳转：基础功能](#基础功能)
```

**效果**

[点我跳转：基础功能](#基础功能)

---

在 VitePress 中，给标题指定英文锚点可以避免中文链接的编码问题。

在标题后添加英文锚点。

```md
### 标题锚 {#title-anchor}
```

**写法**

```md
[点我跳转：标题锚](#title-anchor)
```

**效果**

[点我跳转：标题锚](#标题锚)（本页使用标题自动生成的锚点。）

### 图片引用

以 `./` 开头的路径相对当前文件，以 `/` 开头的路径从站点根目录算起。

:::caution[建议]
VitePress 内部的 Markdown 文档之间可以优先使用相对路径。
:::

```md {7}
.
├─ docs
│  ├─ .vitepress
│  │  └─ config.mts
│  ├─ public
│  │  └─ logo.png     <-- LOGO
│  ├─ markdown.md    <-- 我的位置
│  └─ index.md
└─ package.json
```

**写法**

```md
<!-- 相对路径，目标文件相对于本文章所在位置 -->
![LOGO](./public/logo.png)

<!-- 绝对路径，目标文件就是真实路径在哪 -->
![LOGO](/public/logo.png)
```

**效果**

:::tip[说明]
由于public文件夹的特殊性，我们直接使用 `![LOGO](/logo.png)` 即可

其他文件夹请遵从上面的使用规则
:::

![旧站的金色西瓜图标](/media/engineering/web-development/site-origins/ef85e2e647d04c86a930.png)

上面用旧站的图标演示，也可以查看[原教程的示例图](https://vitepress.yiov.top/logo.png)。

### 图片懒加载

提升我们的访问体验，非常推荐开启

:::tip[区别]
默认情况下，浏览器会尝试加载文中的图片。开启懒加载后，浏览器可以等图片接近可视区域时再加载，减少打开长文时的请求。
:::

```ts {4-7}
export default defineConfig({
  //markdown配置
  markdown: {
    image: {
      // 开启图片懒加载
      lazyLoading: true
    },
  },
})
```

### 链接

分为内部和外部链接，且默认情况下，生成链接带有  `.html`后缀

同一目录下有 `frontmatter.md` 时，可以指向其中的「大纲」小节。VitePress 会把这个相对路径转成页面链接。

```md
[点我跳转：Frontmatter 文章中的大纲](./frontmatter.md#大纲)
```

这里用另一篇笔记演示站内跳转，打开 [Markdown 基础入门语法清单](/topics/learning/markdown-basics/)。

**外部链接写法**

```md
* [vuejs.org](https://vuejs.org/)

* [GitHub 上的 VitePress](https://github.com/vuejs/vitepress)
```

**效果**

* [vuejs.org](https://vuejs.org/)

* [GitHub 上的 VitePress](https://github.com/vuejs/vitepress)

### 视频

本地视频可以使用 HTML5 的 `<video>` 标签。

**写法**

```html
<video src="/本地视频路径.mp4" controls="controls"></video>
```

将 `src` 换成网站上实际可访问的 MP4 文件路径。`controls` 会显示播放、暂停和进度控制。

在线视频也可以通过 `<iframe>` 嵌入。

:::tip[说明]
以 [YouTube](https://www.youtube.com/) 和 [哔哩哔哩](https://www.bilibili.com/) 为例，在视频的分享菜单中选择「嵌入视频」即可获取链接。
:::

**写法**

```html {3,11}
<iframe
style="width:100%; aspect-ratio:16/9; margin-top: 2em;"
src="https://www.youtube.com/embed/bzyMLoSwYvk"
frameborder="0"
allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
allowfullscreen>
</iframe>

<iframe
style="width:100%; aspect-ratio:16/9; margin-top: 2em;"
src="//player.bilibili.com/player.html?bvid=BV1YptMeMEcV"
frameborder="0"
allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
allowfullscreen>
</iframe>
```

在线示例可分别打开 [YouTube 视频](https://www.youtube.com/watch?v=bzyMLoSwYvk) 和 [哔哩哔哩视频](https://www.bilibili.com/video/BV1YptMeMEcV/)。

### 表格

**写法**

```
| Tables        |      Are      |  Cool |
| ------------- | :-----------: | ----: |
| col 3 is      | right-aligned | $1600 |
| col 2 is      |   centered    |   $12 |
| zebra stripes |   are neat    |    $1 |
```

**效果**

| Tables        |      Are      |  Cool |
| ------------- | :-----------: | ----: |
| col 3 is      | right-aligned | $1600 |
| col 2 is      |   centered    |   $12 |
| zebra stripes |   are neat    |    $1 |

:::tip[说明]
[Markdown 表格教程](https://yiov.top/computer/markdown.html#%E8%A1%A8%E6%A0%BC)介绍了更多用法。也可以用 [TableConvert](https://tableconvert.com/zh-cn/) 把 Excel 表格转换成 Markdown。
:::

### Emoji

**写法**

```md
:tada: :100:
```

**效果**

🎉 💯

[Emoji 大全](https://www.emojiall.com/zh-hans/)

### 目录

**写法**

```md
[[toc]]
```

**效果**

:::details[查看当前页目录]

- [基础功能](#基础功能)
  - [基本配置](#基本配置)
  - [标题锚](#标题锚)
  - [图片引用](#图片引用)
  - [图片懒加载](#图片懒加载)
  - [链接](#链接)
  - [视频](#视频)
  - [表格](#表格)
  - [Emoji](#emoji)
  - [目录](#目录)
  - [折叠语法](#折叠语法)
- [容器](#容器)
  - [基础使用](#基础使用)
  - [GitHub 风格警报](#github-风格警报)
  - [Badge 组件](#badge-组件)
- [代码块](#代码块)
  - [语法突出](#语法突出)
  - [行高亮](#行高亮)
  - [聚焦代码](#聚焦代码)
  - [增减差异](#增减差异)
  - [错误和警告](#错误和警告)
  - [行号显示](#行号显示)
  - [代码组](#代码组)
  - [导入代码](#导入代码)
  - [代码块嵌套](#代码块嵌套)
  - [代码块带标题](#代码块带标题)
- [团队页面](#团队页面)
  - [页面中显示](#页面中显示)
  - [创建完整页面](#创建完整页面)
  - [合作伙伴](#合作伙伴)
  - [组件显示成员](#组件显示成员)

:::

默认显示二、三级标题。如果也想显示一级标题，可以在 `config.ts` 中设置 [mdit-vue/plugin-toc 的 level 选项](https://github.com/mdit-vue/mdit-vue/tree/main/packages/plugin-toc#level)。

```ts {4-5}
export default defineConfig({
  // Markdown 配置
  markdown: {
    // toc显示1-6级标题
    toc: {level: [1,2,3,4,5,6]},
  }
})
```

### 折叠语法

**写法**

```md
<details>
  <summary>点我展开</summary>
  HTML 原生折叠示例。VitePress 也支持容器折叠语法。
</details>
```

**效果**

:::details[点我展开]
HTML 原生折叠示例。VitePress 也支持容器折叠语法。
:::

## 容器

### 基础使用

容器可以通过其类型、标题和内容来定义

**写法**

```md
::: info
这是一条info，自定义格式：info+空格+自定义文字
:::

::: tip 提示
这是一个提示，自定义格式：tip+空格+自定义文字
:::

::: warning 警告
这是一条警告，自定义格式：warning+空格+自定义文字
:::

::: danger 危险
这是一个危险警告，自定义格式：danger+空格+自定义文字
:::

::: details 点我查看
这是一条详情，自定义格式：details+空格+自定义文字
:::
```

**效果**

:::note[信息]
这是一条info，自定义格式：info+空格+自定义文字
:::

:::tip[提示]
这是一个提示，自定义格式：tip+空格+自定义文字
:::

:::caution[警告]
这是一条警告，自定义格式：warning+空格+自定义文字
:::

:::danger[危险]
这是一个危险警告，自定义格式：danger+空格+自定义文字
:::

:::details[点我查看]

这是一条详情，自定义格式：details+空格+自定义文字

还可以加入代码块

```md
Hello, VitePress!
```

:::

> 提示框颜色可以自行修改，参考[样式美化 · 容器颜色](https://vitepress.yiov.top/style.html#%E5%AE%B9%E5%99%A8%E9%A2%9C%E8%89%B2)。

:::details[不喜欢添加在后面，可以直接在配置中自定义标题]

```ts {4-12}
// .vitepress/config.mts
export default defineConfig({

  markdown: {
    container: {
      tipLabel: '提示',
      warningLabel: '警告',
      dangerLabel: '危险',
      infoLabel: '信息',
      detailsLabel: '详细信息'
    }
  }

})
```

:::

### GitHub 风格警报

你也可以使用 [GitHub 风格的警报](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts)，只是书写方式不同，使用上是一样的

**写法**

```md
> [!NOTE] 重要
> 强调用户在快速浏览文档时也不应忽略的重要信息。

> [!TIP]
> 有助于用户更顺利达成目标的建议性信息。

> [!IMPORTANT]
> 对用户达成目标至关重要的信息。

> [!WARNING]
> 因为可能存在风险，所以需要用户立即关注的关键内容。

> [!CAUTION]
> 行为可能带来的负面影响。
```

**效果**

:::note[提醒]
强调用户在快速浏览文档时也不应忽略的重要信息。
:::

:::tip[建议]
有助于用户更顺利达成目标的建议性信息。
:::

:::note[重要]
对用户达成目标至关重要的信息。
:::

:::caution[警告]
因为可能存在风险，所以需要用户立即关注的关键内容。
:::

:::danger[注意]
行为可能带来的负面影响。
:::

:::details[如果你是 Typora 的用户，可以参考这段配置]

[Aurorxa](https://github.com/Aurorxa) 提供的示例会替换整段 HTML 里的英文标识，包含正文与代码示例。使用前请检查是否有误替换。

```ts {4-25}
// .vitepress/config.mts
export default defineConfig({

  markdown: {
    config: (md) => {
      // 创建 markdown-it 插件
      md.use((md) => {
        const defaultRender = md.render
        md.render = function (...args) {

          // 调用原始渲染
          let defaultContent = defaultRender.apply(md, args)
          // 替换内容
          defaultContent = defaultContent
                .replace(/NOTE/g, '提醒')
                .replace(/TIP/g, '建议')
                .replace(/IMPORTANT/g, '重要')
                .replace(/WARNING/g, '警告')
                .replace(/CAUTION/g, '注意')
          // 返回渲染的内容
          return defaultContent
        }
      })
    }
  },

})
```

:::

### Badge 组件

徽章可让您向标题添加状态

**写法**

```md
* VitePress <Badge type="info" text="default" />
* VitePress <Badge type="tip" text="^1.9.0" />
* VitePress <Badge type="warning" text="beta" />
* VitePress <Badge type="danger" text="caution" />
```

**效果**

- VitePress `default`
- VitePress `^1.9.0`
- VitePress `beta`
- VitePress `caution`

你也可以自定义 `children`

**写法**

```md
* VitePress <Badge type="info">custom element</Badge>
```

**效果**

- VitePress `custom element`

您可以通过覆盖 css 变量来自定义徽章的 `background-color`

**默认值**

:::details[点击查看 CSS 变量]

可以把变量值替换成颜色代码。

例如：`--vp-badge-info-border: #ffffff;`

```css
:root {
  --vp-badge-info-border: transparent;
  --vp-badge-info-text: var(--vp-c-text-2);
  --vp-badge-info-bg: var(--vp-c-default-soft);

  --vp-badge-tip-border: transparent;
  --vp-badge-tip-text: var(--vp-c-tip-1);
  --vp-badge-tip-bg: var(--vp-c-tip-soft);

  --vp-badge-warning-border: transparent;
  --vp-badge-warning-text: var(--vp-c-warning-1);
  --vp-badge-warning-bg: var(--vp-c-warning-soft);

  --vp-badge-danger-border: transparent;
  --vp-badge-danger-text: var(--vp-c-danger-1);
  --vp-badge-danger-bg: var(--vp-c-danger-soft);
}
```

:::

## 代码块

代码块基本用法，就是上下三个反引号

**写法**

````md
```md
中间写代码内容
```
````

常用的语言标记还有 `ts`、`js`、`yaml`、`sh`。要给代码块添加窗口圆点，可以参考[代码块样式](https://vitepress.yiov.top/style.html#代码块)。

### 语法突出

VitePress 使用 [Shiki](https://shiki.matsu.io/) 高亮代码。在开头的三个反引号后标注编程语言，渲染后会在代码块右上方显示语言名称。

**写法**

````md
```ts
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```
````

````md
```html
<ul>
  <li v-for="todo in todos" :key="todo.id">
    {{ todo.text }}
  </li>
</ul>
```
````

**效果**

```ts
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

```html
<ul>
  <li v-for="todo in todos" :key="todo.id">
    {{ todo.text }}
  </li>
</ul>
```

### 行高亮

比如我要第2-3行和第5行显示，连续行用 `-` ，不连续行用 `,`

**写法**

````md
```ts{2-3,5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```
````

**效果**

```ts {2-3,5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

也可以使用 `// [!code highlight]`

**写法**

````md
```ts
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程", // [!code highlight]
})
```
````

**效果**

```ts {4}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
})
```

也可以通过 `// [!code highlight:<lines>]` 连续行号

**写法**

````md
```ts
export default defineConfig({
  lang: 'zh-CN', // [!code highlight:3]
  title: "VitePress",
  description: "我的 VitePress 文档教程",
})
```
````

**效果**

```ts {2-4}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
})
```

### 聚焦代码

在某一行后添加 `// [!code focus]` 注释会聚焦该行，并模糊代码的其他部分

**写法**

````md
```ts{4}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程", // [!code focus]
  titleTemplate: '另起标题覆盖title' ,
})
```
````

**效果**

```ts {4}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

如果你要聚焦连续多行，可以使用 `// [!code focus:<lines>]`

:::tip[说明]
数字表示从当前行开始要聚焦的行数，包括当前行。

分散的行，请单独添加使用
:::

**写法**

````md
```ts{2-5}
export default defineConfig({
  lang: 'zh-CN', // [!code focus:4]
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```
````

**效果**

```ts {2-5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

### 增减差异

在某一行上添加 `// [!code --]` 或 `// [!code ++]` 注释将创建该行的差异，同时保留代码块的颜色

**写法**

````md
```ts{4-5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程", // [!code --]
  description: "更详细的 VitePress 中文文档教程", // [!code ++]
  titleTemplate: '另起标题覆盖title' ,
})
```
````

**效果**

```ts del={4} ins={5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  description: "更详细的 VitePress 中文文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

### 错误和警告

在某一行上添加 `// [!code warning]` 或 `// [!code error]` 注释会相应地为其着色

**写法**

````md
```ts{4-5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程", // [!code error]
  description: "更详细的 VitePress 中文文档教程", // [!code warning]
  titleTemplate: '另起标题覆盖title' ,
})
```
````

**效果**

```ts del={4} mark={5}
export default defineConfig({
  lang: 'zh-CN',
  title: "VitePress",
  description: "我的 VitePress 文档教程",
  description: "更详细的 VitePress 中文文档教程",
  titleTemplate: '另起标题覆盖title' ,
})
```

### 行号显示

```ts {2-6} showLineNumbers
export default defineConfig({
  //markdown配置
  markdown: {
    //行号显示
    lineNumbers: true, //false关闭
  },
})
```

如果你在某个代码块不想使用，可以通过 `ts:no-line-numbers` 来临时关闭

**写法**

````
```ts:no-line-numbers
无行号演示
```
````

**效果**

```text showLineNumbers=false
无行号演示
```

### 代码组

用 `code-group` 包裹多个代码块。

```
::: code-group
:::
```

**写法**

````md
::: code-group

```sh [pnpm]
#查询pnpm版本
pnpm -v
```

```sh [yarn]
#查询yarn版本
yarn -v
```

:::
````

**效果**

VitePress 会把这两组命令显示为选项卡。需要窗口圆点时，参考[代码组样式](https://vitepress.yiov.top/style.html#代码组)。

:::details[pnpm]{open}

```sh title="pnpm"
# 查询 pnpm 版本
pnpm -v
```

:::

:::details[yarn]

```sh title="yarn"
# 查询 yarn 版本
yarn -v
```

:::

### 导入代码

要输出准确的文件路径，可以指定代码的片段和高亮部分

导入片段，我们需要对原文件进行注释 `// #region` 和 `// #endregion`

:::caution[注意]
开始和结束都要有，后面的字必须是字母，不能汉字!

可以自定义，比如示例中的 `fav`
:::

**原文件示例**

```ts {1,5}
// #region fav
  head: [
    ['link',{ rel: 'icon', href: '/logo.png'}],
  ],
  // #endregion fav
```

**写法**

:::tip[说明]
{} 大括号中是高亮的行号
:::

```md
<!-- 绝对路径 二选一-->
<<< @/.vitepress/config.mts#fav{2}

<!-- 相对路径 二选一-->
<<< ./.vitepress/config.mts#fav{2}
```

### 代码块嵌套

比如我们想展示代码块的写法，但是反引号已经用了

用四个反引号包住三个反引号的代码块。外层的反引号数量要多于内层，参考 [Markdown 代码块嵌套](https://yiov.top/computer/markdown.html#%E4%BB%A3%E7%A0%81%E5%9D%97%E5%B5%8C%E5%A5%97)。

**写法**

`````md
````
```
pnpm run docs:dev
```
````
`````

**效果**

````sh
```
pnpm run docs:dev
```
````

### 代码块带标题

**写法**

````md
```c [HelloWorld.c]
#include <stdio.h>

int main(){

  printf("Hello World !!!");

  return 0;
}

```
````

**效果**

```c title="HelloWorld.c"
#include <stdio.h>

int main(){

  printf("Hello World !!!");

  return 0;
}

```

详细配置见[样式美化 · 代码块带标题](https://vitepress.yiov.top/style.html#代码块带标题)。

## 团队页面

使用从 `vitepress/theme` 公开的 `<VPTeamMembers>` 组件在任何页面上显示团队成员列表

### 页面中显示

输入：

```md
<script setup>
import { VPTeamMembers } from 'vitepress/theme'

const members = [
  {
    avatar: 'https://www.github.com/yyx990803.png',
    name: 'Evan You',
    title: 'Creator',
    links: [
      { icon: 'github', link: 'https://github.com/yyx990803' },
      { icon: 'twitter', link: 'https://twitter.com/youyuxi' }
    ]
  },
  {
    avatar: 'https://www.github.com/kiaking.png',
    name: 'Kia King Ishii',
    title: 'Developer',
    links: [
      { icon: 'github', link: 'https://github.com/kiaking' },
      { icon: 'twitter', link: 'https://twitter.com/KiaKing85' }
    ]
  },
]
</script>

### Our Team

Say hello to our awesome team.

<VPTeamMembers size="medium" :members="members" />
```

**效果**

:::tip[说明]
尺寸大小有2个，`small` 和 `medium`

看自己喜好吧，文档中一般是small
:::

#### 成员示例

| 成员 | 角色 | 个人主页 |
| --- | --- | --- |
| Evan You | Creator | [GitHub](https://github.com/yyx990803) · [Twitter](https://twitter.com/youyuxi) |
| Kia King Ishii | Developer | [GitHub](https://github.com/kiaking) · [Twitter](https://twitter.com/KiaKing85) |

### 创建完整页面

也可以像创建自定义首页一样，给团队单独做一个页面。

:::tip[说明]
要创建团队页面，首先创建一个新的 `md` 文件。 文件名并不重要，但这里我们将其命名为 `team.md`
:::

在文件开头的 frontmatter 中设置 `layout: page`，然后使用 `VPTeamPage` 组件构建页面结构。

**写法**

```md {2,36,39-40,44}
---
layout: page
---
<script setup>
import {
  VPTeamPage,
  VPTeamPageTitle,
  VPTeamMembers,
} from 'vitepress/theme'

const members = [
  {
    avatar: 'https://www.github.com/yyx990803.png',
    name: 'Evan You',
    title: 'Creator',
    links: [
      { icon: 'github', link: 'https://github.com/yyx990803' },
      { icon: 'twitter', link: 'https://twitter.com/youyuxi' }
    ],
  },
  {
    avatar: 'https://www.github.com/kiaking.png',
    name: 'Kia King Ishii',
    title: 'Developer',
    links: [
      { icon: 'github', link: 'https://github.com/kiaking' },
      { icon: 'twitter', link: 'https://twitter.com/KiaKing85' },
    ],
  },
]
</script>

<VPTeamPage>
  <VPTeamPageTitle>
    <template #title>
      Our Team
    </template>
    <template #lead>
      The development of VitePress is guided by an international
      team, some of whom have chosen to be featured below.
    </template>
  </VPTeamPageTitle>
  <VPTeamMembers :members="members" />
</VPTeamPage>
```

**效果**

:::tip[说明]
`<VPTeamPageTitle>` 通过 `#title` 和 `#lead` 插槽显示一级标题和团队简介。

`<VPTeamMembers>` 使用上面的成员数据展示成员列表。
:::

[查看团队成员示例](#成员示例)

### 合作伙伴

**写法**

```md
---
layout: page
---
<script setup>
import {
  VPTeamPage,
  VPTeamPageTitle,
  VPTeamMembers,
  VPTeamPageSection,
} from 'vitepress/theme'

const coreMembers = [
  {
    avatar: 'https://www.github.com/yyx990803.png',
    name: 'Evan You',
    title: 'Creator',
    links: [
      { icon: 'github', link: 'https://github.com/yyx990803' },
      { icon: 'twitter', link: 'https://twitter.com/youyuxi' }
    ],
  },
  {
    avatar: 'https://www.github.com/kiaking.png',
    name: 'Kia King Ishii',
    title: 'Developer',
    links: [
      { icon: 'github', link: 'https://github.com/kiaking' },
      { icon: 'twitter', link: 'https://twitter.com/KiaKing85' },
    ],
  },
]

const partners = [
  {
    avatar: 'https://www.github.com/yyx990803.png',
    name: 'Evan You',
    title: 'Creator',
    links: [
      { icon: 'github', link: 'https://github.com/yyx990803' },
      { icon: 'twitter', link: 'https://twitter.com/youyuxi' }
    ],
  },
  {
    avatar: 'https://www.github.com/kiaking.png',
    name: 'Kia King Ishii',
    title: 'Developer',
    links: [
      { icon: 'github', link: 'https://github.com/kiaking' },
      { icon: 'twitter', link: 'https://twitter.com/KiaKing85' },
    ],
  },
]
</script>

<VPTeamPage>
  <VPTeamPageTitle>
    <template #title>Our Team</template>
    <template #lead>
    The development of VitePress is guided by an international
    team, some of whom have chosen to be featured below.
    </template>
  </VPTeamPageTitle>
  <VPTeamMembers size="medium" :members="coreMembers" />
  <VPTeamPageSection>
    <template #title>Partners</template>
    <template #lead>
    This is our partner.
    </template>
    <template #members>
      <VPTeamMembers size="small" :members="partners" />
    </template>
  </VPTeamPageSection>
</VPTeamPage>
```

**效果**

[查看团队成员示例](#成员示例)

### 组件显示成员

:::tip[说明]
成员较多时，建议把名单放在单独的数组里，便于维护。
:::

如果没有在 `coreMembers` 或 `partners` 数组里配置成员，也可以在 `<VPTeamMembers>` 上直接设置 `:members`。

```md
<VPTeamMembers
  size="medium"
  :members="[
    {
    avatar: 'https://www.github.com/yyx990803.png',
    name: 'Evan You',
    title: 'Creator',
    links: [
      { icon: 'github', link: 'https://github.com/yyx990803' },
      { icon: 'twitter', link: 'https://twitter.com/youyuxi' }
    ],
  },
  {
    avatar: 'https://www.github.com/kiaking.png',
    name: 'Kia King Ishii',
    title: 'Developer',
    links: [
      { icon: 'github', link: 'https://github.com/kiaking' },
      { icon: 'twitter', link: 'https://twitter.com/KiaKing85' },
    ],
  },
    ]"
/>

```
