import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, Trash2 } from 'lucide-react';
import {
  api, decodeText, formatDate, type NbPerson, type NbUser, type NbWallComment,
} from './api';
import Avatar from './Avatar';
import ComposerTools from './ComposerTools';
import EntryBody from './EntryBody';
import Kunye from './Kunye';
import { lowerEntry, onEntryInput } from './entryCase';
import './neobook.css';

type Props = {
  me: string;
  isLoggedIn: boolean;
  selected: string | null;
  onSelect: (username: string | null) => void;
  onLogin: () => void;
  onOpenTitle: (title: string) => void;
  onProfile: (username: string) => void;
  onMessage: (username: string) => void;
  onFlash: (msg: string) => void;
};

type Page = { user: NbUser; comments: NbWallComment[] };

export default function NeoBook({
  me, isLoggedIn, selected, onSelect, onLogin, onOpenTitle, onProfile, onMessage, onFlash,
}: Props) {
  const [people, setPeople] = useState<NbPerson[] | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState<Page | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [badiBusy, setBadiBusy] = useState(false);
  const composeRef = useRef<HTMLTextAreaElement>(null);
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
    mainRef.current?.scrollTo({ top: 0 });
    if (!isLoggedIn || !selected) return;
    let live = true;
    api.getNeobookPage(selected)
      .then((res) => { if (live) setPage(res); })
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

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected || sending) return;
    setSending(true);
    try {
      const saved = await api.postNeobookComment(selected, text);
      setPage((cur) => (cur ? { ...cur, comments: [...cur.comments, saved] } : cur));
      setPeople((cur) => cur && cur.map((p) => (
        p.username.toLowerCase() === selected.toLowerCase() ? { ...p, commentCount: p.commentCount + 1 } : p
      )));
      setDraft('');
    } catch (err: any) {
      onFlash(err.message || 'yorum gönderilemedi');
    } finally {
      setSending(false);
    }
  };

  const remove = async (comment: NbWallComment) => {
    if (!window.confirm('bu yorum silinsin mi?')) return;
    try {
      await api.deleteNeobookComment(comment.id);
      setPage((cur) => (cur ? { ...cur, comments: cur.comments.filter((c) => c.id !== comment.id) } : cur));
      setPeople((cur) => cur && cur.map((p) => (
        selected && p.username.toLowerCase() === selected.toLowerCase()
          ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
          : p
      )));
    } catch (err: any) {
      onFlash(err.message || 'silinemedi');
    }
  };

  const toggleBadi = async () => {
    if (!page || badiBusy) return;
    setBadiBusy(true);
    try {
      const name = page.user.username;
      const res = page.user.following ? await api.unfollow(name) : await api.follow(name);
      setPage({ ...page, user: { ...page.user, following: res.following, followerCount: res.followerCount } });
      onFlash(res.following ? 'badi yapıldı' : 'badi çıkıldı');
    } catch (err: any) {
      onFlash(err.message || 'badi güncellenemedi');
    } finally {
      setBadiBusy(false);
    }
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

  const renderPage = () => {
    if (!selected) {
      return (
        <div className="nbk-welcome">
          <h1>neobook</h1>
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

    const user = page.user;
    const nick = decodeText(user.username);
    const own = nick.toLowerCase() === meKey;
    const realName = decodeText(user.fullName || '').trim();

    return (
      <div className="nbk-page">
        <div className="nbk-card">
          <div className="nbk-titlebar">
            <span>{realName || `@${nick}`}</span>
            <small>neobook</small>
          </div>
          <div className="nbk-profile">
            <div className="nbk-left">
              <Avatar name={nick} src={user.avatar} size={150} square />
              <ul className="nbk-links">
                {!own && (
                  <>
                    <li><button type="button" disabled={badiBusy} onClick={toggleBadi}>{user.following ? 'badiliği bırak' : 'badi yap'}</button></li>
                    <li><button type="button" onClick={() => onMessage(user.username)}>mesaj yaz</button></li>
                  </>
                )}
                <li><button type="button" onClick={() => onProfile(user.username)}>{own ? 'sayfamı düzenle' : 'yazar sayfası'}</button></li>
              </ul>
              <p className="nbk-stats">
                {user.entryCount ?? 0} entry<br />
                {user.followerCount ?? 0} takipçi<br />
                {user.photoCount ?? 0} fotoğraf
              </p>
            </div>
            <div className="nbk-right">
              <h1>{realName || `@${nick}`}</h1>
              {realName && <p className="nbk-nick">@{nick}</p>}
              {user.quote && <p className="nbk-quote">“{decodeText(user.quote)}”</p>}
              <Kunye
                user={user}
                empty={own ? (
                  <>künyen boş. <button type="button" className="nb-link" onClick={() => onProfile(user.username)}>profil sayfandan</button> doldurabilirsin.</>
                ) : undefined}
              />
            </div>
          </div>
        </div>

        <section className="nbk-wall" aria-label="yorumlar">
          <h2>
            {own ? 'sayfana yazılanlar' : `@${nick} hakkında`}
            <small>{page.comments.length} yorum</small>
          </h2>
          {page.comments.length === 0 && (
            <p className="nbk-note">henüz kimse bir şey yazmamış. ilk yorumu sen yaz.</p>
          )}
          {page.comments.map((c, i) => {
            const author = c.author ? decodeText(c.author) : '';
            return (
              <article key={c.id} className="nb-entry nbk-comment">
                <div className="nb-entry-body text-[15px] leading-relaxed text-metu-text">
                  <EntryBody
                    prefix={`${i + 1}.`}
                    content={c.content}
                    onOpenTitle={onOpenTitle}
                    onOpenUser={(username) => onSelect(username)}
                  />
                </div>
                <footer className="nb-entry-bar">
                  <div className="nb-actions">
                    {c.canDelete && (
                      <div className="nb-keys">
                        <button
                          type="button"
                          className="nb-key nb-tip"
                          data-tip="yorumu sil"
                          aria-label="yorumu sil"
                          onClick={() => void remove(c)}
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="nb-entry-by">
                    <div className="nb-entry-by-text">
                      {author ? (
                        <button
                          type="button"
                          className="nb-entry-name nb-entry-nick nb-tip nb-tip-end"
                          data-tip={`@${author} sayfasına git`}
                          onClick={() => onSelect(c.author!)}
                        >
                          @{author}
                        </button>
                      ) : (
                        <span className="nb-entry-name nb-entry-nick nb-entry-who-anon">anonim</span>
                      )}
                      <span className="nb-entry-meta">{formatDate(c.date)}</span>
                    </div>
                    {author && (
                      <button type="button" className="nb-entry-ava" tabIndex={-1} aria-hidden="true" onClick={() => onSelect(c.author!)}>
                        <Avatar name={author} src={c.authorAvatar} size={34} />
                      </button>
                    )}
                  </div>
                </footer>
              </article>
            );
          })}

          <form onSubmit={send} className="nbk-compose">
            <h3 className="nb-kicker mb-3">{own ? 'sayfana bir şey yaz' : `@${nick} hakkında yaz`}</h3>
            <div className="nb-compose">
              <ComposerTools textareaRef={composeRef} value={draft} onChange={(v) => setDraft(lowerEntry(v))} hideEk />
              <textarea
                ref={composeRef}
                value={draft}
                onChange={onEntryInput(setDraft)}
                placeholder={own ? 'kendine not bırak…' : 'bu kişi hakkında ne diyorsun?'}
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
        </section>
      </div>
    );
  };

  if (!isLoggedIn) {
    return (
      <section className="nbk nbk-locked">
        <div className="nbk-welcome">
          <h1>neobook</h1>
          <p>
            neobook için <button type="button" onClick={onLogin} className="text-metu-red hover:underline">giriş yap</button>.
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
