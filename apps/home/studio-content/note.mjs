import { parse } from 'yaml';

export const validSlug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value) &&
  !['readme', 'index', 'template'].includes(value);
export const imageKey = name => name.normalize('NFC').toLowerCase();
export const validName = name => typeof name === 'string' && name.length <= 180 &&
  !/[\\/<>\x00-\x1f]/.test(name) && /\.(png|jpe?g|webp)$/i.test(name);

export function readNote(raw) {
  if (typeof raw !== 'string' || raw.length > 500000) throw new Error('Markdown 超过 50 万字符。');
  const source = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!source.startsWith('---')) return { data: {}, body: source.trim() };
  const match = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(source);
  if (!match || match.index !== 0) throw new Error('只支持用 --- 包围的 YAML 属性。');
  let data;
  try { data = parse(match[1], { maxAliasCount: 0, logLevel: 'error' }) ?? {}; }
  catch { throw new Error('请检查文章顶部的 YAML 格式，不能包含别名或重复字段。'); }
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('文章属性应为键值对。');
  return { data, body: source.slice(match[0].length).trim() };
}

// Imported files never determine an edit destination or carry over unknown private metadata.
export function parseNote(raw, filename = '', kind) {
  const { data, body } = readNote(raw);
  const s = key => typeof data[key] === 'string' ? data[key].trim() : '';
  const stem = filename.split('/').at(-1).replace(/\.md$/i, '');
  const slug = validSlug(s('slug')) ? s('slug') : stem.toLowerCase();
  const dates = { blog: 'date', knowledge: 'updated', info: 'added' };
  const date = s(dates[kind]) || s('date') || s('added') || s('updated') || s('created') || s('captured');
  return {
    title: s('title') || body.match(/^#\s+(.+)$/m)?.[1] || stem,
    slug: validSlug(slug) ? slug : '', description: s('description') || s('summary'),
    category: s('category') || s('type'), topic: s('topic'), url: s('url') || s('source'),
    tags: Array.isArray(data.tags) ? data.tags.filter(t => typeof t === 'string') : s('tags').split(/[,，]/).filter(Boolean),
    order: Number.isInteger(data.order) ? data.order : 100, body,
    date: date.slice(0, 10), secondaryDate: (kind === 'blog' ? s('updated') : s('created')).slice(0, 10),
  };
}
