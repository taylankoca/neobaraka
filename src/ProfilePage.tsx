import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, formatDate, decodeText, type NbEntry, type NbPhoto, type NbUser } from './api';

const REL: Record<string, string> = {
  single: 'bekar',
  relationship: 'ilişkisi var',
  complicated: 'karmaşık',
  engaged: 'nişanlı',
  married: 'evli',
  open: 'açık ilişki',
  looking: 'arayışta',
};

const LOOK: Record<string, string> = {
  friendship: 'arkadaşlık',
  dating: 'flört',
  serious: 'ciddi ilişki',
  roommate: 'oda arkadaşı',
  network: 'network / kariyer',
};

type Props = {
  profileUser: NbUser | null;
  entries: NbEntry[];
  isOwn: boolean;
  isLoggedIn: boolean;
  onNavigateTitle: (titleId?: number | null) => void;
  onNavigateEntry: (id: number) => void;
  onNavigateUser: (username: string) => void;
  onUpdated: (user: NbUser) => void;
  onFlash: (msg: string) => void;
  onFavChange?: (id: number, on: boolean) => void;
  onMessage?: (username: string) => void;
};

export default function ProfilePage({
  profileUser,
  entries,
  isOwn,
  isLoggedIn,
  onNavigateTitle,
  onNavigateEntry,
  onNavigateUser,
  onUpdated,
  onFlash,
  onFavChange,
  onMessage,
}: Props) {
  const [tab, setTab] = useState<'info' | 'photos' | 'entries' | 'favs'>('info');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<NbPhoto[]>([]);
  const [favs, setFavs] = useState<NbEntry[]>([]);
  const [active, setActive] = useState<NbPhoto | null>(null);
  const [comment, setComment] = useState('');
  const [caption, setCaption] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const username = profileUser?.username || '';

  useEffect(() => {
    if (!username) return;
    api.getPhotos(username).then((r) => setPhotos(r.items || [])).catch(() => setPhotos([]));
    setEditing(false);
    setTab('info');
  }, [username]);

  useEffect(() => {
    if (!isOwn) {
      setFavs([]);
      if (tab === 'favs') setTab('info');
      return;
    }
    if (tab !== 'favs') return;
    api.getFavorites().then((r) => setFavs(r.items || [])).catch(() => setFavs([]));
  }, [isOwn, username, tab]);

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

  if (!profileUser) {
    return <div className="px-4 py-10 text-sm text-metu-gray">profil yükleniyor…</div>;
  }

  const rows: [string, string | null | undefined][] = [
    ['ad', profileUser.fullName],
    ['bölüm', profileUser.dept],
    ['mezuniyet', profileUser.gradYear],
    ['ilişki durumu', profileUser.relationshipStatus ? REL[profileUser.relationshipStatus] || profileUser.relationshipStatus : null],
    ['aradığı', profileUser.lookingFor ? LOOK[profileUser.lookingFor] || profileUser.lookingFor : null],
    ['memleket', profileUser.hometown],
    ['yurt / kaldığı yer', profileUser.dorm],
    ['aldığı dersler', profileUser.courses],
    ['kulüp / faaliyet', profileUser.activities],
    ['siyasi görüş', profileUser.politicalViews],
    ['favori müzik', profileUser.favoriteMusic],
    ['favori kitaplar', profileUser.favoriteBooks],
    ['favori filmler', profileUser.favoriteMovies],
    ['web', profileUser.website],
  ];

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

  return (
    <div className="nb-page">
      <header className="border-b border-metu-border pb-4 mb-5">
        <p className="text-[11px] tracking-[0.2em] uppercase text-metu-gray">yazar sayfası</p>
        <h1 className="text-3xl sm:text-4xl mt-1">@{decodeText(profileUser.username)}</h1>
        {profileUser.quote && <p className="serif italic text-[1.05rem] mt-2 text-metu-gray">“{profileUser.quote}”</p>}
        <p className="text-sm text-metu-gray mt-2">
          {profileUser.entryCount ?? 0} entry · {profileUser.followerCount ?? 0} takipçi · {profileUser.photoCount ?? photos.length} fotoğraf
        </p>
        {profileUser.bio && <p className="mt-3 nb-justify text-sm leading-relaxed">{profileUser.bio}</p>}
        {isLoggedIn && !isOwn && onMessage && (
          <button
            type="button"
            className="mt-4 nb-btn"
            onClick={() => onMessage(profileUser.username)}
          >
            mesaj yaz
          </button>
        )}
      </header>

      <nav className="flex gap-4 text-sm border-b border-metu-border mb-5 overflow-x-auto">
        {(isOwn ? (['info', 'photos', 'entries', 'favs'] as const) : (['info', 'photos', 'entries'] as const)).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-2 shrink-0 ${tab === t ? 'text-metu-red border-b border-metu-red' : 'text-metu-gray'}`}
          >
            {t === 'info' ? 'künye' : t === 'photos' ? 'fotoğraflar' : t === 'favs' ? 'favoriler' : "entry'ler"}
          </button>
        ))}
      </nav>

      {tab === 'info' && (
        <section>
          {isOwn && (
            <div className="mb-3 text-right">
              <button onClick={() => setEditing(!editing)} className="text-sm text-metu-red underline underline-offset-2">
                {editing ? 'vazgeç' : 'düzenle'}
              </button>
            </div>
          )}
          {editing && isOwn ? (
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
          ) : (
            <div>
              {rows.filter(([, v]) => v).length === 0 && <p className="text-sm text-metu-gray">henüz künye doldurulmamış.</p>}
              {rows.map(([label, value]) => value ? (
                <div key={label} className="info-row">
                  <span className="text-metu-gray">{label}</span>
                  <span>{value}</span>
                </div>
              ) : null)}
            </div>
          )}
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
              <button key={p.id} onClick={() => openPhoto(p.id)} className="text-left group">
                <img src={p.url} alt={p.caption || ''} className="w-full aspect-square object-cover border border-metu-border bg-[#ece4d4]" />
                <p className="text-[11px] text-metu-gray mt-1 truncate">{p.caption || 'fotoğraf'} · {p.commentCount} yorum · {p.viewCount} bakış</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === 'favs' && isOwn && (
        <section className="space-y-6">
          {favs.length === 0 && <p className="text-sm text-metu-gray">henüz favori entry yok. bir entry’nin altındaki ☆ fav ile ekleyebilirsin.</p>}
          {favs.map((entry) => (
            <article key={entry.id} className="border-b border-metu-border pb-4">
              <button onClick={() => onNavigateTitle(entry.titleId)} className="text-metu-red text-sm hover:underline text-left">
                {decodeText(entry.title) || 'başlık'}
              </button>
              <p className="entry-body mt-1">{entry.content}</p>
              <div className="mt-2 text-[11px] text-metu-gray flex justify-between gap-3">
                <span>
                  {entry.author ? <button onClick={() => onNavigateUser(entry.author!)} className="text-metu-red">@{entry.author}</button> : null}
                  {' '}{formatDate(entry.date)}
                </span>
                <span className="shrink-0">
                  <button onClick={() => onNavigateEntry(entry.id)} className="hover:text-metu-red">#{entry.id}</button>
                  <button onClick={() => dropFav(entry.id)} className="ml-3 text-metu-red">çıkar</button>
                </span>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'entries' && (
        <section className="space-y-6">
          {entries.length === 0 && <p className="text-sm text-metu-gray">henüz hiç entry girilmemiş.</p>}
          {entries.map((entry, idx) => (
            <article key={entry.id} className="border-b border-metu-border pb-4">
              <button onClick={() => onNavigateTitle(entry.titleId)} className="text-metu-red text-sm hover:underline">
                {idx + 1}. {decodeText(entry.title) || 'başlık'}
              </button>
              <p className="entry-body mt-1">{entry.content}</p>
              <div className="mt-2 text-[11px] text-metu-gray flex justify-between">
                <span>{formatDate(entry.date)}</span>
                <button onClick={() => onNavigateEntry(entry.id)}>#{entry.id}</button>
              </div>
            </article>
          ))}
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
