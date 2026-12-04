import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { MathJax } from 'better-react-mathjax';
import { parseMarkup } from './markup';

function StarBkz({ title, onOpen }: { title: string; onOpen: (title: string) => void }) {
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <button type="button" className="nb-link" onClick={() => onOpen(title)}>
        {title}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="nb-link font-semibold"
      onClick={() => setOpen(true)}
      aria-label="yıldızlı bakınız"
    >
      *
    </button>
  );
}

export default function EntryBody({
  content,
  onOpenTitle,
  onOpenAttachment,
  onOpenUser,
  className = '',
  prefix,
}: {
  content: string;
  onOpenTitle: (title: string) => void;
  onOpenAttachment?: (n: number) => void;
  onOpenUser?: (username: string) => void;
  className?: string;
  prefix?: string;
}) {
  const tokens = parseMarkup(content || '');
  return (
    <div className={`entry-body whitespace-pre-wrap ${className}`.trim()}>
      {prefix ? <span className="mr-2 text-metu-gray">{prefix}</span> : null}
      {tokens.map((token, i) => {
        if (token.kind === 'text') return <span key={i}>{token.value}</span>;
        if (token.kind === 'link') {
          if (!/^https?:\/\//i.test(token.href)) {
            return <span key={i}>{token.label}</span>;
          }
          return (
            <a
              key={i}
              href={token.href}
              target="_blank"
              rel="noopener noreferrer"
              className="nb-link break-all"
              title="yeni pencerede açılır"
              aria-label={`${token.label}, yeni pencerede açılır`}
            >
              {token.label}
              <ArrowUpRight className="nb-ext" size={13} strokeWidth={2.25} aria-hidden="true" />
            </a>
          );
        }
        if (token.kind === 'mention') {
          return (
            <button
              key={i}
              type="button"
              className="nb-link"
              onClick={() => onOpenUser?.(token.username)}
            >
              @{token.username}
            </button>
          );
        }
        if (token.kind === 'ek') {
          return (
            <button
              key={i}
              type="button"
              className="nb-link"
              title={`ek ${token.n}`}
              onClick={() => onOpenAttachment?.(token.n)}
            >
              (ek: {token.n})
            </button>
          );
        }
        if (token.kind === 'bkz') {
          return (
            <span key={i}>
              (bkz:{' '}
              <button type="button" className="nb-link" onClick={() => onOpenTitle(token.title)}>
                {token.title}
              </button>
              )
            </span>
          );
        }
        if (token.kind === 'smart') {
          return (
            <button key={i} type="button" className="nb-link" onClick={() => onOpenTitle(token.title)}>
              {token.title}
            </button>
          );
        }
        if (token.kind === 'star') {
          return (
            <span key={i}>
              <StarBkz title={token.title} onOpen={onOpenTitle} />
            </span>
          );
        }
        return (
          <MathJax
            key={i}
            dynamic
            inline={!token.display}
            hideUntilTypeset="first"
            className={token.display ? 'nb-math-block' : 'nb-math-inline'}
          >
            {token.display ? `\\[${token.tex}\\]` : `\\(${token.tex}\\)`}
          </MathJax>
        );
      })}
    </div>
  );
}
