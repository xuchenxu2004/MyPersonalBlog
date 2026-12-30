export const ownerName = 'XUCHENXU2004';
export const knowledgeTitle = ownerName + ' 知识库';

// Shared by the Starlight config and the rendered pages.
export function portalLinks(env, dev = false) {
  return [
    { label: '个人主页', text: '个人介绍与项目入口', link: env.PUBLIC_HOME_URL || (dev ? 'http://127.0.0.1:5173' : 'https://xuchenxu2004.com') },
    { label: '博客', text: '技术实践、生活与项目记录', link: env.PUBLIC_BLOG_URL || (dev ? 'http://127.0.0.1:5175' : 'https://blog.xuchenxu2004.com') },
    { label: '信息库', text: '精选网站、工具与参考资料', link: env.PUBLIC_INFO_URL || (dev ? 'http://127.0.0.1:5176' : 'https://info.xuchenxu2004.com') },
    { label: 'Minecraft Wiki', text: '工业生存指南、模组百科与工程设计', link: env.PUBLIC_MC_URL || 'https://mc.xuchenxu2004.com' },
  ];
}

export const sectionLinks = [
  { label: '首页', link: '/' },
  { label: '文档', link: '/posts/' },
  { label: '分类', link: '/categories/' },
  { label: '归档', link: '/archives/' },
  { label: '标签', link: '/tags/' },
  { label: '关于', link: '/about/' },
];
