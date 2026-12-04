import { FormEvent, useState } from 'react';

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

export default function EntryMessage({
  entryId,
  author,
  onSend,
  onContinue,
}: {
  entryId: number;
  author: string;
  onSend: (author: string, body: string) => Promise<void>;
  onContinue: (author: string, draft: string) => void;
}) {
  const prefix = `(#${entryId})`;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const ready = withEntryPrefix(entryId, text);

  if (!open) {
    return (
      <div className="mt-2">
        <button
          type="button"
          className="text-[12px] text-metu-gray hover:text-metu-red"
          onClick={() => {
            setText('');
            setOpen(true);
          }}
        >
          mesaj
        </button>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    try {
      await onSend(author, ready);
      onContinue(author, '');
    } catch {
      setSending(false);
    }
  };

  return (
    <form className="mt-3 border border-metu-border bg-white" onSubmit={submit}>
      <div className="flex items-start gap-2 px-3 py-2">
        <span className="shrink-0 pt-2 text-sm text-metu-red">{prefix}</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={5000}
          autoFocus
          placeholder="kardeşim burada ne demek istedin?"
          className="nb-input min-h-0 flex-1 resize-none border-0 px-0 py-1.5"
          aria-label={`${prefix} hakkında @${author} kullanıcısına mesaj`}
        />
      </div>
      <div className="flex flex-wrap gap-3 border-t border-metu-border px-3 py-2 text-[12px]">
        <button type="submit" disabled={sending || !ready} className="text-metu-red hover:underline disabled:opacity-40">
          {sending ? 'gidiyor…' : 'gönder'}
        </button>
        <button type="button" className="text-metu-gray hover:text-metu-red" onClick={() => setOpen(false)}>
          kapat
        </button>
      </div>
    </form>
  );
}
