export type MarkupToken =
  | { kind: 'text'; value: string }
  | { kind: 'bkz'; title: string }
  | { kind: 'smart'; title: string }
  | { kind: 'star'; title: string }
  | { kind: 'ek'; n: number }
  | { kind: 'math'; tex: string; display: boolean }
  | { kind: 'link'; href: string; label: string }
  | { kind: 'mention'; username: string };

const MARKUP_RE =
  /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$|\(ek:\s*(\d+)\)|\(bkz:\s*\*([^)]+?)\)|\(\*([^)]+?)\)|\(bkz:\s*([^)]+?)\)|`([^`]+?)`/gi;

const LINK_RE =
  /\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"'`\]]+)|(^|[^a-zA-Z0-9._%+-])@([a-zA-Z0-9_]{3,30})\b/gi;

function trimUrl(raw: string): string {
  let url = raw;
  while (/[.,;:!?]+$/.test(url)) url = url.slice(0, -1);
  while (url.endsWith(')') && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) {
    url = url.slice(0, -1);
  }
  return url;
}

function parseInline(text: string): MarkupToken[] {
  const tokens: MarkupToken[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(LINK_RE.source, LINK_RE.flags);
  while ((match = re.exec(text))) {
    if (match.index > last) {
      tokens.push({ kind: 'text', value: text.slice(last, match.index) });
    }
    if (match[1] != null && match[2] != null) {
      tokens.push({ kind: 'link', href: match[2], label: match[1].trim() });
    } else if (match[3] != null) {
      const href = trimUrl(match[3]);
      const extra = match[3].slice(href.length);
      tokens.push({ kind: 'link', href, label: href });
      if (extra) tokens.push({ kind: 'text', value: extra });
    } else if (match[5] != null) {
      if (match[4]) tokens.push({ kind: 'text', value: match[4] });
      tokens.push({ kind: 'mention', username: match[5].toLowerCase() });
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ kind: 'text', value: text.slice(last) });
  return tokens.filter((t) => t.kind !== 'text' || t.value !== '');
}

export function parseMarkup(input: string): MarkupToken[] {
  const tokens: MarkupToken[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(MARKUP_RE.source, MARKUP_RE.flags);
  while ((match = re.exec(input))) {
    if (match.index > last) {
      tokens.push({ kind: 'text', value: input.slice(last, match.index) });
    }
    if (match[1] != null) tokens.push({ kind: 'math', tex: match[1].trim(), display: true });
    else if (match[2] != null) tokens.push({ kind: 'math', tex: match[2].trim(), display: true });
    else if (match[3] != null) tokens.push({ kind: 'math', tex: match[3].trim(), display: false });
    else if (match[4] != null) tokens.push({ kind: 'math', tex: match[4].trim(), display: false });
    else if (match[5] != null) tokens.push({ kind: 'ek', n: parseInt(match[5], 10) });
    else if (match[6] != null) tokens.push({ kind: 'star', title: match[6].trim() });
    else if (match[7] != null) tokens.push({ kind: 'star', title: match[7].trim() });
    else if (match[8] != null) tokens.push({ kind: 'bkz', title: match[8].trim() });
    else if (match[9] != null) tokens.push({ kind: 'smart', title: match[9].trim() });
    last = match.index + match[0].length;
  }
  if (last < input.length) tokens.push({ kind: 'text', value: input.slice(last) });
  return tokens.flatMap((token) => (token.kind === 'text' ? parseInline(token.value) : [token]));
}

export function insertSnippet(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
): { next: string; cursor: number } {
  const from = Math.max(0, Math.min(start, value.length));
  const to = Math.max(from, Math.min(end, value.length));
  const selected = value.slice(from, to);
  const next = value.slice(0, from) + before + selected + after + value.slice(to);
  const cursor = selected
    ? from + before.length + selected.length + after.length
    : from + before.length;
  return { next, cursor };
}

export function insertText(
  value: string,
  start: number,
  end: number,
  text: string,
): { next: string; cursor: number } {
  const from = Math.max(0, Math.min(start, value.length));
  const to = Math.max(from, Math.min(end, value.length));
  const next = value.slice(0, from) + text + value.slice(to);
  return { next, cursor: from + text.length };
}
