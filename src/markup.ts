export type MarkupToken =
  | { kind: 'text'; value: string }
  | { kind: 'bkz'; title: string }
  | { kind: 'smart'; title: string }
  | { kind: 'star'; title: string }
  | { kind: 'math'; tex: string; display: boolean };

const MARKUP_RE =
  /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$|\(bkz:\s*\*([^)]+?)\)|\(\*([^)]+?)\)|\(bkz:\s*([^)]+?)\)|`([^`]+?)`/gi;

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
    else if (match[5] != null) tokens.push({ kind: 'star', title: match[5].trim() });
    else if (match[6] != null) tokens.push({ kind: 'star', title: match[6].trim() });
    else if (match[7] != null) tokens.push({ kind: 'bkz', title: match[7].trim() });
    else if (match[8] != null) tokens.push({ kind: 'smart', title: match[8].trim() });
    last = match.index + match[0].length;
  }
  if (last < input.length) tokens.push({ kind: 'text', value: input.slice(last) });
  return tokens.filter((t) => t.kind !== 'text' || t.value !== '');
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
