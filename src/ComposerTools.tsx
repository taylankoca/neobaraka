import { RefObject, useState } from 'react';
import { insertSnippet, insertText } from './markup';
import MathView from './MathView';
import Modal from './Modal';

type Props = {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  ekCount?: number;
  pendingCount?: number;
  onOpenEk?: () => void;
  hideEk?: boolean;
};

type PromptKind = 'bkz' | 'smart' | 'star' | 'url' | 'mention';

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

function selectionOf(el: HTMLTextAreaElement | null, value: string) {
  const start = el?.selectionStart ?? value.length;
  const end = el?.selectionEnd ?? value.length;
  return { start, end, selected: value.slice(start, end) };
}

function applyInsert(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (value: string) => void,
  start: number,
  end: number,
  text: string,
  cursorAt?: number,
) {
  const { next, cursor } = insertText(value, start, end, text);
  onChange(next);
  requestAnimationFrame(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.focus();
    const pos = cursorAt ?? cursor;
    box.setSelectionRange(pos, pos);
  });
}

export function insertAtCaret(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (value: string) => void,
  text: string,
) {
  const { start, end } = selectionOf(textareaRef.current, value);
  applyInsert(textareaRef, value, onChange, start, end, text);
}

export default function ComposerTools({
  textareaRef,
  value,
  onChange,
  ekCount = 0,
  pendingCount = 0,
  onOpenEk,
  hideEk = false,
}: Props) {
  const [prompt, setPrompt] = useState<PromptKind | null>(null);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [mathOpen, setMathOpen] = useState(false);
  const [latex, setLatex] = useState('');
  const [display, setDisplay] = useState(true);

  const openPrompt = (kind: PromptKind) => {
    const { start, end, selected } = selectionOf(textareaRef.current, value);
    setRange({ start, end });
    const text = selected.trim();
    setPrompt(kind);
    if (kind === 'url') {
      if (/^https?:\/\//i.test(text)) {
        setFieldA('');
        setFieldB(text);
      } else {
        setFieldA(text);
        setFieldB('https://');
      }
      return;
    }
    if (kind === 'mention') {
      setFieldA(text.replace(/^@/, '').toLowerCase());
      setFieldB('');
      return;
    }
    setFieldA(text);
    setFieldB('');
  };

  const commitPrompt = () => {
    const { start, end } = range;
    const a = fieldA.trim();
    const b = fieldB.trim();
    let snippet = '';
    if (prompt === 'bkz' && a) snippet = `(bkz: ${a})`;
    else if (prompt === 'smart' && a) snippet = `\`${a}\``;
    else if (prompt === 'star' && a) snippet = `(*${a})`;
    else if (prompt === 'mention') {
      const user = a.toLowerCase().replace(/^@/, '');
      if (!/^[a-z0-9_]{3,30}$/.test(user)) return;
      snippet = `@${user}`;
    } else if (prompt === 'url') {
      const href = b;
      if (!/^https?:\/\/\S+$/i.test(href)) return;
      snippet = a ? `[${a}](${href})` : href;
    }
    if (!snippet) return;
    applyInsert(textareaRef, value, onChange, start, end, snippet);
    setPrompt(null);
    setFieldA('');
    setFieldB('');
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
    const start = range.start;
    const end = range.end;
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

  const ekLabel = pendingCount > 0 ? `ek ${pendingCount}` : 'ek';
  const promptTitle =
    prompt === 'bkz' ? 'bakınız'
      : prompt === 'smart' ? 'akıllı bakınız'
        : prompt === 'star' ? 'gizli bakınız'
          : prompt === 'url' ? 'bağlantı'
            : prompt === 'mention' ? 'yazar' : '';

  const promptReady =
    prompt === 'url' ? /^https?:\/\/\S+$/i.test(fieldB.trim())
      : prompt === 'mention' ? /^[a-z0-9_]{3,30}$/i.test(fieldA.trim().replace(/^@/, ''))
        : fieldA.trim().length > 0;

  return (
    <>
      <div
        className="nb-tools"
        role="toolbar"
        aria-label="entry araçları"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) e.preventDefault();
        }}
      >
        <button type="button" title="başka bir başlığa bakınız" onClick={() => openPrompt('bkz')}>
          bakınız
        </button>
        <button type="button" title="yazıda başlık adı görünsün, tıklanınca o başlığa gitsin" onClick={() => openPrompt('smart')}>
          akıllı
        </button>
        <button type="button" title="önce * görünsün, tıklayınca başlık açılsın" onClick={() => openPrompt('star')}>
          gizli
        </button>
        <button type="button" title="görünen yazı ve http(s) adresi" onClick={() => openPrompt('url')}>
          bağlantı
        </button>
        <button type="button" title="yazara gitmek için @kullanıcı" onClick={() => openPrompt('mention')}>
          yazar
        </button>
        {!hideEk && (
          <button
            type="button"
            title="dosya, görsel veya harici ek"
            className={pendingCount > 0 ? 'is-on' : undefined}
            onClick={() => {
              const sel = selectionOf(textareaRef.current, value);
              setRange({ start: sel.start, end: sel.end });
              if (onOpenEk) onOpenEk();
              else applyInsert(textareaRef, value, onChange, sel.start, sel.end, `(ek: ${Math.max(1, ekCount || 1)})`);
            }}
          >
            {ekLabel}
          </button>
        )}
        <button
          type="button"
          title="mathjax denklem"
          onClick={() => {
            const { start, end, selected } = selectionOf(textareaRef.current, value);
            setRange({ start, end });
            setMathOpen(true);
            const text = selected.trim();
            if (text) setLatex(text.replace(/^\\\[|\\\]$/g, '').replace(/^\\\(|\\\)$/g, ''));
          }}
        >
          denklem
        </button>
      </div>

      {prompt && (
        <Modal title={promptTitle} onClose={() => setPrompt(null)}>
          {prompt === 'bkz' && (
            <>
              <p className="nb-modal-lead">Başlık adını yaz. Entry’de bakınız olarak görünür, tıklanınca o başlığa gider.</p>
              <label className="nb-field">
                <span>başlık</span>
                <input
                  autoFocus
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPrompt(); } }}
                  className="nb-input"
                  placeholder="ör. ceng 140"
                />
              </label>
            </>
          )}
          {prompt === 'smart' && (
            <>
              <p className="nb-modal-lead">Başlık adı yazıda olduğu gibi görünür. Tıklanınca o başlığa gider.</p>
              <label className="nb-field">
                <span>başlık</span>
                <input
                  autoFocus
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPrompt(); } }}
                  className="nb-input"
                  placeholder="ör. odtü"
                />
              </label>
            </>
          )}
          {prompt === 'star' && (
            <>
              <p className="nb-modal-lead">Önce yalnızca * görünür. Okuyan tıklayınca başlık açılır.</p>
              <label className="nb-field">
                <span>gizlenecek başlık</span>
                <input
                  autoFocus
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPrompt(); } }}
                  className="nb-input"
                  placeholder="ör. spoiler"
                />
              </label>
            </>
          )}
          {prompt === 'url' && (
            <>
              <p className="nb-modal-lead">Görünen yazıyı ve gideceği adresi ayrı yaz. Adres http veya https ile başlamalı.</p>
              <label className="nb-field">
                <span>görünen yazı</span>
                <input
                  autoFocus
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value)}
                  className="nb-input"
                  placeholder="örnek yazsın"
                />
              </label>
              <label className="nb-field">
                <span>adres</span>
                <input
                  value={fieldB}
                  onChange={(e) => setFieldB(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPrompt(); } }}
                  className="nb-input"
                  placeholder="https://www.ornek.com"
                />
              </label>
            </>
          )}
          {prompt === 'mention' && (
            <>
              <p className="nb-modal-lead">Yazarın kullanıcı adını yaz. Tıklanınca yazarlık sayfasına gider. @ koymana gerek yok.</p>
              <label className="nb-field">
                <span>kullanıcı adı</span>
                <input
                  autoFocus
                  value={fieldA}
                  onChange={(e) => setFieldA(e.target.value.replace(/^@/, '').toLowerCase())}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPrompt(); } }}
                  className="nb-input"
                  placeholder="buura"
                  maxLength={30}
                />
              </label>
            </>
          )}
          <div className="nb-modal-actions">
            <button type="button" className="nb-ghost" onClick={() => setPrompt(null)}>vazgeç</button>
            <button type="button" className="nb-btn" disabled={!promptReady} onClick={commitPrompt}>ekle</button>
          </div>
        </Modal>
      )}

      {mathOpen && (
        <Modal title="denklem" onClose={() => setMathOpen(false)}>
          <p className="nb-modal-lead">LaTeX yaz, önizle, entry’ye ekle. MathJax ile görünür.</p>
          <div className="nb-chips">
            {MATH_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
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
            className="nb-input min-h-[88px] resize-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                insertMath();
              }
            }}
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
          <div className={`nb-math-preview mt-3 min-h-[3.5rem] border border-metu-border bg-white px-3 py-2 ${display ? 'nb-math-block' : ''}`}>
            {latex.trim() ? (
              <MathView tex={latex} display={display} />
            ) : (
              <span className="text-[12px] text-metu-gray">önizleme</span>
            )}
          </div>
          <div className="nb-modal-actions">
            <button type="button" className="nb-ghost" onClick={() => setMathOpen(false)}>vazgeç</button>
            <button type="button" disabled={!latex.trim()} className="nb-btn" onClick={insertMath}>ekle</button>
          </div>
        </Modal>
      )}
    </>
  );
}
