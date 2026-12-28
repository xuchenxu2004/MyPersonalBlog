import { imageKey, validName } from './note.mjs';
import { imageMarkup, mapOutsideCode } from './markup.mjs';
export { parseNote } from './note.mjs';

const MiB = 1024 * 1024;

async function encode(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const ascii = (offset, length) => String.fromCharCode(...bytes.subarray(offset, offset + length));
  const png = ascii(1, 3) === 'PNG', webp = ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP';
  if (!png && !webp && !(bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255))
    throw new Error('图片格式不支持，请使用 PNG、JPEG 或 WebP 静图。');
  if (png || webp) {
    for (let i = png ? 8 : 12; i + 8 <= bytes.length;) {
      const type = ascii(i + (png ? 4 : 0), 4);
      if (type === 'acTL' || type === 'ANIM' || type === 'ANMF') throw new Error('动图请使用 Mac 本机版处理。');
      const length = view.getUint32(i + (png ? 0 : 4), webp);
      i += length + (png ? 12 : 8 + length % 2);
    }
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    if (bitmap.width * bitmap.height > 60000000) throw new Error('图片像素过多，请先缩小尺寸。');
    const ratio = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/webp', 0.85);
    if (!url.startsWith('data:image/webp;base64,')) throw new Error('当前浏览器无法导出 WebP，请使用 Chrome。');
    return url.split(',')[1];
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

export async function prepareImages(body, files) {
  const selected = Array.from(files);
  if (selected.length > 8 || selected.some(f => f.size > 15 * MiB) || selected.reduce((n,f) => n + f.size, 0) > 32 * MiB)
    throw new Error('最多 8 张图片，单张不超过 15 MB，合计不超过 32 MB。');
  const used = new Set(), names = new Set(), images = [];
  mapOutsideCode(body, segment => {
    for (const [,wiki,,ref] of segment.matchAll(imageMarkup)) {
      let path = (wiki?.split('|')[0] || ref).trim().replace(/^<|>$/g, '');
      try { path = decodeURIComponent(path); } catch {}
      if (!/^(?:\/|[a-z]+:)/i.test(path)) used.add(imageKey(path.split('/').at(-1)));
    }
    return segment;
  });
  let total = 0;
  for (const file of selected) {
    const key = imageKey(file.name);
    if (!validName(file.name) || names.has(key)) throw new Error('请检查图片格式或重名文件。');
    if (!used.has(key)) throw new Error('请在正文中引用图片或将它移除：' + file.name);
    names.add(key);
    const base64 = await encode(file);
    total += base64.length;
    if (total > Math.ceil(4 * MiB / 3) * 4) throw new Error('压缩后配图超过 4 MB，请先缩小图片。');
    images.push({name:file.name, base64});
  }
  return {body, images};
}
