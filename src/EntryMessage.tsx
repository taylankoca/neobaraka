import { FormEvent, useEffect, useRef, useState } from 'react';
import { Mail, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export function withEntryPrefix(entryId: number, raw: string) {
  const prefix = `(#${entryId})`;
  const body = raw.trim();
  if (!body || body === prefix) return '';
  if (body.startsWith(prefix)) {
    const rest = body.slice(prefix.length).trim();
    return rest ? `${prefix} ${rest}` : '';
  }
  return `${prefix} ${body}`;
}

function withCitePrefix(cite: string, raw: string) {
  const marker = cite.trim();
  const body = raw.trim();
  if (!body || body === marker) return '';
  if (body.startsWith(marker)) {
    const rest = body.slice(marker.length).trim();
    return rest ? `${marker} ${rest}` : '';
  }
  return `${marker} ${body}`;
}

function keepPrefix(prefix: string, value: string) {
  if (!prefix) return value;
  if (value.startsWith(prefix)) return value;
  const marker = prefix.trim();
  const at = value.indexOf(marker);
  if (at >= 0) {
    const rest = value.slice(at + marker.length).replace(/^\s*/, '');
    return rest ? `${prefix}${rest}` : prefix;
  }
  const rest = value.replace(/^\s*/, '');
  return rest ? `${prefix}${rest}` : prefix;
}

export default function EntryMessage({
  entryId,
  cite,
  author,
  onSend,
  onContinue,
  asKey = false,
}: {
  asKey?: boolean;
  entryId?: number | null;
  /** Locked citation marker, e.g. "(#c12)" for wall comments. */
  cite?: string;
  author: string;
  onSend: (author: string, body: string) => Promise<void>;
  onContinue: (author: string, draft: string) => void;
}) {
  const citeMarker = (cite || '').trim();
  const hasCite = !!citeMarker;
  const hasEntry = !hasCite && typeof entryId === 'number' && entryId > 0;
  const prefix = hasCite ? `${citeMarker} ` : hasEntry ? `(#${entryId}) ` : '';
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(prefix);
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const ready = hasCite
    ? withCitePrefix(citeMarker, text)
    : hasEntry
      ? withEntryPrefix(entryId!, text)
      : text.trim();

  useEffect(() => {
    if (!open) return;
    const node = field.current;
    if (!node) return;
    node.focus();
    const end = node.value.length;
    node.setSelectionRange(end, end);
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    try {
      await onSend(author, ready);
      setOpen(false);
      onContinue(author, '');
    } catch {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={asKey ? 'nb-key nb-tip' : 'inline-flex items-center gap-1 hover:text-metu-red'}
        {...(asKey ? { 'data-tip': `@${author} kullanıcısına mesaj gönder`, 'aria-label': `@${author} kullanıcısına mesaj gönder` } : {})}
        onClick={() => {
          setText(prefix);
          setSending(false);
          setOpen(true);
        }}
      >
        <Mail size={asKey ? 15 : 14} aria-hidden />
        {!asKey && 'mesaj'}
      </button>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40">
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              className="bg-metu-bg border border-metu-border w-full sm:max-w-md"
            >
              <form className="p-5" onSubmit={submit}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg">mesaj gönder</h3>
                  <button type="button" onClick={() => setOpen(false)} className="text-metu-gray" aria-label="kapat">
                    <X size={18} />
                  </button>
                </div>
                <p className="text-sm mb-3">kime: <span className="text-metu-red">@{author}</span></p>
                <textarea
                  ref={field}
                  value={text}
                  onChange={(event) => setText(prefix ? keepPrefix(prefix, event.target.value) : event.target.value)}
                  maxLength={5000}
                  className="nb-input h-32 resize-none"
                  aria-label={prefix ? `${prefix.trim()} hakkında @${author} kullanıcısına mesaj` : `@${author} kullanıcısına mesaj`}
                />
                <div className="mt-4 flex gap-3">
                  <button type="button" onClick={() => setOpen(false)} className="flex-1 py-2 text-sm text-metu-gray">vazgeç</button>
                  <button type="submit" disabled={sending || !ready} className="nb-btn flex-1 disabled:opacity-40">
                    {sending ? 'gidiyor…' : 'gönder'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
