import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import {
  api, decodeText, type NbEntry, type NbPerson, type NbRevision, type NbUser, type NbWallComment,
} from './api';
import Avatar from './Avatar';
import ComposerTools from './ComposerTools';
import EntryBar from './EntryBar';
import EntryBody from './EntryBody';
import EntryHistory from './EntryHistory';
import ProfilePage, { type ProfileHandlers } from './ProfilePage';
import { lowerEntry, onEntryInput } from './entryCase';
import { shareUrl } from './share';
import './neobook.css';

type Props = {
  me: string;
  isLoggedIn: boolean;
  selected: string | null;
  onSelect: (username: string | null) => void;
  onLogin: () => void;
  onSelfUpdated: (user: NbUser) => void;
  handlers: ProfileHandlers;
};

type Page = { user: NbUser; comments: NbWallComment[]; entries: NbEntry[] };

function asBarEntry(c: NbWallComment): NbEntry {
  return {
    id: c.id,
    content: c.content,
    author: c.author,
    authorDept: c.authorDept,
    authorGradYear: c.authorGradYear,
    authorAvatar: c.authorAvatar,
    mine: c.mine,
    date: c.date,
    updatedAt: c.updatedAt,
    firstEditedAt: c.firstEditedAt,
    lastEditedAt: c.lastEditedAt,
    votes: c.votes ?? 0,
    revisionCount: c.revisionCount ?? 0,
    anonymous: false,
  };
}

