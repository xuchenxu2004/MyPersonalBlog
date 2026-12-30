import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { imageMetadata } from 'astro/assets/utils';
import { ownerName } from '../src/lib/navigation.mjs';

// Keep shared section links stable when the site owner's display name changes.
const reviewAnchors = new Map([
  [`七、与 ${ownerName} 个人站点对比`, '七与-xu-个人站点对比'],
  [`八、对 ${ownerName} 站点的优化建议`, '八对-xu-站点的优化建议'],
]);

// Public images bypass Astro's image component. Reserve their actual aspect ratio
// before the browser downloads them, including diagrams used in long articles.
const media = new URL('../public/media/', import.meta.url);
async function sizeImage(node) {
  try {
    const src = new URL(node.url.slice('/media/'.length), media);
    if (!src.href.startsWith(media.href)) return;
    const { width, height } = await imageMetadata(await readFile(src), node.url);
    node.data ??= {};
    node.data.hProperties = { width, height, ...node.data.hProperties };
  } catch {
    // Keep the original image and alt text. The build audit checks missing files.
    console.warn('无法预先读取图片尺寸', node.url);
  }
}
/** Preserve the old clean URLs for Markdown-to-Markdown relative links. */
export function remarkKnowledgeLinks() {
  return async (tree, file) => {
    const filename = '/' + String(file.path || file.history?.[0] || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const marker = '/src/content/docs/';
    const offset = filename.lastIndexOf(marker);
    const relative = offset < 0 ? '' : filename.slice(offset + marker.length);
    const images = [];
    function visit(node) {
      if (relative === 'topics/engineering/web-development/lave-fun-review.md' && node.type === 'heading' && node.depth === 2) {
        const id = reviewAnchors.get(node.children[0]?.value);
        if (id) {
          node.data ??= {};
          node.data.hProperties = { ...node.data.hProperties, id };
        }
      }
      if (node.type === 'image' && node.url.startsWith('/media/')) images.push(sizeImage(node));
      // Render collapsible Markdown without author-supplied HTML or event attributes.
      if (node.type === 'containerDirective' && node.name === 'details') {
        const label = node.children[0];
        if (label?.data?.directiveLabel && label.children.length) {
          node.data = { hName: 'details', hProperties: { open: Object.hasOwn(node.attributes || {}, 'open') } };
          label.data = { hName: 'summary' };
        }
      }
      if (node.type === 'link' || node.type === 'definition') {
        const value = node.url || '';
        const match = value.match(/^([^?#]+\.md)([?#][\s\S]*)?$/i);
        if (match && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value) && (match[1].startsWith('/') || relative)) {
          const path = posix.resolve('/', posix.dirname(relative), match[1]);
          node.url = path.replace(/\/index\.md$/i, '/').replace(/\.md$/i, '') + (match[2] || '');
        }
      }
      if (Array.isArray(node.children)) node.children.forEach(visit);
    }
    visit(tree);
    await Promise.all(images);
  };
}
