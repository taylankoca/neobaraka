import type { ChangeEvent } from 'react';

const KEEP_RE =
  /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$|https?:\/\/[^\s<>"'`\]]+/gi;

export function lowerEntry(input: string): string {
  const re = new RegExp(KEEP_RE.source, KEEP_RE.flags);
  let out = '';
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(input))) {
    if (!match[0]) {
      re.lastIndex += 1;
      continue;
    }
    out += input.slice(last, match.index).toLocaleLowerCase('tr-TR');
    out += match[0];
    last = match.index + match[0].length;
  }
  out += input.slice(last).toLocaleLowerCase('tr-TR');
  return out;
}

export function onEntryInput(set: (value: string) => void) {
  return (event: ChangeEvent<HTMLTextAreaElement>) => {
    const el = event.target;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? start;
    set(lowerEntry(el.value));
    requestAnimationFrame(() => {
      if (document.activeElement === el) el.setSelectionRange(start, end);
    });
  };
}