export default function NeoBook({
  me, isLoggedIn, selected, onSelect, onLogin, onSelfUpdated, handlers,
}: Props) {
  const { onFlash } = handlers;
  const [people, setPeople] = useState<NbPerson[] | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState<Page | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [revisions, setRevisions] = useState<NbRevision[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const composeRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const meKey = decodeText(me).toLowerCase();

  useEffect(() => {
    if (!isLoggedIn) return;
    let live = true;
    api.getNeobook()
      .then((res) => { if (live) setPeople(res.items || []); })
      .catch(() => { if (live) setPeople([]); });
    return () => { live = false; };
  }, [isLoggedIn]);

  useEffect(() => {
    setDraft('');
    setFailed(false);
    setPage(null);
    setEditingId(null);
    setHistoryId(null);
    setRevisions([]);
    mainRef.current?.scrollTo({ top: 0 });
    if (!isLoggedIn || !selected) return;
    let live = true;
    Promise.all([
      api.getNeobookPage(selected),
      api.getUser(selected, true).catch(() => null),
    ])
      .then(([wall, full]) => {
        if (!live) return;
        const { entries, ...rest } = full || ({} as NbUser & { entries?: NbEntry[] });
        setPage({
          user: { ...wall.user, ...rest },
          comments: wall.comments,
          entries: entries || [],
        });
      })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [selected, isLoggedIn]);

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR').replace(/^@/, '');
    const list = people || [];
    if (!q) return list;
    return list.filter((p) => [p.username, p.fullName, p.dept]
      .some((v) => decodeText(v || '').toLocaleLowerCase('tr-TR').includes(q)));
  }, [people, query]);

  const bumpCount = (delta: number) => {
    if (!selected) return;
    setPeople((cur) => cur && cur.map((p) => (
      p.username.toLowerCase() === selected.toLowerCase()
        ? { ...p, commentCount: Math.max(0, p.commentCount + delta) }
        : p
    )));
  };

  const patchComment = (id: number, patch: Partial<NbWallComment>) => {
    setPage((cur) => (cur
      ? { ...cur, comments: cur.comments.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
      : cur));
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected || sending) return;
    setSending(true);
    try {
      const saved = await api.postNeobookComment(selected, text);
      setPage((cur) => (cur ? { ...cur, comments: [...cur.comments, saved] } : cur));
      bumpCount(1);
      setDraft('');
    } catch (err: any) {
      onFlash(err.message || 'yorum gönderilemedi');
    } finally {
      setSending(false);
    }
  };

  const remove = async (comment: NbWallComment) => {
    if (!window.confirm('bu yorum çöp kutusuna taşınsın mı?')) return;
    try {
      await api.deleteNeobookComment(comment.id);
      setPage((cur) => (cur ? { ...cur, comments: cur.comments.filter((c) => c.id !== comment.id) } : cur));
      bumpCount(-1);
      if (editingId === comment.id) setEditingId(null);
      if (historyId === comment.id) setHistoryId(null);
      onFlash('yorum çöp kutusuna taşındı');
    } catch (err: any) {
      onFlash(err.message || 'silinemedi');
    }
  };

  const voteComment = async (commentId: number, direction: 'up' | 'down') => {
    if (!isLoggedIn) {
      handlers.onNeedLogin?.();
      return;
    }
    try {
      const res = await api.voteNeobookComment(commentId, direction);
      patchComment(commentId, { votes: res.score });
    } catch (err: any) {
      onFlash(err.message || 'oy verilemedi');
    }
  };

  const toggleFavorite = async (commentId: number) => {
    if (!isLoggedIn) {
      handlers.onNeedLogin?.();
      return;
    }
    const current = page?.comments.find((c) => c.id === commentId);
    const on = !!current?.favorited;
    try {
      const res = on
        ? await api.unfavoriteNeobookComment(commentId)
        : await api.favoriteNeobookComment(commentId);
      patchComment(commentId, { favorited: res.favorited });
    } catch (err: any) {
      onFlash(err.message || 'favori güncellenemedi');
    }
  };

  const saveEdit = async (commentId: number) => {
    const text = editDraft.trim();
    if (!text || savingEdit) return;
    setSavingEdit(true);
    try {
      const saved = await api.updateNeobookComment(commentId, text);
      patchComment(commentId, saved);
      setEditingId(null);
      onFlash('yorum güncellendi');
    } catch (err: any) {
      onFlash(err.message || 'yorum güncellenemedi');
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleHistory = async (commentId: number) => {
    if (historyId === commentId) {
      setHistoryId(null);
      return;
    }
    setHistoryId(commentId);
    setHistoryLoading(true);
    try {
      const res = await api.getNeobookCommentRevisions(commentId);
      setRevisions(res.items || []);
    } catch (err: any) {
      setRevisions([]);
      onFlash(err.message || 'geçmiş yüklenemedi');
    } finally {
      setHistoryLoading(false);
    }
  };

  const userUpdated = (updated: NbUser) => {
    setPage((cur) => (cur ? { ...cur, user: { ...cur.user, ...updated } } : cur));
    setPeople((cur) => cur && cur.map((p) => (
      p.username.toLowerCase() === decodeText(updated.username).toLowerCase()
        ? { ...p, avatar: updated.avatar, fullName: updated.fullName, dept: updated.dept }
        : p
    )));
    if (decodeText(updated.username).toLowerCase() === meKey) onSelfUpdated(updated);
  };

  const entryUpdated = (entry: NbEntry) => {
    setPage((cur) => (cur ? { ...cur, entries: cur.entries.map((e) => (e.id === entry.id ? entry : e)) } : cur));
    handlers.onEntryUpdated?.(entry);
  };

  const entryDeleted = (entryId: number) => {
    setPage((cur) => (cur ? { ...cur, entries: cur.entries.filter((e) => e.id !== entryId) } : cur));
    handlers.onEntryDeleted?.(entryId);
  };

  const renderList = () => (
    <aside className="nbk-side" aria-label="kişiler">
      <div className="nbk-side-head">
        <span>kişiler</span>
        {people && <small>{people.length}</small>}
      </div>
      <label className="nbk-search">
        <Search size={14} strokeWidth={1.8} aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="kişi ara"
          aria-label="kişi ara"
        />
      </label>
      <ul className="nbk-people">
        {people === null && <li className="nbk-note">yükleniyor…</li>}
        {people !== null && shown.length === 0 && <li className="nbk-note">kimse bulunamadı.</li>}
        {shown.map((p) => {
          const nick = decodeText(p.username);
          const isMe = nick.toLowerCase() === meKey;
          const on = !!selected && nick.toLowerCase() === decodeText(selected).toLowerCase();
          const sub = [p.fullName, p.dept].filter(Boolean).join(' · ');
          return (
            <li key={p.username}>
              <button
                type="button"
                className={`nbk-person ${on ? 'is-on' : ''}`}
                aria-current={on ? 'page' : undefined}
                onClick={() => onSelect(p.username)}
              >
                <Avatar name={nick} src={p.avatar} size={30} />
                <span className="nbk-person-text">
                  <strong>@{nick}{isMe ? ' (sen)' : ''}</strong>
                  {sub && <small>{decodeText(sub)}</small>}
                </span>
                {p.commentCount > 0 && <span className="nbk-person-count">{p.commentCount}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );

  const renderWall = (nick: string) => (
    <>
      {page && page.comments.length === 0 && (
        <p className="nbk-note">henüz kimse bir şey yazmamış. ilk yorumu sen yaz.</p>
      )}
      {page && page.comments.map((c, i) => {
        const author = c.author ? decodeText(c.author) : '';
        const mine = !!c.mine || (!!author && author.toLowerCase() === meKey);
        const barEntry = asBarEntry(c);
        const editing = editingId === c.id;
        return (
          <article key={c.id} id={`c${c.id}`} className="group nb-card nb-entry nbk-comment">
            {editing ? (
              <div className="nb-compose nb-entry-body">
                <ComposerTools
                  textareaRef={editRef}
                  value={editDraft}
                  onChange={(value) => setEditDraft(lowerEntry(value))}
                  hideEk
                />
                <textarea
                  ref={editRef}
                  value={editDraft}
                  onChange={onEntryInput(setEditDraft)}
                  className="nb-input min-h-[110px] resize-none"
                  maxLength={5000}
                />
                <div className="nb-compose-actions text-[12px]">
                  <button
                    type="button"
                    disabled={savingEdit || !editDraft.trim()}
                    onClick={() => void saveEdit(c.id)}
                    className="text-metu-red hover:underline disabled:opacity-40"
                  >
                    {savingEdit ? 'kaydediliyor…' : 'kaydet'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-metu-gray hover:text-metu-red"
                  >
                    vazgeç
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="nb-card-body nb-entry-body text-[15px] leading-relaxed text-metu-text">
                  <EntryBody
                    prefix={`${i + 1}.`}
                    content={c.content}
                    onOpenTitle={(title) => handlers.onOpenTitleName?.(title)}
                    onOpenUser={(username) => onSelect(username)}
                  />
                </div>
                <EntryBar
                  entry={barEntry}
                  own={mine}
                  isLoggedIn={isLoggedIn}
                  favorited={!!c.favorited}
                  historyOpen={historyId === c.id}
                  canDelete={!!c.canDelete || mine}
                  idTip="bu yoruma git"
                  messageCite={`(#c${c.id})`}
                  onVote={voteComment}
                  onShare={() => shareUrl(
                    `${window.location.origin}/neoprofile/${encodeURIComponent(nick)}#c${c.id}`,
                    `@${nick} · yorum`,
                    onFlash,
                  )}
                  onFavorite={toggleFavorite}
                  onEdit={() => {
                    setEditingId(c.id);
                    setEditDraft(lowerEntry(c.content));
                    setHistoryId(null);
                  }}
                  onToggleHistory={toggleHistory}
                  onDelete={() => void remove(c)}
                  onOpenUser={(username) => username && onSelect(username)}
                  onOpenEntry={(id) => {
                    document.getElementById(`c${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  onSendMessage={handlers.onSendMessage}
                  onContinueMessage={handlers.onContinueMessage}
                />
              </>
            )}
            {mine && historyId === c.id && (
              <EntryHistory
                items={revisions}
                loading={historyLoading}
                onOpenTitle={(title) => handlers.onOpenTitleName?.(title)}
                onOpenUser={(username) => onSelect(username)}
              />
            )}
          </article>
        );
      })}

      <form onSubmit={send} className="nbk-compose">
        <h3 className="nb-kicker mb-3">{decodeText(page?.user.username || '').toLowerCase() === meKey ? 'sayfana bir şey yaz' : `@${nick} hakkında yaz`}</h3>
        <div className="nb-compose">
          <ComposerTools textareaRef={composeRef} value={draft} onChange={(v) => setDraft(lowerEntry(v))} hideEk />
          <textarea
            ref={composeRef}
            value={draft}
            onChange={onEntryInput(setDraft)}
            placeholder={decodeText(page?.user.username || '').toLowerCase() === meKey ? 'kendine not bırak…' : 'bu kişi hakkında ne diyorsun?'}
            className="nb-input min-h-[110px] resize-none"
            maxLength={5000}
          />
          <div className="nb-compose-actions">
            <button type="submit" disabled={!draft.trim() || sending} className="nb-btn">
              {sending ? 'yolluyor…' : 'yolla'}
            </button>
          </div>
        </div>
      </form>
    </>
  );

  const renderPage = () => {
    if (!selected) {
      return (
        <div className="nbk-welcome">
          <h1>neoprofile</h1>
          <p>odtülülerin sayfaları. soldan birini seç, künyesine bak, hakkında bir şeyler yaz.</p>
        </div>
      );
    }
    if (failed) {
      return <p className="nbk-note nbk-note-pad">bu kişinin sayfası bulunamadı.</p>;
    }
    if (!page) {
      return <p className="nbk-note nbk-note-pad">yükleniyor…</p>;
    }

    const nick = decodeText(page.user.username);
    const own = nick.toLowerCase() === meKey;

    return (
      <ProfilePage
        profileUser={page.user}
        entries={page.entries}
        isOwn={own}
        isLoggedIn={isLoggedIn}
        onNavigateUser={(name) => onSelect(name)}
        onUpdated={userUpdated}
        me={me}
        wall={renderWall(nick)}
        wallCount={page.comments.length}
        {...handlers}
        onEntryUpdated={entryUpdated}
        onEntryDeleted={entryDeleted}
      />
    );
  };

  if (!isLoggedIn) {
    return (
      <section className="nbk nbk-locked">
        <div className="nbk-welcome">
          <h1>neoprofile</h1>
          <p>
            neoprofile için <button type="button" onClick={onLogin} className="text-metu-red hover:underline">giriş yap</button>.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className={`nbk ${selected ? 'has-sel' : ''}`}>
      {renderList()}
      <div className="nbk-main" ref={mainRef}>
        {selected && (
          <button type="button" className="nbk-back" onClick={() => onSelect(null)}>
            <ArrowLeft size={15} strokeWidth={1.8} aria-hidden /> kişiler
          </button>
        )}
        {renderPage()}
      </div>
    </section>
  );
}
