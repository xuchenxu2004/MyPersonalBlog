import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import { localFontsReady } from './scripts/prepare-fonts.mjs';

export default defineConfig({
  output: 'static',
  site: process.env.PUBLIC_HOME_URL || 'https://xuchenxu2004.com',
  integrations: [vue()],
  vite: { define: { 'import.meta.env.HAS_LOCAL_FONTS': JSON.stringify(await localFontsReady()) } },
  i18n: {
    locales: ['zh-CN', 'en'],
    defaultLocale: 'zh-CN',
    routing: { prefixDefaultLocale: false },
  },
});
