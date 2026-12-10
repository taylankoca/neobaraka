import { useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { api, decodeText, formatDate, type NbEntry, type NbWallComment } from './api';
import EntryBody from './EntryBody';

type Props = {
  onFlash: (msg: string) => void;
  onOpenTitleName?: (title: string) => void;
  onNavigateUser?: (username: string) => void;
};

export default function TrashPage({ onFlash, onOpenTitleName, onNavigateUser }: Props) {
  const [entries, setEntries] = useState<NbEntry[] | null>(null);
  const [comments, setComments] = useState<NbWallComment[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    api.getTrash()
      .then((res) => {
        setEntries(res.entries || []);
        setComments(res.comments || []);
      })
      .catch((err: any) => {
        setEntries([]);
        setComments([]);
        onFlash(err.message || 'çöp kutusu yüklenemedi');
      });
  };

  useEffect(() => { load(); }, []);

  const restoreEntry = async (entry: NbEntry) => {
    setBusy(`re${entry.id}`);
    try {
      await api.restoreTrashEntry(entry.id);
      setEntries((cur) => (cur || []).filter((e) => e.id !== entry.id));
      onFlash(`#${entry.id} geri getirildi`);
    } catch (err: any) {
      onFlash(err.message || 'geri getirilemedi');
    } finally {
      setBusy(null);
    }
  };

  const purgeEntry = async (entry: NbEntry) => {
    if (!window.confirm(`#${entry.id} çöpten kaldırılsın mı? buradan bir daha görünmez.`)) return;
    setBusy(`e${entry.id}`);
    try {
      await api.purgeTrashEntry(entry.id);
      setEntries((cur) => (cur || []).filter((e) => e.id !== entry.id));
      onFlash('entry çöpten kaldırıldı');
    } catch (err: any) {
      onFlash(err.message || 'kaldırılamadı');
    } finally {
      setBusy(null);
    }
  };

  const restoreComment = async (comment: NbWallComment) => {
    setBusy(`rc${comment.id}`);
    try {
      await api.restoreTrashComment(comment.id);
      setComments((cur) => (cur || []).filter((c) => c.id !== comment.id));
      onFlash('yorum geri getirildi');
    } catch (err: any) {
      onFlash(err.message || 'geri getirilemedi');
    } finally {
      setBusy(null);
    }
  };

  const purgeComment = async (comment: NbWallComment) => {
    if (!window.confirm('bu yorum çöpten kaldırılsın mı? buradan bir daha görünmez.')) return;
    setBusy(`c${comment.id}`);
    try {
      await api.purgeTrashComment(comment.id);
      setComments((cur) => (cur || []).filter((c) => c.id !== comment.id));
      onFlash('yorum çöpten kaldırıldı');
    } catch (err: any) {
      onFlash(err.message || 'kaldırılamadı');
    } finally {
      setBusy(null);
    }
  };

  const empty = entries !== null && comments !== null && entries.length === 0 && comments.length === 0;

  return (
    <div className="nb-stage">
      <div className="nb-stage-body" style={{ display: 'block' }}>
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="mb-6">
            <p className="text-[11px] tracking-[0.2em] uppercase text-metu-gray">hesap</p>
            <h1 className="text-2xl mt-1 flex items-center gap-2">
              <Trash2 size={22} strokeWidth={1.8} aria-hidden />
              çöp kutusu
            </h1>
            <p className="text-sm text-metu-gray mt-2">
              sildiğin entry ve neoprofile yorumları burada. geri getirebilir veya çöpten kaldırabilirsin.
            </p>
          </div>

          {entries === null && <p className="text-sm text-metu-gray">yükleniyor…</p>}
          {empty && <p className="text-sm text-metu-gray">çöp kutusu boş.</p>}

          {entries && entries.length > 0 && (
            <section className="mb-10">
              <h2 className="nb-kicker mb-3">entry’ler ({entries.length})</h2>
              <div className="space-y-5">
                {entries.map((entry) => (
                  <article key={entry.id} className="nb-entry border-b border-metu-border pb-4">
                    {entry.title && (
                      <p className="text-sm text-metu-red mb-1">{decodeText(entry.title)}</p>
                    )}
                    <div className="nb-entry-body text-[15px] leading-relaxed text-metu-text">
                      <EntryBody
                        content={entry.content}
                        onOpenTitle={onOpenTitleName}
                        onOpenUser={onNavigateUser}
                      />
                    </div>
                    <footer className="mt-3 flex items-center justify-between gap-3 text-[12px] text-metu-gray">
                      <span>
                        #{entry.id}
                        {entry.deletedAt ? ` · silindi ${formatDate(entry.deletedAt)}` : ''}
                      </span>
                      <span className="nb-keys">
                        <button
                          type="button"
                          disabled={busy === `re${entry.id}`}
                          onClick={() => void restoreEntry(entry)}
                          className="nb-key nb-tip"
                          data-tip="geri getir"
                          aria-label="geri getir"
                        >
                          <RotateCcw size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          disabled={busy === `e${entry.id}`}
                          onClick={() => void purgeEntry(entry)}
                          className="nb-key nb-tip text-metu-red"
                          data-tip="çöpten kaldır"
                          aria-label="çöpten kaldır"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </span>
                    </footer>
                  </article>
                ))}
              </div>
            </section>
          )}

          {comments && comments.length > 0 && (
            <section>
              <h2 className="nb-kicker mb-3">yorumlar ({comments.length})</h2>
              <div className="space-y-5">
                {comments.map((c) => (
                  <article key={c.id} className="nb-entry border-b border-metu-border pb-4">
                    {c.profile && (
                      <p className="text-sm text-metu-gray mb-1">
                        @{decodeText(c.profile)} sayfasında
                        {c.author ? ` · @${decodeText(c.author)}` : ''}
                      </p>
                    )}
                    <div className="nb-entry-body text-[15px] leading-relaxed text-metu-text">
                      <EntryBody
                        content={c.content}
                        onOpenTitle={onOpenTitleName}
                        onOpenUser={onNavigateUser}
                      />
                    </div>
                    <footer className="mt-3 flex items-center justify-between gap-3 text-[12px] text-metu-gray">
                      <span>
                        yorum #{c.id}
                        {c.deletedAt ? ` · silindi ${formatDate(c.deletedAt)}` : ''}
                      </span>
                      <span className="nb-keys">
                        <button
                          type="button"
                          disabled={busy === `rc${c.id}`}
                          onClick={() => void restoreComment(c)}
                          className="nb-key nb-tip"
                          data-tip="geri getir"
                          aria-label="geri getir"
                        >
                          <RotateCcw size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          disabled={busy === `c${c.id}`}
                          onClick={() => void purgeComment(c)}
                          className="nb-key nb-tip text-metu-red"
                          data-tip="çöpten kaldır"
                          aria-label="çöpten kaldır"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </span>
                    </footer>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
