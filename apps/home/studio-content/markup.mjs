export function mapOutsideCode(body, transform) {
  let fence = null;
  return body.split('\n').map(line => {
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = { char: marker[1][0], length: marker[1].length };
      else if (marker[1][0] === fence.char && marker[1].length >= fence.length && /^\s{0,3}(?:`{3,}|~{3,})\s*$/.test(line)) fence = null;
      return line;
    }
    if (fence || /^ {4}|^\t/.test(line)) return line;
    // Preserve normal inline code spans; other text is subject to checks.
    return line.split(/(`+[^`]*`+)/g).map((segment, i) => i % 2 ? segment : transform(segment)).join('');
  }).join('\n');
}

export const imageMarkup = /!\[\[([^\]\n]+)\]\]|!\[([^\]\n]*)\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g;

// A revision may keep an authored diagram verbatim. Do not accept SVG uploads,
// new references, or examples copied out of code blocks as existing assets.
export function savedDiagrams(previousBody) {
  const diagrams = new Map();
  if (!previousBody.includes('.svg')) return diagrams;
  mapOutsideCode(previousBody, segment => {
    for (const [markup, , , path] of segment.matchAll(imageMarkup)) {
      if (path && /^\/(?:images|media)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.svg$/.test(path)) {
        diagrams.set(markup, (diagrams.get(markup) || 0) + 1);
      }
    }
    return segment;
  });
  return diagrams;
}

export function publicMarkdown(body, title, kind) {
  if (kind === 'knowledge') {
    // The knowledge site expects a real Markdown H1; align an existing first H1 with metadata.
    const first = body.match(/^\s*#\s+[^\n]+\n?/);
    const heading = title.replace(/[\\`*_#\[\]]/g, char => '\\' + char).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
    return first ? '# ' + heading + '\n\n' + body.slice(first[0].length).trimStart() : '# ' + heading + '\n\n' + body;
  }
  // The Astro article layout renders the H1 from frontmatter.
  return body.replace(/^\s*#\s+[^\n]+\n?/, '').trimStart();
}
