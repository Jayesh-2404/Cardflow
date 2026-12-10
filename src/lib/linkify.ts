export interface Segment {
  text: string;
  href?: string;
}

const URL_RE = /https?:\/\/[^\s<>"'`]+/g;
/** Punctuation that ends a sentence rather than the URL. */
const TRAILING = /[.,;:!?)\]}]+$/;

/**
 * Split free text into plain and link segments, so the UI can render URLs as
 * links without a markdown parser. Trailing punctuation stays in the text.
 */
export function splitLinks(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    const trail = match[0].match(TRAILING)?.[0] ?? '';
    const url = match[0].slice(0, match[0].length - trail.length);
    if (start > last) out.push({ text: text.slice(last, start) });
    if (url) out.push({ text: url, href: url });
    if (trail) out.push({ text: trail });
    last = start + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
