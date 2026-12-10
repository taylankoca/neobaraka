import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { api, formatDate, formatEditRange, decodeText, type NbAttachment, type NbEntry, type NbFavoredEntry, type NbPhoto, type NbRevision, type NbUser } from './api';
import EntryHistory from './EntryHistory';
import EntryBody from './EntryBody';
import EntryBar from './EntryBar';
import ComposerTools, { insertAtCaret } from './ComposerTools';
import AttachmentComposer, { uploadPending, type PendingAttachment } from './AttachmentComposer';
import EntryAttachments from './EntryAttachments';
import { lowerEntry, onEntryInput } from './entryCase';
import { ShareButton, shareUrl } from './share';
import EntryMessage from './EntryMessage';
import Avatar, { thumbUrl } from './Avatar';
import Kunye, { REL, LOOK } from './Kunye';

type Props = {
  profileUser: NbUser | null;
  entries: NbEntry[];
  isOwn: boolean;
  isLoggedIn: boolean;
  onNavigateTitle: (titleId?: number | null) => void;
  onOpenTitleName?: (title: string) => void;
  onNavigateEntry: (id: number) => void;
  onNavigateUser: (username: string) => void;
  onUpdated: (user: NbUser) => void;
  onFlash: (msg: string) => void;
  onEntryUpdated?: (entry: NbEntry) => void;
  onEntryDeleted?: (entryId: number) => void;
  onFavChange?: (id: number, on: boolean) => void;
  favorited?: Record<number, boolean>;
  onBadiChange?: () => void;
  me?: string;
  onSendMessage?: (username: string, body: string) => Promise<void>;
  onContinueMessage?: (username: string, draft: string) => void;
  onNeedLogin?: () => void;
  wall?: ReactNode;
  wallCount?: number;
};

export type ProfileHandlers = Pick<Props,
  'onNavigateTitle' | 'onOpenTitleName' | 'onNavigateEntry' | 'onFlash' | 'onEntryUpdated' | 'onEntryDeleted'
  | 'onFavChange' | 'favorited' | 'onBadiChange' | 'onSendMessage' | 'onContinueMessage' | 'onNeedLogin'>;

