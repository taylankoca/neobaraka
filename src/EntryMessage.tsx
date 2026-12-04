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
  const prefix = `(#${entryId}) `;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(prefix);
  const [sending, setSending] = useState(false);
  const ready = withEntryPrefix(entryId, text);

  if (!open) {
    return (
      <div className="mt-2">
        <button
          type="button"
          className="text-[12px] text-metu-gray hover:text-metu-red"
          onClick={() => {
            setText(prefix);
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
      setText(prefix);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="mt-3" onSubmit={submit}>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        maxLength={5000}
        className="nb-input resize-none"
        aria-label={`#${entryId} hakkında @${author} kullanıcısına mesaj`}
      />
      <div className="mt-2 flex flex-wrap gap-3 text-[12px]">
        <button type="submit" disabled={sending || !ready} className="text-metu-red hover:underline disabled:opacity-40">
          {sending ? 'gidiyor…' : 'gönder'}
        </button>
        <button type="button" className="hover:text-metu-red" onClick={() => onContinue(author, ready)}>
          konuşmaya geç
        </button>
        <button type="button" className="text-metu-gray hover:text-metu-red" onClick={() => setOpen(false)}>
          kapat
        </button>
      </div>
    </form>
  );
}
