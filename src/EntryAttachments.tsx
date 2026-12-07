import { FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, formatDate, type NbAttachment, type NbEntry } from './api';
import { FileText, Link2 } from 'lucide-react';
import { fileLabel } from './AttachmentComposer';
import { thumbUrl } from './Avatar';

type OpenRequest = { n: number; token: number };

type Props = {
  entry: NbEntry;
  isOwn: boolean;
  isLoggedIn: boolean;
  openRequest?: OpenRequest | null;
  onAttachmentsChange?: (attachments: NbAttachment[]) => void;
  onNavigateUser: (username: string) => void;
  onFlash: (msg: string) => void;
};

export default function EntryAttachments({
  entry,
  isOwn,
  isLoggedIn,
  openRequest,
  onAttachmentsChange,
  onNavigateUser,
  onFlash,
}: Props) {
  const attachments = entry.attachments || [];
  const [active, setActive] = useState<NbAttachment | null>(null);
  const [comment, setComment] = useState('');
  const openByN = async (n: number) => {
    const att = attachments.find((a) => a.n === n);
    if (!att) {
      onFlash(`ek ${n} yok`);
      return;
    }
    document.getElementById(`entry-${entry.id}-att-${n}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
    try {
      const detail = await api.getAttachment(att.id);
      setActive(detail);
      setComment('');
      onAttachmentsChange?.(
        attachments.map((a) => (a.id === detail.id
          ? { ...a, commentCount: detail.commentCount, viewCount: detail.viewCount }
          : a)),
      );
    } catch (err: any) {
      onFlash(err.message || 'ek açılamadı');
    }
  };

  useEffect(() => {
    if (!openRequest) return;
    void openByN(openRequest.n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest?.token]);

  const remove = async () => {
    if (!active || !isOwn) return;
    if (!window.confirm('bu ek silinsin mi?')) return;
    try {
      await api.deleteAttachment(active.id);
      const next = attachments
        .filter((a) => a.id !== active.id)
        .map((a, i) => ({ ...a, n: i + 1 }));
      onAttachmentsChange?.(next);
      setActive(null);
      onFlash('ek silindi');
    } catch (err: any) {
      onFlash(err.message || 'silinemedi');
    }
  };

  const sendComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !comment.trim()) return;
    try {
      const saved = await api.commentAttachment(active.id, comment.trim());
      const nextActive: NbAttachment = {
        ...active,
        comments: [...(active.comments || []), saved],
        commentCount: (active.commentCount || 0) + 1,
      };
      setActive(nextActive);
      onAttachmentsChange?.(
        attachments.map((a) => (a.id === active.id
          ? { ...a, commentCount: nextActive.commentCount }
          : a)),
      );
      setComment('');
    } catch (err: any) {
      onFlash(err.message || 'yorum gönderilemedi');
    }
  };

  if (!attachments.length && !active) return null;

  return (
    <>
      {attachments.length > 0 && (
        <div className="nb-att" role="group" aria-label="ekler">
          <span className="nb-att-label">ekler</span>
          {attachments.map((att) => {
            const what = att.kind === 'image'
              ? 'görsel'
              : att.kind === 'link'
                ? 'bağlantı'
                : fileLabel(att.name, att.mime);
            const tip = `ek ${att.n} · ${att.caption || what}`;
            return (
              <button
                key={att.id}
                id={`entry-${entry.id}-att-${att.n}`}
                type="button"
                className="nb-att-thumb nb-tip"
                data-tip={tip}
                aria-label={tip}
                onClick={() => void openByN(att.n)}
              >
                {att.kind === 'image' ? (
                  <img src={thumbUrl(att.url, 96)} alt="" width={28} height={28} loading="lazy" decoding="async" />
                ) : att.kind === 'link' ? (
                  <Link2 size={14} aria-hidden />
                ) : (
                  <FileText size={14} aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      )}
      {active && createPortal(
        <div
          className="nb-modal-backdrop"
          onClick={() => setActive(null)}
        >
          <div
            className="nb-modal nb-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            {active.kind === 'image' ? (
              <img src={active.url} alt="" className="w-full max-h-[50vh] object-contain bg-black" />
            ) : (
              <div className="p-4 border-b border-metu-border">
                <a
                  href={active.url}
                  target="_blank"
                  rel="noreferrer"
                  className="nb-link break-all"
                >
                  {active.kind === 'file' ? fileLabel(active.name, active.mime) : active.url}
                </a>
              </div>
            )}
            <div className="px-0">
              <div className="flex justify-between gap-3">
                <p className="serif">
                  ek {active.n}
                  {active.caption ? ` · ${active.caption}` : ''}
                </p>
                <div className="flex gap-3 text-sm">
                  {isOwn && (
                    <button type="button" onClick={() => void remove()} className="text-metu-red">
                      sil
                    </button>
                  )}
                  <button type="button" onClick={() => setActive(null)} className="text-metu-gray">
                    kapat
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-metu-gray mt-1">
                {formatDate(active.date)} · {active.viewCount} bakış
              </p>

              {isOwn && active.viewers && (
                <div className="mt-4">
                  <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-1">bakanlar</h3>
                  {active.viewers.length === 0 && (
                    <p className="text-sm text-metu-gray">henüz kimse bakmamış.</p>
                  )}
                  <ul className="text-sm space-y-1">
                    {active.viewers.map((v, i) => (
                      <li key={i}>
                        {v.username ? (
                          <button type="button" onClick={() => onNavigateUser(v.username!)} className="text-metu-red">
                            @{v.username}
                          </button>
                        ) : (
                          'anonim'
                        )}
                        <span className="text-metu-gray"> · {formatDate(v.date)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4">
                <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-2">yorumlar</h3>
                <div className="space-y-3">
                  {(active.comments || []).map((c) => (
                    <p key={c.id} className="text-sm nb-justify">
                      {c.author ? (
                        <button type="button" onClick={() => onNavigateUser(c.author!)} className="text-metu-red">
                          @{c.author}
                        </button>
                      ) : (
                        'anonim'
                      )}
                      <span className="mx-1 text-metu-gray">·</span>
                      {c.content}
                    </p>
                  ))}
                </div>
                {isLoggedIn ? (
                  <form onSubmit={sendComment} className="mt-3 flex gap-2">
                    <input
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="bir satır bırak…"
                      className="flex-1 border border-metu-border bg-white px-3 py-2 text-sm"
                    />
                    <button type="submit" className="px-3 py-2 bg-metu-red text-white text-sm">yaz</button>
                  </form>
                ) : (
                  <p className="text-sm text-metu-gray mt-2">yorum için giriş yapmalısın.</p>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