export default function ProfilePage({
  profileUser,
  entries,
  isOwn,
  isLoggedIn,
  onNavigateTitle,
  onOpenTitleName,
  onNavigateEntry,
  onNavigateUser,
  onUpdated,
  onFlash,
  onEntryUpdated,
  onEntryDeleted,
  onFavChange,
  favorited: favoritedProp,
  onBadiChange,
  me = '',
  onSendMessage,
  onContinueMessage,
  onNeedLogin,
  wall = null,
  wallCount = 0,
}: Props) {
  const [tab, setTab] = useState<'wall' | 'photos' | 'entries' | 'recv' | 'favs'>('wall');
  const [editing, setEditing] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);
  const [historyEntryId, setHistoryEntryId] = useState<number | null>(null);
  const [revisions, setRevisions] = useState<NbRevision[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editPendingAtts, setEditPendingAtts] = useState<PendingAttachment[]>([]);
  const [attOpen, setAttOpen] = useState<{ entryId: number; n: number; token: number } | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<NbPhoto[]>([]);
  const [favs, setFavs] = useState<NbEntry[]>([]);
  const [receivedFavs, setReceivedFavs] = useState<NbFavoredEntry[]>([]);
  const [receivedFavTotal, setReceivedFavTotal] = useState(0);
  const [active, setActive] = useState<NbPhoto | null>(null);
  const [comment, setComment] = useState('');
  const [caption, setCaption] = useState('');
  const [badiBusy, setBadiBusy] = useState(false);
  const [localFav, setLocalFav] = useState<Record<number, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const editEkRef = useRef<(() => void) | null>(null);
  const openTitle = (name: string) => onOpenTitleName?.(name);
  const favorited = favoritedProp || localFav;

  const username = profileUser?.username || '';

  useEffect(() => {
    if (!username) return;
    api.getPhotos(username).then((r) => setPhotos(r.items || [])).catch(() => setPhotos([]));
    setEditing(false);
    setEditingEntryId(null);
    setHistoryEntryId(null);
    setEditPendingAtts([]);
    setAttOpen(null);
    setTab('wall');
    setReceivedFavs([]);
    setReceivedFavTotal(0);
  }, [username]);

  useEffect(() => {
    if (!isOwn) {
      setFavs([]);
      if (tab === 'favs') setTab('wall');
      return;
    }
    if (tab !== 'favs') return;
    api.getFavorites().then((r) => setFavs(r.items || [])).catch(() => setFavs([]));
  }, [isOwn, username, tab]);

  useEffect(() => {
    if (!profileUser || !Array.isArray(profileUser.favoredEntries)) return;
    setReceivedFavs(profileUser.favoredEntries);
    setReceivedFavTotal(
      typeof profileUser.favoriteCount === 'number'
        ? profileUser.favoriteCount
        : profileUser.favoredEntries.reduce((sum, item) => sum + item.favoriteCount, 0)
    );
  }, [profileUser]);

  useEffect(() => {
    if (!profileUser) return;
    setForm({
      full_name: profileUser.fullName || '',
      dept: profileUser.dept || '',
      grad_year: profileUser.gradYear || '',
      bio: profileUser.bio || '',
      relationship_status: profileUser.relationshipStatus || '',
      looking_for: profileUser.lookingFor || '',
      hometown: profileUser.hometown || '',
      dorm: profileUser.dorm || '',
      courses: profileUser.courses || '',
      quote: profileUser.quote || '',
      activities: profileUser.activities || '',
      website: profileUser.website || '',
      political_views: profileUser.politicalViews || '',
      favorite_music: profileUser.favoriteMusic || '',
      favorite_books: profileUser.favoriteBooks || '',
      favorite_movies: profileUser.favoriteMovies || '',
    });
  }, [profileUser]);

  const patchAttachments = (entry: NbEntry, attachments: NbAttachment[]) => {
    const next = { ...entry, attachments };
    onEntryUpdated?.(next);
    setFavs((prev) => prev.map((e) => (e.id === entry.id ? next : e)));
  };

  const saveOwnEntry = async (entryId: number) => {
    const content = editDraft.trim();
    if (!content || content.length > 10000) return;
    setSavingEntry(true);
    try {
      let updated = await api.updateEntry(entryId, content);
      if (editPendingAtts.length) {
        const added = await uploadPending(entryId, editPendingAtts);
        const attachments = [...(updated.attachments || []), ...added].map((a, i) => ({ ...a, n: i + 1 }));
        updated = { ...updated, attachments };
      }
      onEntryUpdated?.(updated);
      setFavs((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
      setEditingEntryId(null);
      setEditPendingAtts([]);
      onFlash('entry güncellendi');
    } catch (err: any) {
      onFlash(err.message || 'entry güncellenemedi');
    } finally {
      setSavingEntry(false);
    }
  };

  const deleteOwnEntry = async (entry: NbEntry) => {
    if (!window.confirm(`#${entry.id} çöp kutusuna taşınsın mı?`)) return;
    try {
      await api.deleteEntry(entry.id);
      onEntryDeleted?.(entry.id);
      setFavs((prev) => prev.filter((e) => e.id !== entry.id));
      if (editingEntryId === entry.id) {
        setEditingEntryId(null);
        setEditPendingAtts([]);
      }
      if (historyEntryId === entry.id) setHistoryEntryId(null);
      onFlash('entry çöp kutusuna taşındı');
    } catch (err: any) {
      onFlash(err.message || 'entry silinemedi');
    }
  };

  const voteEntry = async (entryId: number, direction: 'up' | 'down') => {
    if (!isLoggedIn) {
      onNeedLogin?.();
      onFlash('oy vermek için giriş yap');
      return;
    }
    try {
      const res = await api.vote(entryId, direction);
      const patch = (en: NbEntry) => (en.id === entryId ? { ...en, votes: res.score } : en);
      const cur = entries.find((e) => e.id === entryId);
      if (cur) onEntryUpdated?.(patch(cur));
      setFavs((prev) => prev.map(patch));
    } catch (err: any) {
      onFlash(err.message || 'oy verilemedi');
    }
  };

  const toggleFavorite = async (entryId: number) => {
    if (!isLoggedIn) {
      onNeedLogin?.();
      onFlash('favori için giriş yap');
      return;
    }
    try {
      const on = !!favorited[entryId];
      const res = on ? await api.unfavorite(entryId) : await api.favorite(entryId);
      setLocalFav((prev) => ({ ...prev, [entryId]: res.favorited }));
      onFavChange?.(entryId, res.favorited);
      if (!res.favorited) setFavs((prev) => prev.filter((e) => e.id !== entryId));
    } catch (err: any) {
      onFlash(err.message || 'favori güncellenemedi');
    }
  };

  const shareEntry = (entry: NbEntry) => {
    shareUrl(
      `${window.location.origin}/girdi/${entry.id}`,
      `${decodeText(entry.title) || 'entry'} #${entry.id}`,
      onFlash,
    );
  };

  const toggleEntryHistory = async (entryId: number) => {
    if (historyEntryId === entryId) {
      setHistoryEntryId(null);
      return;
    }
    setHistoryEntryId(entryId);
    setHistoryLoading(true);
    try {
      const res = await api.getRevisions(entryId);
      setRevisions(res.items || []);
    } catch (err: any) {
      onFlash(err.message || 'geçmiş yüklenemedi');
      setHistoryEntryId(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  if (!profileUser) {
    return <div className="px-4 py-10 text-sm text-metu-gray">profil yükleniyor…</div>;
  }

  const saveInfo = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, string | null> = {};
      Object.entries(form).forEach(([k, v]) => {
        const text = String(v ?? '').trim();
        payload[k] = text === '' ? null : text;
      });
      const updated = await api.updateMe(payload);
      onUpdated(updated);
      setEditing(false);
      onFlash('profil kaydedildi');
    } catch (err: any) {
      onFlash(err.message || 'kaydedilemedi');
    }
  };

  const onFile = async (file: File) => {
    if (!username) return;
    if (file.size > 2.4 * 1024 * 1024) {
      onFlash('fotoğraf 2.5MB altında olmalı');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('okunamadı'));
      reader.readAsDataURL(file);
    });
    try {
      const photo = await api.uploadPhoto(username, dataUrl, caption);
      setPhotos((prev) => [photo, ...prev]);
      setCaption('');
      onFlash('fotoğraf yüklendi');
    } catch (err: any) {
      onFlash(err.message || 'yüklenemedi');
    }
  };

  const openPhoto = async (id: number) => {
    try {
      const detail = await api.getPhoto(id);
      setActive(detail);
      setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, viewCount: detail.viewCount, commentCount: detail.commentCount } : p)));
    } catch (err: any) {
      onFlash(err.message || 'fotoğraf açılamadı');
    }
  };

  const removePhoto = async () => {
    if (!active || !isOwn) return;
    if (!window.confirm('bu fotoğraf silinsin mi?')) return;
    try {
      await api.deletePhoto(active.id);
      setPhotos((prev) => prev.filter((p) => p.id !== active.id));
      setActive(null);
      onFlash('fotoğraf silindi');
    } catch (err: any) {
      onFlash(err.message || 'silinemedi');
    }
  };

  const dropFav = async (id: number) => {
    try {
      await api.unfavorite(id);
      setFavs((prev) => prev.filter((e) => e.id !== id));
      onFavChange?.(id, false);
      onFlash('favorilerden çıkarıldı');
    } catch (err: any) {
      onFlash(err.message || 'favori kaldırılamadı');
    }
  };

  const photoIdOf = (url?: string | null) => {
    const m = /\/photos\/(\d+)\/file/.exec(url || '');
    return m ? Number(m[1]) : 0;
  };
  const isAvatarPhoto = (p: NbPhoto) => {
    const id = photoIdOf(profileUser.avatar);
    return id > 0 && id === p.id;
  };

  const chooseAvatar = async (photoId: number | null) => {
    try {
      const res = await api.setAvatar(photoId);
      onUpdated({ ...profileUser, avatar: res.avatar });
      onFlash(photoId ? 'profil fotoğrafı değişti' : 'profil fotoğrafı kaldırıldı');
    } catch (err: any) {
      onFlash(err.message || 'profil fotoğrafı değiştirilemedi');
    }
  };

  const toggleBadi = async () => {
    if (!username || badiBusy) return;
    setBadiBusy(true);
    try {
      const res = profileUser.following
        ? await api.unfollow(username)
        : await api.follow(username);
      onUpdated({
        ...profileUser,
        following: res.following,
        followerCount: res.followerCount,
      });
      onBadiChange?.();
      onFlash(res.following ? 'badi yapıldı' : 'badi çıkıldı');
    } catch (err: any) {
      onFlash(err.message || 'badi güncellenemedi');
    } finally {
      setBadiBusy(false);
    }
  };

  const sendComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!active || !comment.trim()) return;
    try {
      const saved = await api.commentPhoto(active.id, comment.trim());
      setActive({
        ...active,
        comments: [...(active.comments || []), saved],
        commentCount: (active.commentCount || 0) + 1,
      });
      setComment('');
    } catch (err: any) {
      onFlash(err.message || 'yorum gönderilemedi');
    }
  };

  const nick = decodeText(profileUser.username);
  const realName = decodeText(profileUser.fullName || '').trim();
  const tabs: [typeof tab, string][] = [
    ['wall', `yorumlar${wallCount ? ' ' + wallCount : ''}`],
    ['entries', "entry'ler"],
    ['photos', 'fotoğraflar'],
    ['recv', 'favorilenenler'],
    ...(isOwn ? [['favs', 'favorilerim'] as [typeof tab, string]] : []),
  ];

  return (
    <div className="nbk-page">
      <div className="nbk-card">
        <div className="nbk-titlebar">
          <span>{realName || `@${nick}`}</span>
          <small>neoprofile</small>
        </div>
        <div className="nbk-profile">
          <div className="nbk-left">
            <Avatar name={nick} src={profileUser.avatar} size={150} square />
            <ul className="nbk-links">
              {isLoggedIn && !isOwn && (
                <>
                  <li><button type="button" disabled={badiBusy} onClick={toggleBadi}>{profileUser.following ? 'badiliği bırak' : 'badi yap'}</button></li>
                  {onContinueMessage && <li><button type="button" onClick={() => onContinueMessage(profileUser.username, '')}>mesaj yaz</button></li>}
                </>
              )}
              {isOwn && (
                <>
                  <li><button type="button" onClick={() => setEditing(!editing)}>{editing ? 'vazgeç' : 'künyemi düzenle'}</button></li>
                  <li><button type="button" onClick={() => setTab('photos')}>fotoğraflarım / profil fotoğrafı</button></li>
                </>
              )}
            </ul>
            <p className="nbk-stats">
              {profileUser.entryCount ?? 0} entry<br />
              {profileUser.followerCount ?? 0} takipçi<br />
              {receivedFavTotal} favorilenme<br />
              {profileUser.photoCount ?? photos.length} fotoğraf
            </p>
          </div>
          <div className="nbk-right">
            <h1>{realName || `@${nick}`}</h1>
            {realName && <p className="nbk-nick">@{nick}</p>}
            {profileUser.quote && <p className="nbk-quote">“{decodeText(profileUser.quote)}”</p>}
            {editing && isOwn ? (
              <div className="mt-4">
            <form onSubmit={saveInfo} className="space-y-3">
              {[
                ['full_name', 'ad soyad'],
                ['dept', 'bölüm'],
                ['grad_year', 'mezuniyet'],
                ['hometown', 'memleket'],
                ['dorm', 'yurt / kaldığı yer'],
                ['courses', 'aldığı dersler'],
                ['activities', 'kulüp / faaliyet'],
                ['quote', 'favori söz'],
                ['political_views', 'siyasi görüş'],
                ['favorite_music', 'favori müzik'],
                ['favorite_books', 'favori kitaplar'],
                ['favorite_movies', 'favori filmler'],
                ['website', 'web'],
              ].map(([key, label]) => (
                <label key={key} className="block text-sm">
                  <span className="text-metu-gray">{label}</span>
                  <input
                    value={form[key] || ''}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="mt-1 w-full border border-metu-border bg-white px-3 py-2 outline-none focus:border-metu-red"
                  />
                </label>
              ))}
              <label className="block text-sm">
                <span className="text-metu-gray">ilişki durumu</span>
                <select value={form.relationship_status || ''} onChange={(e) => setForm({ ...form, relationship_status: e.target.value })} className="mt-1 w-full border border-metu-border bg-white px-3 py-2">
                  <option value="">belirtmek istemiyorum</option>
                  {Object.entries(REL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-metu-gray">aradığı</span>
                <select value={form.looking_for || ''} onChange={(e) => setForm({ ...form, looking_for: e.target.value })} className="mt-1 w-full border border-metu-border bg-white px-3 py-2">
                  <option value="">belirtmek istemiyorum</option>
                  {Object.entries(LOOK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-metu-gray">hakkında</span>
                <textarea value={form.bio || ''} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1 w-full border border-metu-border bg-white px-3 py-2 min-h-[90px]" />
              </label>
              <button className="px-4 py-2 bg-metu-red text-white text-sm">kaydet</button>
            </form>
              </div>
            ) : (
              <Kunye user={profileUser} empty={isOwn ? 'künyen boş. "künyemi düzenle" diyerek doldurabilirsin.' : undefined} />
            )}
          </div>
        </div>
      </div>

      <nav className="nbk-tabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={tab === key ? 'is-on' : ''}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'wall' && <section>{wall}</section>}

      {tab === 'recv' && (
        <section>
          <div className="mt-8">
            <h2 className="text-sm uppercase tracking-wider text-metu-gray mb-2">favorilenen entry'ler</h2>
            {receivedFavs.length === 0 && <p className="text-sm text-metu-gray">henüz favorilenmiş entry yok.</p>}
            {receivedFavs.map((item) => (
              <div key={item.id} className="py-2 border-b border-dotted border-metu-border">
                <div className="flex justify-between gap-3 text-sm">
                  <button type="button" onClick={() => onNavigateEntry(item.id)} className="text-left min-w-0 hover:text-metu-red">
                    {decodeText(item.title || '') || 'başlık'}
                    <span className="text-metu-gray"> #{item.id}</span>
                  </button>
                  <span className="shrink-0 text-metu-gray">{item.favoriteCount} favorilenme</span>
                </div>
                {item.excerpt ? <p className="text-[12px] text-metu-gray mt-0.5 truncate">{item.excerpt}</p> : null}
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === 'photos' && (
        <section>
          {isOwn && (
            <div className="mb-5 border border-dashed border-metu-border p-3">
              <p className="text-sm mb-2">albüme fotoğraf ekle</p>
              <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="kısa bir not (isteğe bağlı)" className="w-full border border-metu-border bg-white px-3 py-2 text-sm mb-2" />
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFile(file);
                e.target.value = '';
              }} />
            </div>
          )}
          {photos.length === 0 && <p className="text-sm text-metu-gray">henüz fotoğraf yok.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photos.map((p) => (
              <button key={p.id} onClick={() => openPhoto(p.id)} className="text-left group relative">
                <img src={thumbUrl(p.url, 384)} alt={p.caption || ''} loading="lazy" className="w-full aspect-square object-cover border border-metu-border bg-[#f3f3f3]" />
                {isAvatarPhoto(p) && <span className="nb-ava-flag">profil fotoğrafı</span>}
                <p className="text-[11px] text-metu-gray mt-1 truncate">{p.caption || 'fotoğraf'} · {p.commentCount} yorum · {p.viewCount} bakış</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === 'favs' && isOwn && (
        <section className="space-y-6">
          {favs.length === 0 && <p className="text-sm text-metu-gray">henüz favori entry yok. bir entry’nin altındaki ☆ fav ile ekleyebilirsin.</p>}
          {favs.map((entry) => {
            const editRange = formatEditRange(entry.date, entry.lastEditedAt || entry.updatedAt);
            return (
            <article key={entry.id} className="border-b border-metu-border pb-4">
              <button onClick={() => onNavigateTitle(entry.titleId)} className="text-metu-red text-sm hover:underline text-left">
                {decodeText(entry.title) || 'başlık'}
              </button>
              <EntryBody
                content={entry.content}
                onOpenTitle={openTitle}
                onOpenAttachment={(n) => setAttOpen({ entryId: entry.id, n, token: Date.now() })}
                onOpenUser={onNavigateUser}
              />
              <EntryAttachments
                entry={entry}
                isOwn={isOwn}
                isLoggedIn={isLoggedIn}
                openRequest={attOpen?.entryId === entry.id ? attOpen : null}
                onAttachmentsChange={(attachments) => patchAttachments(entry, attachments)}
                onNavigateUser={onNavigateUser}
                onFlash={onFlash}
              />
              <div className="mt-2 text-[11px] text-metu-gray flex justify-between gap-3">
                <span className="min-w-0">
                  {entry.anonymous ? <span>anonim</span> : entry.author ? <button onClick={() => onNavigateUser(entry.author!)} className="text-metu-red">@{entry.author}</button> : null}
                  {' '}
                  <span className="whitespace-nowrap">{editRange || formatDate(entry.date)}</span>
                </span>
                <span className="shrink-0 inline-flex items-center gap-3">
                  <ShareButton onClick={() => shareUrl(`${window.location.origin}/girdi/${entry.id}`, `${decodeText(entry.title) || 'entry'} #${entry.id}`, onFlash)} />
                  <button onClick={() => onNavigateEntry(entry.id)} className="hover:text-metu-red">#{entry.id}</button>
                  <button onClick={() => dropFav(entry.id)} className="text-metu-red">çıkar</button>
                  {isLoggedIn && entry.author && decodeText(entry.author) !== decodeText(me) && onSendMessage && onContinueMessage && (
                    <EntryMessage
                      entryId={entry.id}
                      author={decodeText(entry.author)}
                      onSend={onSendMessage}
                      onContinue={onContinueMessage}
                    />
                  )}
                </span>
              </div>
            </article>
            );
          })}
        </section>
      )}

      {tab === 'entries' && (
        <section className="space-y-6">
          {entries.filter((entry) => !entry.anonymous).length === 0 && <p className="text-sm text-metu-gray">henüz hiç entry girilmemiş.</p>}
          {entries.filter((entry) => !entry.anonymous).map((entry, idx) => {
            const editingThis = editingEntryId === entry.id;
            const ownEntry = isOwn || !!entry.mine || (!!me && !!entry.author && decodeText(entry.author) === decodeText(me));
            return (
              <article key={entry.id} className="group nb-card nb-entry">
                <button onClick={() => onNavigateTitle(entry.titleId)} className="text-metu-red text-sm hover:underline mb-2 text-left">
                  {idx + 1}. {decodeText(entry.title) || 'başlık'}
                </button>
                {editingThis ? (
                  <div className="nb-compose nb-entry-body">
                    <ComposerTools
                      textareaRef={editRef}
                      value={editDraft}
                      onChange={(value) => setEditDraft(lowerEntry(value))}
                      ekCount={(entry.attachments?.length || 0) + editPendingAtts.length}
                      pendingCount={editPendingAtts.length}
                      onOpenEk={() => editEkRef.current?.()}
                    />
                    <textarea
                      ref={editRef}
                      value={editDraft}
                      onChange={onEntryInput(setEditDraft)}
                      className="nb-input min-h-[120px] resize-none"
                      maxLength={10000}
                    />
                    <AttachmentComposer
                      items={editPendingAtts}
                      onChange={setEditPendingAtts}
                      existingCount={entry.attachments?.length || 0}
                      onInsertRef={(n) => insertAtCaret(editRef, editDraft, (value) => setEditDraft(lowerEntry(value)), `(ek: ${n})`)}
                      onFlash={onFlash}
                      openRef={editEkRef}
                    />
                    <div className="nb-compose-actions text-[12px]">
                      <button
                        type="button"
                        disabled={savingEntry || !editDraft.trim()}
                        onClick={() => saveOwnEntry(entry.id)}
                        className="text-metu-red hover:underline disabled:opacity-40"
                      >
                        {savingEntry ? 'kaydediliyor…' : 'kaydet'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingEntryId(null); setEditPendingAtts([]); }}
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
                        content={entry.content}
                        onOpenTitle={openTitle}
                        onOpenAttachment={(n) => setAttOpen({ entryId: entry.id, n, token: Date.now() })}
                        onOpenUser={onNavigateUser}
                      />
                    </div>
                    <EntryAttachments
                      entry={entry}
                      isOwn={ownEntry}
                      isLoggedIn={isLoggedIn}
                      openRequest={attOpen?.entryId === entry.id ? attOpen : null}
                      onAttachmentsChange={(attachments) => patchAttachments(entry, attachments)}
                      onNavigateUser={onNavigateUser}
                      onFlash={onFlash}
                    />
                    <EntryBar
                      entry={entry}
                      own={ownEntry}
                      isLoggedIn={isLoggedIn}
                      favorited={!!favorited[entry.id]}
                      historyOpen={historyEntryId === entry.id}
                      onVote={voteEntry}
                      onShare={shareEntry}
                      onFavorite={toggleFavorite}
                      onEdit={(en) => { setEditingEntryId(en.id); setEditDraft(lowerEntry(en.content)); setHistoryEntryId(null); setEditPendingAtts([]); }}
                      onToggleHistory={toggleEntryHistory}
                      onDelete={(en) => void deleteOwnEntry(en)}
                      onOpenUser={onNavigateUser}
                      onOpenEntry={onNavigateEntry}
                      onSendMessage={onSendMessage}
                      onContinueMessage={onContinueMessage}
                    />
                  </>
                )}
                {ownEntry && historyEntryId === entry.id && (
                  <EntryHistory items={revisions} loading={historyLoading} onOpenTitle={openTitle} onOpenUser={onNavigateUser} />
                )}
              </article>
            );
          })}
        </section>
      )}

      {active && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={() => setActive(null)}>
          <div className="bg-metu-bg w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto border border-metu-border" onClick={(e) => e.stopPropagation()}>
            <img src={active.url} alt="" className="w-full max-h-[50vh] object-contain bg-black" />
            <div className="p-4">
              <div className="flex justify-between gap-3">
                <p className="serif">{active.caption || 'fotoğraf'}</p>
                <div className="flex gap-3 text-sm">
                  {isOwn && (isAvatarPhoto(active)
                    ? <button onClick={() => chooseAvatar(null)} className="text-metu-gray hover:text-metu-red">profil fotoğrafını kaldır</button>
                    : <button onClick={() => chooseAvatar(active.id)} className="text-metu-red">profil fotoğrafı yap</button>)}
                  {isOwn && <button onClick={removePhoto} className="text-metu-red">sil</button>}
                  <button onClick={() => setActive(null)} className="text-metu-gray">kapat</button>
                </div>
              </div>
              <p className="text-[11px] text-metu-gray mt-1">{formatDate(active.date)} · {active.viewCount} bakış</p>

              {isOwn && active.viewers && (
                <div className="mt-4">
                  <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-1">bakanlar</h3>
                  {active.viewers.length === 0 && <p className="text-sm text-metu-gray">henüz kimse bakmamış.</p>}
                  <ul className="text-sm space-y-1">
                    {active.viewers.map((v, i) => (
                      <li key={i}>
                        {v.username ? <button onClick={() => onNavigateUser(v.username!)} className="text-metu-red">@{v.username}</button> : 'anonim'}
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
                      {c.author ? <button onClick={() => onNavigateUser(c.author!)} className="text-metu-red">@{c.author}</button> : 'anonim'}
                      <span className="mx-1 text-metu-gray">·</span>
                      {c.content}
                    </p>
                  ))}
                </div>
                {isLoggedIn ? (
                  <form onSubmit={sendComment} className="mt-3 flex gap-2">
                    <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="bir satır bırak…" className="flex-1 border border-metu-border bg-white px-3 py-2 text-sm" />
                    <button className="px-3 py-2 bg-metu-red text-white text-sm">yaz</button>
                  </form>
                ) : (
                  <p className="text-sm text-metu-gray mt-2">yorum için giriş yapmalısın.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
