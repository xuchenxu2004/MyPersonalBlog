export const quickLinks = [
	{
		title: "官方网站",
		links: [
			["Vitepress中文站", "https://vitepress.dev/zh"],
			["Vue.js 官方网站", "https://cn.vuejs.org/"],
			[
				"Obsidian 官方网站",
				"https://publish.obsidian.md/help-zh/%E7%94%B1%E6%AD%A4%E5%BC%80%E5%A7%8B",
			],
		],
	},
	{
		title: "搭建参考",
		links: [
			["Vitepress中文教程", "https://vitepress.yiov.top/"],
			["Vitepress Theme Teek 文档网站", "https://vp.teek.top/"],
			["Vitepress Theme Teek 案例分享", "https://vp.teek.top/resources/case.html"],
		],
	},
	{
		title: "前端学习路径",
		links: [["现代前端开发学习路线", "https://front-talk.com/roadmap"]],
	},
	{
		title: "博客链接",
		links: [
			["Goat_Yang的文档网站", "https://goatyang.com/"],
			["伊奥's 教程集", "http://yiov.top/"],
			["Hyde Blog", "https://teek.seasir.top/"],
			["茂茂物语", "https://notes.fe-mm.com/"],
			["AlbertZhang的文档网站", "https://docs.bugdesigner.cn/"],
			["正心全栈编程的文档网站", "https://docs.zhengxinonly.com/"],
			["One Blog 的文档网站", "https://onedayxyy.cn/"],
			["茂茂前端导航模版", "https://fe-nav.netlify.app/"],
		],
	},
	{
		title: "其他搭建",
		links: [["Teek Design Vue3", "https://vue3-design-docs.teek.top/"]],
	},
	{
		title: "插件网站",
		links: [["Vitepress Plugin Group Icons", "https://vp.yuy1n.io/"]],
	},
] satisfies { title: string; links: [name: string, href: string][] }[];
