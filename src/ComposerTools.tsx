import { RefObject, useState } from 'react';
import { createPortal } from 'react-dom';
import { MathJax } from 'better-react-mathjax';
import { insertSnippet, insertText } from './markup';

type Props = {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  ekCount?: number;
  onOpenEk?: () => void;
};

const MATH_CHIPS: { label: string; snippet: string; cursor?: number }[] = [
  { label: 'kesir', snippet: '\\frac{}{}', cursor: 6 },
  { label: 'kök', snippet: '\\sqrt{}', cursor: 6 },
  { label: 'üs', snippet: '^{}', cursor: 2 },
  { label: 'indis', snippet: '_{}', cursor: 2 },
  { label: 'toplam', snippet: '\\sum_{}^{}', cursor: 7 },
  { label: 'integral', snippet: '\\int_{}^{}', cursor: 7 },
  { label: 'limit', snippet: '\\lim_{}', cursor: 6 },
  { label: 'α', snippet: '\\alpha' },
  { label: 'β', snippet: '\\beta' },
  { label: 'π', snippet: '\\pi' },
  { label: '∞', snippet: '\\infty' },
  { label: '±', snippet: '\\pm' },
  { label: '≠', snippet: '\\neq' },
  { label: '≤', snippet: '\\leq' },
  { label: '→', snippet: '\\rightarrow' },
];

function applyToTextarea(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (value: string) => void,
  before: string,
  after: string,
) {
  const el = textareaRef.current;
  const start = el?.selectionStart ?? value.length;
  const end = el?.selectionEnd ?? value.length;
  const { next, cursor } = insertSnippet(value, start, end, before, after);
  onChange(next);
  requestAnimationFrame(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(cursor, cursor);
  });
}

export function insertAtCaret(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (value: string) => void,
  text: string,
) {
  const el = textareaRef.current;
  const start = el?.selectionStart ?? value.length;
  const end = el?.selectionEnd ?? value.length;
  const { next, cursor } = insertText(value, start, end, text);
  onChange(next);
  requestAnimationFrame(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(cursor, cursor);
  });
}

export default function ComposerTools({ textareaRef, value, onChange, ekCount = 0, onOpenEk }: Props) {
  const [mathOpen, setMathOpen] = useState(false);
  const [latex, setLatex] = useState('');
  const [display, setDisplay] = useState(true);

  const insertWrap = (before: string, after: string) => {
    applyToTextarea(textareaRef, value, onChange, before, after);
  };

  const insertEk = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end).trim();
    const n = /^\d+$/.test(selected) ? selected : String(Math.max(1, ekCount || 1));
    insertAtCaret(textareaRef, value, onChange, `(ek: ${n})`);
  };

  const insertChip = (snippet: string, cursorOffset?: number) => {
    const pos = latex.length;
    const next = latex + snippet;
    setLatex(next);
    const cursor = pos + (cursorOffset ?? snippet.length);
    requestAnimationFrame(() => {
      const box = document.getElementById('nb-math-latex') as HTMLTextAreaElement | null;
      if (!box) return;
      box.focus();
      box.setSelectionRange(cursor, cursor);
    });
  };

  const insertMath = () => {
    const tex = latex.trim();
    if (!tex) return;
    const wrapped = display ? `\\[${tex}\\]` : `\\(${tex}\\)`;
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const pad = display && start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const { next, cursor } = insertSnippet(value, start, end, pad + wrapped, display ? '\n' : '');
    onChange(next);
    setMathOpen(false);
    setLatex('');
    requestAnimationFrame(() => {
      const box = textareaRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <>
      <div className="nb-tools">
        <button type="button" title="bakınız: (bkz: başlık)" onClick={() => insertWrap('(bkz: ', ')')}>
          bkz
        </button>
        <button type="button" title="akıllı bakınız: `başlık`" onClick={() => insertWrap('`', '`')}>
          akıllı
        </button>
        <button type="button" title="yıldızlı bakınız: (*başlık)" onClick={() => insertWrap('(*', ')')}>
          *bkz
        </button>
        <button
          type="button"
          title="ekler: dosya veya bağlantı"
          onClick={() => (onOpenEk ? onOpenEk() : insertEk())}
        >
          ek
        </button>
        <button
          type="button"
          title="bağlantı: [isim](https://…)"
          onClick={() => {
            const el = textareaRef.current;
            const start = el?.selectionStart ?? value.length;
            const end = el?.selectionEnd ?? value.length;
            const selected = value.slice(start, end);
            if (selected) {
              const wrapped = `[${selected}](https://)`;
              const next = value.slice(0, start) + wrapped + value.slice(end);
              onChange(next);
              requestAnimationFrame(() => {
                const box = textareaRef.current;
                if (!box) return;
                box.focus();
                const pos = start + wrapped.length - 1;
                box.setSelectionRange(pos, pos);
              });
              return;
            }
            const wrapped = '[isim](https://)';
            const next = value.slice(0, start) + wrapped + value.slice(end);
            onChange(next);
            requestAnimationFrame(() => {
              const box = textareaRef.current;
              if (!box) return;
              box.focus();
              box.setSelectionRange(start + 1, start + 5);
            });
          }}
        >
          url
        </button>
        <button type="button" title="yazar: @kullanıcı" onClick={() => insertAtCaret(textareaRef, value, onChange, '@')}>
          @
        </button>
        <button
          type="button"
          title="mathjax denklem"
          onClick={() => {
            setMathOpen(true);
            const el = textareaRef.current;
            const selected = el ? value.slice(el.selectionStart, el.selectionEnd).trim() : '';
            if (selected) setLatex(selected.replace(/^\\\[|\\\]$/g, '').replace(/^\\\(|\\\)$/g, ''));
          }}
        >
          math
        </button>
      </div>
      {mathOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40" onClick={() => setMathOpen(false)}>
          <div
            className="bg-metu-bg border border-metu-border w-full sm:max-w-lg p-5"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                insertMath();
              }
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg">denklem</h3>
              <button type="button" className="text-metu-gray hover:text-metu-red" onClick={() => setMathOpen(false)}>
                kapat
              </button>
            </div>
            <p className="text-[12px] text-metu-gray mb-3">
              latex yaz, önizle, entry’ye ekle. mathjax ile görünür.
            </p>
            <div className="flex flex-wrap gap-2 mb-3 text-[12px]">
              {MATH_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className="border border-metu-border px-2 py-0.5 hover:text-metu-red"
                  onClick={() => insertChip(chip.snippet, chip.cursor)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <textarea
              id="nb-math-latex"
              autoFocus
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              placeholder="ör. e^{i\pi}+1=0"
              className="nb-input min-h-[88px] resize-none font-mono"
            />
            <div className="flex gap-4 mt-2 text-[12px] text-metu-gray">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={display} onChange={() => setDisplay(true)} />
                satır ayrı
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={!display} onChange={() => setDisplay(false)} />
                satır içi
              </label>
            </div>
            <div className="mt-3 min-h-[3.5rem] border border-metu-border bg-white px-3 py-2 overflow-x-auto">
              {latex.trim() ? (
                <MathJax dynamic inline={!display}>
                  {display ? `\\[${latex}\\]` : `\\(${latex}\\)`}
                </MathJax>
              ) : (
                <span className="text-[12px] text-metu-gray">önizleme</span>
              )}
            </div>
            <div className="mt-4 flex gap-3">
              <button type="button" className="flex-1 py-2 text-sm text-metu-gray" onClick={() => setMathOpen(false)}>
                vazgeç
              </button>
              <button type="button" disabled={!latex.trim()} className="nb-btn flex-1" onClick={insertMath}>
                ekle
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
