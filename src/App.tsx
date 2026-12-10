import { useState, useEffect, useMemo, useRef, FormEvent } from 'react';
import {
  Search, Menu, User, Bell, ArrowLeft, Home, ZoomIn, ZoomOut, Maximize, RectangleHorizontal, RectangleVertical,
  CircleUserRound, UserRound, Settings, LogOut, LogIn, UserPlus, Trash2,
  Plus, Minus, Star, Pencil, History as HistoryIcon,
} from 'lucide-react';
import Avatar from './Avatar';
import NotificationsPage from './NotificationsPage';
import { motion } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import NeoChat, { type ChatHandoff } from './NeoChat';
import NeoBook from './NeoBook';
import NeoCourse from './NeoCourse';
import NeoAi from './NeoAi';
import EntryMessage from './EntryMessage';
import SettingsPage from './SettingsPage';
import TrashPage from './TrashPage';
import EntryHistory from './EntryHistory';
import EntryBody from './EntryBody';
import ComposerTools, { insertAtCaret } from './ComposerTools';
import AttachmentComposer, { uploadPending, type PendingAttachment } from './AttachmentComposer';
import EntryAttachments from './EntryAttachments';
import { applySeo, DEFAULT_DESCRIPTION, stripEntryText } from './seo';
import { lowerEntry, onEntryInput } from './entryCase';
import { ShareButton, shareUrl } from './share';
import { TermsArticles, TermsScroll, TERMS_VERSION } from './terms';
import {
  api,
  clearSession,
  decodeText,
  formatDate,
  formatEditRange,
  getStoredUser,
  setSession,
  type NbAttachment,
  type NbEntry,
  type NbNotification,
  type NbRevision,
  type NbTitle,
  type NbTitleDetail,
  type NbUser,
} from './api';

type View = 'home' | 'profile' | 'notifications' | 'settings' | 'trash' | 'login' | 'signup' | 'forgot-password' | 'verify' | 'reset' | 'terms' | 'chat' | 'book' | 'course' | 'ai';
type SidebarTab = 'all' | 'badi';
const SHOW_SIDEBAR_BADI_TAB = false;
const SHOW_NEOCOURSE = false;

const startedVerify = new Set<string>();

type HomeBoot = { titles: NbTitle[]; total: number; title: NbTitleDetail | null };

function claimHomeBoot(): Promise<HomeBoot | null> | null {
  const w = window as Window & { __nbHome?: Promise<HomeBoot | null> };
  const pending = w.__nbHome;
  if (!pending) return null;
  delete w.__nbHome;
  return pending;
}

function embeddedHome(): HomeBoot | null {
  const path = window.location.pathname;
  if (path !== '/' && path !== '') return null;
  const node = document.getElementById('nb-home');
  if (!node?.textContent) return null;
  try {
    const data = JSON.parse(node.textContent) as HomeBoot;
    if (!data?.title?.id || !Array.isArray(data.titles) || !data.titles.length) return null;
    return data;
  } catch {
    return null;
  }
}

function metuEmailReason(email: string): string | null {
  const value = email.trim().toLowerCase();
  const at = value.lastIndexOf('@');
  if (at < 0) return 'geçerli bir e-posta gir';
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (domain !== 'metu.edu.tr') return 'kayıt yalnızca @metu.edu.tr ile açık';
  if (/^e\d{5,9}$/.test(local)) return 'öğrenci numaralı kutu (e123456) kabul edilmez; ad.soyad adresini kullan';
  if (/\d/.test(local)) return 'e-postada rakam olamaz';
  if (!local.includes('.')) return 'ad.soyad@metu.edu.tr biçiminde gir';
  if (!/^[a-z]{2,}(?:-[a-z]{2,})*(?:\.[a-z]{2,}(?:-[a-z]{2,})*)+$/.test(local)) {
    return 'ad.soyad@metu.edu.tr biçiminde, yalnızca harf ve nokta';
  }
  return null;
}

const FONT_KEY = 'nb_font';
const FONT_MIN = 13;
const FONT_MAX = 22;
const FRAME_KEY = 'nb_frame';
type FrameMode = 'sheet' | 'wide' | 'full';

function readFrame(): FrameMode {
  try {
    const v = localStorage.getItem(FRAME_KEY);
    if (v === 'sheet' || v === 'wide' || v === 'full') return v;
  } catch {
    /* ignore */
  }
  return 'sheet';
}

function readFontSize() {
  try {
    const n = parseInt(localStorage.getItem(FONT_KEY) || '16', 10);
    if (Number.isFinite(n)) return Math.min(FONT_MAX, Math.max(FONT_MIN, n));
  } catch {
    /* ignore */
  }
  return 16;
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [seed] = useState(embeddedHome);
  const [titles, setTitles] = useState<NbTitle[]>(seed?.titles ?? []);
  const [titlePage, setTitlePage] = useState(1);
  const [titleTotal, setTitleTotal] = useState(seed?.total ?? 0);
  const [titlesReady, setTitlesReady] = useState(!!seed?.titles?.length);
  const [titlesBlink, setTitlesBlink] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<NbTitleDetail | null>(seed?.title ?? null);
  const [bkzFrom, setBkzFrom] = useState<{ id: number; title: string; slug: string } | null>(null);
  const [popular, setPopular] = useState<NbEntry[]>([]);
  const [badi, setBadi] = useState<NbEntry[]>([]);
  const [soloEntry, setSoloEntry] = useState<NbEntry | null>(null);
  const [user, setUser] = useState<NbUser | null>(getStoredUser());
  const [view, setView] = useState<View>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [suggestIndex, setSuggestIndex] = useState(-1);
  const [remoteSuggest, setRemoteSuggest] = useState<NbTitle[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('all');
  const [chatHandoff, setChatHandoff] = useState<ChatHandoff | null>(null);
  const [bookUser, setBookUser] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<{ username: string } | null>(null);
  const [newEntryContent, setNewEntryContent] = useState('');
  const [authError, setAuthError] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupDone, setSignupDone] = useState('');
  const [termsRead, setTermsRead] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [forgotDone, setForgotDone] = useState('');
  const [verifyNote, setVerifyNote] = useState('doğrulanıyor…');
  const [resetPassword, setResetPassword] = useState('');
  const [resetDone, setResetDone] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [notifications, setNotifications] = useState<NbNotification[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [entryCount, setEntryCount] = useState<number | null>(null);
  const [freshNotifs, setFreshNotifs] = useState<Set<number>>(new Set());
  const [notifsLoading, setNotifsLoading] = useState(false);
  const viewRef = useRef<View>('home');
  const openNotifsRef = useRef<() => void>(() => undefined);
  const [profileEntries, setProfileEntries] = useState<NbEntry[]>([]);
  const [profileUser, setProfileUser] = useState<NbUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState('');
  const [favorited, setFavorited] = useState<Record<number, boolean>>({});
  const [fontSize, setFontSize] = useState(readFontSize);
  const [frame, setFrame] = useState<FrameMode>(readFrame);
  const [asHidden, setAsHidden] = useState(false);
  const composeRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const composeEkRef = useRef<(() => void) | null>(null);
  const editEkRef = useRef<(() => void) | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);
  const [historyEntryId, setHistoryEntryId] = useState<number | null>(null);
  const [revisions, setRevisions] = useState<NbRevision[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pendingAtts, setPendingAtts] = useState<PendingAttachment[]>([]);
  const [editPendingAtts, setEditPendingAtts] = useState<PendingAttachment[]>([]);
  const [attOpen, setAttOpen] = useState<{ entryId: number; n: number; token: number } | null>(null);

  const isLoggedIn = !!user;

  const bumpFont = (dir: -1 | 1) => {
    setFontSize((prev) => Math.min(FONT_MAX, Math.max(FONT_MIN, prev + dir)));
  };

  const loadFavorites = () => {
    api.getFavorites()
      .then((r) => {
        const map: Record<number, boolean> = {};
        (r.items || []).forEach((e) => { map[e.id] = true; });
        setFavorited(map);
      })
      .catch(() => undefined);
  };

  const showFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(''), 3500);
  };

  const titlesReq = useRef(0);
  const skipTitleLoad = useRef(false);
  const homeBoot = useRef<Promise<HomeBoot | null> | null | undefined>(undefined);
  if (homeBoot.current === undefined) {
    homeBoot.current = claimHomeBoot();
    if (homeBoot.current || seed?.title) skipTitleLoad.current = true;
  }
  const titleBlinkRef = useRef(0);
  const loadTitles = async (q = '', page = 1, fresh = false) => {
    const token = ++titlesReq.current;
    try {
      const res = await api.getTitles(q, page, fresh);
      if (token !== titlesReq.current) return [];
      const items = res.items || [];
      setTitles(items);
      setTitleTotal(typeof res.total === 'number' ? res.total : items.length);
      return items;
    } finally {
      if (token === titlesReq.current) setTitlesReady(true);
    }
  };

  const loadPopular = async () => {
    const res = await api.getPopular(25);
    setPopular(res.items || []);
  };

  const loadBadi = async () => {
    if (!getStoredUser()) {
      setBadi([]);
      return;
    }
    try {
      const res = await api.getBadi(50);
      setBadi(res.items || []);
    } catch {
      setBadi([]);
    }
  };

  const loadTitleDetail = async (idOrSlug: string | number, opts?: { stay?: boolean }) => {
    const detail = await api.getTitle(idOrSlug, 'old', opts);
    if (detail.redirect && detail.fromId && detail.fromTitle) {
      const from = {
        id: detail.fromId,
        title: detail.fromTitle,
        slug: detail.fromSlug || String(detail.fromId),
      };
      setBkzFrom(from);
      const key = detail.slug || String(detail.id);
      navigate(`/baslik/${encodeURIComponent(key)}`, { replace: true, state: { bkzFrom: from } });
    } else if (opts?.stay) {
      setBkzFrom(null);
    }
    setSelectedTitle(detail);
    return detail;
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--nb-base', `${fontSize}px`);
    try { localStorage.setItem(FONT_KEY, String(fontSize)); } catch { /* ignore */ }
  }, [fontSize]);

  useEffect(() => {
    try { localStorage.setItem(FRAME_KEY, frame); } catch { /* ignore */ }
  }, [frame]);

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/yazar/')) {
      const name = profileUser?.username || selectedUser?.username || '';
      const bits = [profileUser?.fullName, profileUser?.dept, profileUser?.bio].filter(Boolean);
      applySeo({
        title: name ? `@${decodeText(name)}` : 'profil',
        description: String(bits[0] ? bits.join(' · ') : DEFAULT_DESCRIPTION),
        path,
        type: 'profile',
      });
      return;
    }
    if (path.startsWith('/girdi/')) {
      const id = path.replace('/girdi/', '').split('/')[0];
      const found = popular.find((e) => String(e.id) === id)
        || badi.find((e) => String(e.id) === id)
        || selectedTitle?.entries.find((e) => String(e.id) === id)
        || (soloEntry && String(soloEntry.id) === id ? soloEntry : null);
      const entryName = found ? decodeText(found.title || selectedTitle?.title || '') : '';
      applySeo({
        title: entryName ? `${entryName} #${id}` : `#${id}`,
        description: found ? stripEntryText(found.content) : DEFAULT_DESCRIPTION,
        path,
        type: 'article',
      });
      return;
    }
    if (path.startsWith('/baslik/') && selectedTitle?.title) {
      const first = selectedTitle.entries?.[0]?.content;
      applySeo({
        title: decodeText(selectedTitle.title),
        description: first ? stripEntryText(first) : DEFAULT_DESCRIPTION,
        path,
        type: 'article',
      });
      return;
    }
    let page = '';
    if (view === 'login') page = 'giriş';
    else if (view === 'signup') page = 'kayıt';
    else if (view === 'terms') page = 'sözleşme';
    else if (view === 'forgot-password') page = 'şifre';
    else if (view === 'verify') page = 'doğrulama';
    else if (view === 'reset') page = 'şifre';
    else if (view === 'chat') page = 'neochat';
    else if (view === 'book') page = bookUser ? `neoprofile · @${decodeText(bookUser)}` : 'neoprofile';
    else if (view === 'course') page = 'neocourse';
    else if (view === 'ai') page = 'neobaraka ai';
    else if (view === 'notifications') page = 'bildirimler';
    else if (view === 'settings') page = 'ayarlar';
    else if (view === 'trash') page = 'çöp kutusu';
    else if (view === 'profile') {
      const name = profileUser?.username || selectedUser?.username || user?.username;
      page = name ? `@${decodeText(name)}` : 'profil';
    } else if (searchQuery.startsWith('#')) page = searchQuery;
    applySeo({
      title: page || undefined,
      description: DEFAULT_DESCRIPTION,
      path,
    });
  }, [view, location.pathname, selectedTitle, profileUser, selectedUser?.username, user?.username, searchQuery, popular, badi, soloEntry]);

  useEffect(() => {
    const q = decodeText(searchQuery).trim();
    const next = !q || q.startsWith('#') || q.startsWith('@') ? '' : q;
    const timer = window.setTimeout(() => setDebouncedQuery(next), next ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const titleQueryRef = useRef(debouncedQuery);
  useEffect(() => {
    if (skipTitleLoad.current) {
      skipTitleLoad.current = false;
      titleQueryRef.current = debouncedQuery;
      return;
    }
    if (titleQueryRef.current !== debouncedQuery) {
      titleQueryRef.current = debouncedQuery;
      if (titlePage !== 1) {
        setTitlePage(1);
        return;
      }
    }
    loadTitles(debouncedQuery, titlePage).catch(() => showFlash('başlıklar yüklenemedi'));
  }, [debouncedQuery, titlePage]);

  useEffect(() => {
    const boot = homeBoot.current;
    if (!boot) return;
    let live = true;
    boot.then((data) => {
      if (!live) return;
      homeBoot.current = null;
      if (data?.titles?.length) {
        setTitles(data.titles);
        setTitleTotal(typeof data.total === 'number' ? data.total : data.titles.length);
        setTitlesReady(true);
      } else {
        loadTitles('', 1).catch(() => showFlash('başlıklar yüklenemedi'));
      }
      const detail = data?.title;
      if (detail?.id) setSelectedTitle((current) => current ?? detail);
    }).catch(() => {
      if (live) loadTitles('', 1).catch(() => showFlash('başlıklar yüklenemedi'));
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    loadPopular().catch(() => undefined);
    if (getStoredUser()) {
      api.me()
        .then((me) => {
          setUser(me);
          const token = localStorage.getItem('nb_token');
          if (token) setSession(token, me);
          loadFavorites();
          loadBadi();
        })
        .catch(() => {
          clearSession();
          setUser(null);
        });
    }
  }, []);

  useEffect(() => {
    const path = location.pathname;
    if (path === '/neobook' || path.startsWith('/neobook/')) {
      navigate(path.replace('/neobook', '/neoprofile'), { replace: true });
      return;
    }
    if (path.startsWith('/baslik/')) {
      const slug = decodeText(path.replace('/baslik/', '').split('/')[0]);
      const stay = new URLSearchParams(location.search).get('stay') === '1';
      const fromState = (location.state as { bkzFrom?: { id: number; title: string; slug: string } } | null)?.bkzFrom || null;
      setView('home');
      setSearchQuery('');
      loadTitleDetail(slug, { stay })
        .then((detail) => {
          if (detail.redirect) return;
          if (fromState) setBkzFrom(fromState);
          else if (!stay) setBkzFrom(null);
        })
        .catch(() => showFlash('başlık bulunamadı'));
    } else if (path.startsWith('/girdi/')) {
      const id = path.replace('/girdi/', '').split('/')[0];
      setSearchQuery(`#${id}`);
      setView('home');
    } else if (path.startsWith('/yazar/')) {
      const username = decodeText(path.replace('/yazar/', '').split('/')[0]);
      navigate(`/neoprofile/${encodeURIComponent(username)}`, { replace: true });
    } else if (path === '/neochat') {
      setView('chat');
    } else if (path === '/neoprofile' || path.startsWith('/neoprofile/')) {
      const name = decodeText(path.replace('/neoprofile', '').split('/').filter(Boolean)[0] || '');
      setBookUser(name || null);
      setView('book');
    } else if (path === '/neocourse' || path.startsWith('/neocourse/')) {
      if (!SHOW_NEOCOURSE) {
        navigate('/', { replace: true });
        return;
      }
      setView('course');
    } else if (path === '/ai') {
      setView('ai');
    } else if (path === '/mesajlar') {
      navigate('/neochat', { replace: true });
    } else if (path === '/bildirimler') {
      setView('notifications');
    } else if (path === '/profil') {
      const mine = user?.username || (() => {
        try { return JSON.parse(localStorage.getItem('nb_user') || 'null')?.username as string | undefined; } catch { return undefined; }
      })();
      navigate(mine ? `/neoprofile/${encodeURIComponent(decodeText(mine))}` : '/neoprofile', { replace: true });
    } else if (path === '/ayarlar') {
      setView('settings');
    } else if (path === '/cop' || path === '/cop-kutusu') {
      setView('trash');
    } else if (path.startsWith('/dogrula/')) {
      setView('verify');
    } else if (path.startsWith('/sifre/')) {
      setView('reset');
    } else if (path === '/giris') {
      setView('login');
    } else if (path === '/kayit') {
      setView('signup');
    } else if (path === '/sozlesme') {
      setView('terms');
    } else if (path === '/') {
      setView('home');
      if (titles.length && !selectedTitle) {
        loadTitleDetail(titles[0].id).catch(() => undefined);
      }
    }
  }, [location.pathname, location.search, location.state]);

  useEffect(() => {
    if (view !== 'signup') return;
    setTermsRead(false);
    setTermsAccepted(false);
  }, [view]);

  useEffect(() => {
    const path = location.pathname;
    if (!path.startsWith('/dogrula/')) return;
    const token = decodeURIComponent(path.replace('/dogrula/', '').split('/')[0] || '');
    if (!token) {
      setVerifyNote('bağlantı eksik.');
      return;
    }
    if (startedVerify.has(token)) return;
    startedVerify.add(token);
    setVerifyNote('doğrulanıyor…');
    api.verifyEmail(token)
      .then((res) => {
        setSession(res.token, res.user);
        setUser(res.user);
        loadFavorites();
        loadBadi();
        setVerifyNote('e-posta doğrulandı.');
        window.setTimeout(() => navigate('/'), 700);
      })
      .catch((err: any) => {
        startedVerify.delete(token);
        setVerifyNote(err.message || 'doğrulama başarısız');
      });
  }, [location.pathname]);

  useEffect(() => {
    if (!searchQuery.startsWith('#')) {
      setSoloEntry(null);
      return;
    }
    const entryId = parseInt(searchQuery.slice(1), 10);
    if (!Number.isFinite(entryId)) {
      setSoloEntry(null);
      return;
    }
    const existing = popular.find((e) => e.id === entryId)
      || badi.find((e) => e.id === entryId)
      || selectedTitle?.entries.find((e) => e.id === entryId)
      || null;
    if (existing) {
      setSoloEntry(existing);
      return;
    }
    let cancelled = false;
    api.getEntry(entryId)
      .then((entry) => {
        if (!cancelled) setSoloEntry(entry);
      })
      .catch(() => {
        if (!cancelled) setSoloEntry(null);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery]);

  useEffect(() => {
    if (location.pathname === '/' && titles.length && !selectedTitle) {
      loadTitleDetail(titles[0].id).catch(() => undefined);
    }
  }, [titles, location.pathname]);

  useEffect(() => {
    viewRef.current = view;
    if (view === 'notifications' && isLoggedIn) openNotifsRef.current();
    if (view === 'profile') {
      const username = selectedUser?.username || user?.username;
      if (username) {
        api.getUser(username, true)
          .then((u) => {
            setProfileUser(u);
            setProfileEntries(u.entries || []);
          })
          .catch(() => {
            setProfileUser({ id: 0, username });
            setProfileEntries([]);
          });
      }
    }
  }, [view, selectedUser, isLoggedIn, user?.username]);

  useEffect(() => {
    if (!isLoggedIn) {
      setUnreadMessages(0);
      return;
    }
    let stop = false;
    const pull = () => {
      api.peekUnreadMessages()
        .then((r) => {
          if (!stop) setUnreadMessages(r.unread || 0);
        })
        .catch(() => undefined);
    };
    pull();
    const timer = window.setInterval(pull, 20000);
    window.addEventListener('focus', pull);
    return () => {
      stop = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', pull);
    };
  }, [isLoggedIn]);

  useEffect(() => {
    let stop = false;
    const pull = () => {
      api.getStats()
        .then((r) => {
          if (stop) return;
          if (Number.isFinite(r.members)) setMemberCount(r.members);
          if (Number.isFinite(r.entries)) setEntryCount(r.entries);
        })
        .catch(() => undefined);
    };
    pull();
    const timer = window.setInterval(pull, 120000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  const openNotifs = () => {
    setNotifsLoading(true);
    api.getNotifications()
      .then((r) => {
        const items = r.items || [];
        setNotifications(items);
        setFreshNotifs(new Set(items.filter((n) => n.isRead === false).map((n) => n.id)));
        if ((r.unreadCount || 0) > 0) {
          api.markNotificationsRead().then(() => setUnreadNotifs(0)).catch(() => undefined);
        } else {
          setUnreadNotifs(0);
        }
      })
      .catch(() => setNotifications([]))
      .finally(() => setNotifsLoading(false));
  };
  openNotifsRef.current = openNotifs;

  useEffect(() => {
    if (!isLoggedIn) {
      setUnreadNotifs(0);
      return;
    }
    let stop = false;
    const pull = () => {
      api.peekUnreadNotifications()
        .then((r) => {
          if (stop) return;
          const count = r.unreadCount || 0;
          if (viewRef.current === 'notifications') {
            if (count > 0) openNotifsRef.current();
          } else {
            setUnreadNotifs(count);
          }
        })
        .catch(() => undefined);
    };
    pull();
    const timer = window.setInterval(pull, 30000);
    window.addEventListener('focus', pull);
    return () => {
      stop = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', pull);
    };
  }, [isLoggedIn]);

  const navigateToTitle = (title: NbTitle | NbTitleDetail, opts?: { stay?: boolean }) => {
    const key = title.slug || String(title.id);
    const q = opts?.stay ? '?stay=1' : '';
    setBkzFrom(null);
    navigate(`/baslik/${encodeURIComponent(key)}${q}`);
  };

  const openTitleByName = async (raw: string) => {
    const name = decodeText(raw).toLowerCase().trim();
    if (!name) return;
    const local = titles.find((t) => decodeText(t.title).toLowerCase() === name);
    if (local) {
      navigateToTitle(local);
      return;
    }
    try {
      const res = await api.getTitles(name);
      const hit = (res.items || []).find((t) => decodeText(t.title).toLowerCase() === name);
      if (hit) {
        navigateToTitle(hit);
        return;
      }
    } catch {
      /* keep query */
    }
    setSearchQuery(name);
    setSearchFocus(false);
    if (location.pathname !== '/') navigate('/');
  };

  const navigateToEntry = (id: number) => {
    navigate(`/girdi/${id}`);
  };

  const navigateToUser = (username: string) => {
    navigate(`/neoprofile/${encodeURIComponent(decodeText(username))}`);
  };

  const navigateToView = (v: View) => {
    switch (v) {
      case 'home':
        setSearchQuery('');
        setSearchFocus(false);
        navigate('/');
        break;
      case 'profile': navigate(user?.username ? `/neoprofile/${encodeURIComponent(decodeText(user.username))}` : '/neoprofile'); break;
      case 'settings': navigate('/ayarlar'); break;
      case 'trash': navigate('/cop'); break;
      case 'chat': navigate('/neochat'); break;
      case 'book': navigate('/neoprofile'); break;
      case 'course':
        if (!SHOW_NEOCOURSE) { navigate('/'); break; }
        navigate('/neocourse', { replace: location.pathname.startsWith('/neocourse') });
        break;
      case 'ai': navigate('/ai'); break;
      case 'notifications': navigate('/bildirimler'); break;
      case 'login': navigate('/giris'); break;
      case 'signup': navigate('/kayit'); break;
      case 'terms': navigate('/sozlesme'); break;
      default: navigate('/');
    }
  };

  const filteredTitles = useMemo(() => {
    const q = decodeText(searchQuery).toLowerCase().trim();
    if (!q || q.startsWith('#') || q.startsWith('@')) return titles;
    return titles.filter((t) => decodeText(t.title).toLowerCase().includes(q));
  }, [searchQuery, titles]);

  const suggestions = useMemo(() => {
    const q = decodeText(searchQuery).toLowerCase().trim();
    if (!q || q.startsWith('#') || q.startsWith('@')) return [];
    const seen = new Set<number>();
    const out: NbTitle[] = [];
    const hyphen = q.replace(/\s+/g, '-');
    for (const t of [...remoteSuggest, ...titles]) {
      const label = decodeText(t.title).toLowerCase();
      const slug = (t.slug || '').toLowerCase();
      if (!label.includes(q) && !slug.includes(hyphen)) continue;
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push({ ...t, title: decodeText(t.title) });
    }
    out.sort((a, b) => {
      const al = decodeText(a.title).toLowerCase();
      const bl = decodeText(b.title).toLowerCase();
      const rank = (s: string) => (s === q ? 0 : s.startsWith(q) ? 1 : 2);
      const d = rank(al) - rank(bl);
      if (d !== 0) return d;
      if (al.length !== bl.length) return al.length - bl.length;
      return al.localeCompare(bl, 'tr');
    });
    return out.slice(0, 8);
  }, [searchQuery, titles, remoteSuggest]);

  const exactTitle = useMemo(() => {
    const q = decodeText(searchQuery).toLowerCase().trim();
    if (!q || q.startsWith('#') || q.startsWith('@')) return null;
    const match = (t: NbTitle) => decodeText(t.title).toLowerCase() === q;
    return suggestions.find(match) || titles.find(match) || remoteSuggest.find(match) || null;
  }, [searchQuery, suggestions, titles, remoteSuggest]);

  const canCreateFromQuery = !!decodeText(searchQuery).trim()
    && !searchQuery.startsWith('#')
    && !searchQuery.startsWith('@')
    && !exactTitle;

  const currentUser = user || { username: '', fullName: '' };

  useEffect(() => {
    setSuggestIndex(-1);
    const q = decodeText(searchQuery).trim();
    if (!q || q.startsWith('#') || q.startsWith('@')) {
      setRemoteSuggest([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api.getTitles(q).then((r) => setRemoteSuggest(r.items || [])).catch(() => setRemoteSuggest([]));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const pickTitle = (title: NbTitle) => {
    setSearchQuery('');
    setSearchFocus(false);
    setRemoteSuggest([]);
    navigateToTitle(title);
  };

  const submitSearch = () => {
    const q = decodeText(searchQuery).trim();
    if (q.startsWith('@') && q.length > 1) {
      navigateToUser(q.slice(1).toLowerCase());
      setSearchQuery('');
      setSearchFocus(false);
      return;
    }
    if (q.startsWith('#')) {
      setSearchFocus(false);
      return;
    }
    if (suggestIndex >= 0 && suggestions[suggestIndex]) {
      pickTitle(suggestions[suggestIndex]);
      return;
    }
    if (exactTitle) {
      pickTitle(exactTitle);
      return;
    }
    setSearchFocus(false);
    if (location.pathname !== '/') navigate('/');
  };

  const handleCreateTitle = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEntryContent.trim() || !searchQuery.trim() || !isLoggedIn) return;
    setLoading(true);
    try {
      const created = await api.createTitle(decodeText(searchQuery).toLowerCase().trim());
      const entry = await api.createEntry(created.id, newEntryContent.trim(), asHidden);
      if (pendingAtts.length) {
        try {
          await uploadPending(entry.id, pendingAtts);
        } catch (err: any) {
          showFlash(err.message || 'ekler yüklenemedi');
        }
      }
      setTitlePage(1);
      await loadTitles('', 1);
      await loadPopular();
      setNewEntryContent('');
      setPendingAtts([]);
      setAsHidden(false);
      setSearchQuery('');
      navigateToTitle(created);
    } catch (err: any) {
      showFlash(err.message || 'başlık oluşturulamadı');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEntry = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEntryContent.trim() || !selectedTitle || !isLoggedIn) return;
    setLoading(true);
    try {
      const entry = await api.createEntry(selectedTitle.id, newEntryContent.trim(), asHidden);
      if (pendingAtts.length) {
        try {
          await uploadPending(entry.id, pendingAtts);
        } catch (err: any) {
          showFlash(err.message || 'ekler yüklenemedi');
        }
      }
      await loadTitleDetail(selectedTitle.id, {
        stay: new URLSearchParams(location.search).get('stay') === '1',
      });
      await loadTitles(debouncedQuery, titlePage);
      setNewEntryContent('');
      setPendingAtts([]);
      setAsHidden(false);
      requestAnimationFrame(() => {
        const reel = document.querySelector<HTMLElement>('.nb-reel');
        const cards = reel?.querySelectorAll<HTMLElement>('article.nb-card');
        if (reel && cards?.length && reel.scrollHeight > reel.clientHeight + 1) {
          cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const main = document.querySelector('main');
        if (main) main.scrollTo({ top: main.scrollHeight, behavior: 'smooth' });
      });
    } catch (err: any) {
      showFlash(err.message || 'entry gönderilemedi');
    } finally {
      setLoading(false);
    }
  };

  const isOwnEntry = (entry: NbEntry) =>
    !!user && (!!entry.mine || decodeText(user.username) === decodeText(entry.author));

  const renderIdentity = () => (
    <div className="mb-3">
      <div className="flex items-center gap-3 text-[12px]" role="group" aria-label="kimlik">
        <button
          type="button"
          aria-pressed={!asHidden}
          onClick={() => setAsHidden(false)}
          className={`pb-0.5 ${!asHidden ? 'text-metu-red border-b border-metu-red' : 'text-metu-gray hover:text-metu-red'}`}
        >
          @{decodeText(user?.username || '')}
        </button>
        <button
          type="button"
          aria-pressed={asHidden}
          onClick={() => setAsHidden(true)}
          className={`pb-0.5 ${asHidden ? 'text-metu-red border-b border-metu-red' : 'text-metu-gray hover:text-metu-red'}`}
        >
          gizli
        </button>
      </div>
      {asHidden && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-metu-gray">
          gizli, nick'inin diğer yazarlara görünmemesidir. kayıt durur: yönetim ve adli bir talep kimliği görür. gizli diye kimseye hakaret etmeyelim, kimseyi tehdit etmeyelim, suç işlemeyelim :)
        </p>
      )}
    </div>
  );

  const patchEntryInLists = (updated: NbEntry) => {
    setSelectedTitle((prev) =>
      prev
        ? {
            ...prev,
            entries: prev.entries.map((en) => (en.id === updated.id ? { ...en, ...updated } : en)),
          }
        : prev
    );
    setPopular((prev) => prev.map((en) => (en.id === updated.id ? { ...en, ...updated } : en)));
    setBadi((prev) => prev.map((en) => (en.id === updated.id ? { ...en, ...updated } : en)));
    setSoloEntry((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
    setProfileEntries((prev) => prev.map((en) => (en.id === updated.id ? { ...en, ...updated } : en)));
  };

  const patchEntryAttachments = (entryId: number, attachments: NbAttachment[]) => {
    const patch = (en: NbEntry) => (en.id === entryId ? { ...en, attachments } : en);
    setSelectedTitle((prev) =>
      prev ? { ...prev, entries: prev.entries.map(patch) } : prev,
    );
    setPopular((prev) => prev.map(patch));
    setBadi((prev) => prev.map(patch));
    setSoloEntry((prev) => (prev ? patch(prev) : prev));
    setProfileEntries((prev) => prev.map(patch));
  };

  const startEditEntry = (entry: NbEntry) => {
    setEditingEntryId(entry.id);
    setEditDraft(lowerEntry(entry.content));
    setEditPendingAtts([]);
    setHistoryEntryId(null);
  };

  const saveEditEntry = async (entryId: number) => {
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
      patchEntryInLists(updated);
      setEditingEntryId(null);
      setEditPendingAtts([]);
      showFlash('entry güncellendi');
    } catch (err: any) {
      showFlash(err.message || 'entry güncellenemedi');
    } finally {
      setSavingEntry(false);
    }
  };

  const removeEntryFromLists = (entryId: number) => {
    setSelectedTitle((prev) =>
      prev ? { ...prev, entries: prev.entries.filter((en) => en.id !== entryId) } : prev,
    );
    setPopular((prev) => prev.filter((en) => en.id !== entryId));
    setBadi((prev) => prev.filter((en) => en.id !== entryId));
    setSoloEntry((prev) => (prev && prev.id === entryId ? null : prev));
    setProfileEntries((prev) => prev.filter((en) => en.id !== entryId));
    setTitles((prev) => prev.map((t) => (
      selectedTitle && t.id === selectedTitle.id
        ? { ...t, entryCount: Math.max(0, (t.entryCount || 0) - 1) }
        : t
    )));
  };

  const deleteOwnEntry = async (entry: NbEntry) => {
    if (!window.confirm(`#${entry.id} çöp kutusuna taşınsın mı?`)) return;
    try {
      await api.deleteEntry(entry.id);
      removeEntryFromLists(entry.id);
      if (editingEntryId === entry.id) {
        setEditingEntryId(null);
        setEditPendingAtts([]);
      }
      if (historyEntryId === entry.id) setHistoryEntryId(null);
      showFlash('entry çöp kutusuna taşındı');
    } catch (err: any) {
      showFlash(err.message || 'entry silinemedi');
    }
  };

  const toggleHistory = async (entryId: number) => {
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
      showFlash(err.message || 'geçmiş yüklenemedi');
      setHistoryEntryId(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleVote = async (entryId: number, direction: 'up' | 'down') => {
    if (!isLoggedIn) {
      navigateToView('login');
      return;
    }
    try {
      const res = await api.vote(entryId, direction);
      if (selectedTitle) {
        setSelectedTitle({
          ...selectedTitle,
          entries: selectedTitle.entries.map((en) => en.id === entryId ? { ...en, votes: res.score } : en),
        });
      }
      await loadPopular();
    } catch (err: any) {
      showFlash(err.message || 'oy verilemedi');
    }
  };

  const handleFavorite = async (entryId: number) => {
    if (!isLoggedIn) {
      navigateToView('login');
      return;
    }
    try {
      const currently = !!favorited[entryId];
      const res = currently ? await api.unfavorite(entryId) : await api.favorite(entryId);
      setFavorited((prev) => ({ ...prev, [entryId]: res.favorited }));
    } catch (err: any) {
      showFlash(err.message || 'favori güncellenemedi');
    }
  };

  const sendToAuthor = async (username: string, body: string) => {
    const to = decodeText(username).replace(/^@/, '').trim().toLowerCase();
    if (!to || to === decodeText(user?.username || '')) {
      showFlash('kendine mesaj atamazsın');
      throw new Error('kendine mesaj atamazsın');
    }
    try {
      await api.sendMessage(to, body);
    } catch (err: any) {
      showFlash(err.message || 'mesaj gönderilemedi');
      throw err;
    }
  };

  const continueChat = (username: string, draft: string) => {
    const nick = decodeText(username).replace(/^@/, '').trim().toLowerCase();
    if (!nick || nick === decodeText(user?.username || '')) {
      showFlash('kendine mesaj atamazsın');
      return;
    }
    setChatHandoff({ token: Date.now(), username: nick, draft });
    navigate('/neochat');
  };

  const handleUserClick = (username: string | null) => {
    if (!username) return;
    navigateToUser(username);
  };

  const handleLogout = async () => {
    try { await api.logout(); } catch { /* token already invalid */ }
    clearSession();
    setUser(null);
    setFavorited({});
    setBadi([]);
    setSidebarTab('all');
    navigateToView('home');
    setChatHandoff(null);
    setSelectedUser(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.login(loginEmail.trim(), loginPassword);
      setSession(res.token, res.user);
      setUser(res.user);
      setLoginPassword('');
      setUnverifiedEmail('');
      loadFavorites();
      loadBadi();
      navigate('/');
    } catch (err: any) {
      if (err.code === 'email_unverified') {
        setUnverifiedEmail(loginEmail.trim().toLowerCase());
      }
      setAuthError(err.message || 'giriş başarısız');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSignupDone('');
    const mailReason = metuEmailReason(signupEmail);
    if (mailReason) {
      setAuthError(mailReason);
      return;
    }
    if (signupPassword.length < 8) {
      setAuthError('şifre en az 8 karakter olmalı');
      return;
    }
    if (!termsRead || !termsAccepted) {
      setAuthError('sözleşmeyi sonuna kadar okuyup kabul etmeden kayıt olunamaz');
      return;
    }
    setLoading(true);
    try {
      const res = await api.signup({
        username: signupUsername.trim().toLowerCase(),
        email: signupEmail.trim().toLowerCase(),
        password: signupPassword,
        termsAccepted: true,
        termsVersion: TERMS_VERSION,
      });
      setSignupPassword('');
      setSignupDone(res.message || 'doğrulama maili gönderildi');
    } catch (err: any) {
      setAuthError(err.message || 'kayıt başarısız');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setForgotDone('');
    const email = loginEmail.trim().toLowerCase();
    if (!email) {
      setAuthError('e-posta gir');
      return;
    }
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      setForgotDone(res.message || 'adres kayıtlıysa mail gönderildi');
    } catch (err: any) {
      setAuthError(err.message || 'gönderilemedi');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setResetDone('');
    if (resetPassword.length < 8) {
      setAuthError('şifre en az 8 karakter olmalı');
      return;
    }
    const token = decodeURIComponent(location.pathname.replace('/sifre/', '').split('/')[0] || '');
    if (!token) {
      setAuthError('bağlantı eksik');
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword(token, resetPassword);
      setResetPassword('');
      setResetDone(res.message || 'şifre güncellendi');
    } catch (err: any) {
      setAuthError(err.message || 'sıfırlama başarısız');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (email: string) => {
    setAuthError('');
    try {
      const res = await api.resendVerification(email);
      showFlash(res.message || 'mail gönderildi');
    } catch (err: any) {
      setAuthError(err.message || 'gönderilemedi');
    }
  };

  const shareTitle = () => {
    if (!selectedTitle) return;
    const title = decodeText(selectedTitle.title);
    const url = `${window.location.origin}/baslik/${encodeURIComponent(selectedTitle.slug || String(selectedTitle.id))}`;
    shareUrl(url, title, showFlash);
  };

  const shareEntry = (entry: NbEntry) => {
    const title = decodeText(entry.title || selectedTitle?.title || `#${entry.id}`);
    shareUrl(`${window.location.origin}/girdi/${entry.id}`, `${title} #${entry.id}`, showFlash);
  };

  const renderEntry = (entry: NbEntry, idx?: number) => {
    const own = isOwnEntry(entry);
    const editing = editingEntryId === entry.id;
    const edited = (entry.revisionCount ?? 0) > 0;
    const editRange = formatEditRange(entry.date, entry.lastEditedAt || entry.updatedAt);
    return (
      <article
        key={entry.id}
        className="group nb-card nb-entry"
      >
        {typeof idx === 'number' && selectedTitle && (
          <span className="nb-card-count" aria-hidden="true">{idx + 1} / {selectedTitle.entries.length}</span>
        )}
        {editing ? (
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
              onFlash={showFlash}
              openRef={editEkRef}
            />
            <div className="nb-compose-actions text-[12px]">
              <button
                type="button"
                disabled={savingEntry || !editDraft.trim()}
                onClick={() => saveEditEntry(entry.id)}
                className="text-metu-red hover:underline disabled:opacity-40"
              >
                {savingEntry ? 'kaydediliyor…' : 'kaydet'}
              </button>
              <button
                type="button"
                onClick={() => { setEditingEntryId(null); setEditPendingAtts([]); }}
                className="hover:text-metu-red"
              >
                vazgeç
              </button>
            </div>
          </div>
        ) : (
          <div className="nb-card-body nb-entry-body text-[15px] leading-relaxed text-metu-text">
            <EntryBody
              prefix={typeof idx === 'number' ? `${idx + 1}.` : undefined}
              content={entry.content}
              onOpenTitle={openTitleByName}
              onOpenUser={(username) => handleUserClick(username)}
              onOpenAttachment={(n) => setAttOpen({ entryId: entry.id, n, token: Date.now() })}
            />
          </div>
        )}
        {!editing && (<>
        <EntryAttachments
          entry={entry}
          isOwn={own}
          isLoggedIn={isLoggedIn}
          openRequest={attOpen?.entryId === entry.id ? attOpen : null}
          onAttachmentsChange={(attachments) => patchEntryAttachments(entry.id, attachments)}
          onNavigateUser={(username) => handleUserClick(username)}
          onFlash={showFlash}
        />
          <footer className="nb-entry-bar nb-card-foot">
            <div className="nb-actions">
              <div className="nb-vote" role="group" aria-label="oylama">
                <button
                  type="button"
                  onClick={() => handleVote(entry.id, 'up')}
                  className="nb-key nb-vote-btn nb-vote-up nb-tip"
                  data-tip="artı oy ver"
                  aria-label="artı oy ver"
                >
                  <Plus size={15} strokeWidth={3} aria-hidden />
                </button>
                <span className="nb-vote-count" aria-label={`${entry.votes} oy`}>{entry.votes}</span>
                <button
                  type="button"
                  onClick={() => handleVote(entry.id, 'down')}
                  className="nb-key nb-vote-btn nb-vote-down nb-tip"
                  data-tip="eksi oy ver"
                  aria-label="eksi oy ver"
                >
                  <Minus size={15} strokeWidth={3} aria-hidden />
                </button>
              </div>
              <div className="nb-keys">
              <ShareButton iconOnly onClick={() => shareEntry(entry)} />
              {isLoggedIn && (
                <>
                  <button
                    type="button"
                    onClick={() => handleFavorite(entry.id)}
                    className={`nb-key nb-key-fav nb-tip ${favorited[entry.id] ? 'is-on' : ''}`}
                    data-tip={favorited[entry.id] ? 'favorilerden çıkar' : 'favorilere ekle'}
                    aria-label={favorited[entry.id] ? 'favorilerden çıkar' : 'favorilere ekle'}
                    aria-pressed={!!favorited[entry.id]}
                  >
                    <Star size={15} fill={favorited[entry.id] ? 'currentColor' : 'none'} aria-hidden />
                  </button>
                  {entry.author && !own && (
                    <EntryMessage
                      asKey
                      entryId={entry.id}
                      author={decodeText(entry.author)}
                      onSend={sendToAuthor}
                      onContinue={continueChat}
                    />
                  )}
                  {own && (
                    <button
                      type="button"
                      onClick={() => startEditEntry(entry)}
                      className="nb-key nb-tip"
                      data-tip="düzenle"
                      aria-label="düzenle"
                    >
                      <Pencil size={15} aria-hidden />
                    </button>
                  )}
                  {own && (edited || historyEntryId === entry.id) && (
                    <button
                      type="button"
                      onClick={() => toggleHistory(entry.id)}
                      className={`nb-key nb-tip ${historyEntryId === entry.id ? 'is-on' : ''}`}
                      data-tip={historyEntryId === entry.id ? 'geçmişi kapat' : 'düzenleme geçmişi'}
                      aria-label={historyEntryId === entry.id ? 'geçmişi kapat' : 'düzenleme geçmişi'}
                      aria-pressed={historyEntryId === entry.id}
                    >
                      <HistoryIcon size={15} aria-hidden />
                    </button>
                  )}
                  {own && (
                    <button
                      type="button"
                      onClick={() => void deleteOwnEntry(entry)}
                      className="nb-key nb-tip"
                      data-tip="sil"
                      aria-label="sil"
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  )}
                </>
              )}
              </div>
            </div>
            <div className="nb-entry-by">
              <div className="nb-entry-by-text">
                {entry.author ? (
                  <button
                    type="button"
                    onClick={() => handleUserClick(entry.author)}
                    className="nb-entry-name nb-entry-nick nb-tip nb-tip-end"
                    data-tip={[
                      `@${decodeText(entry.author)} profiline git`,
                      [entry.authorDept, entry.authorGradYear].filter(Boolean).join(' · '),
                    ].filter(Boolean).join('\n')}
                  >
                    @{decodeText(entry.author)}
                  </button>
                ) : entry.anonymous ? (
                  <span className="nb-entry-name nb-entry-nick nb-entry-who-anon">anonim</span>
                ) : null}
                <span className="nb-entry-meta">
                  <span>{editRange || formatDate(entry.date)}</span>
                  <button
                    type="button"
                    onClick={() => navigateToEntry(entry.id)}
                    className="nb-entry-id nb-tip nb-tip-end"
                    data-tip="bu girdiye git"
                  >
                    #{entry.id}
                  </button>
                </span>
              </div>
              {entry.author ? (
                <button
                  type="button"
                  onClick={() => handleUserClick(entry.author)}
                  className="nb-entry-ava"
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <Avatar name={decodeText(entry.author)} src={entry.authorAvatar} size={34} />
                </button>
              ) : entry.anonymous ? (
                <Avatar name={null} size={34} />
              ) : null}
            </div>
          </footer>
        </>)}
        {own && historyEntryId === entry.id && (
          <EntryHistory items={revisions} loading={historyLoading} onOpenTitle={openTitleByName} onOpenUser={(u) => handleUserClick(u)} />
        )}
      </article>
    );
  };

  const renderContent = () => {
    if (view === 'login') {
      return (
        <div className="min-h-full flex items-center justify-center px-4">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full nb-paper">
            <div className="p-8">
              <div className="mb-8">
                <p className="text-[11px] tracking-[0.25em] uppercase text-metu-gray">odtü sözlüğü</p>
                <h1 className="text-3xl mt-1">neobaraka</h1>
                <p className="text-metu-gray text-sm mt-1">dijital hafıza ve sözlük</p>
              </div>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs text-metu-gray mb-1">e-posta</label>
                  <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required className="nb-input" placeholder="e-posta" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs text-metu-gray">şifre</label>
                    <button type="button" onClick={() => setView('forgot-password')} className="text-[11px] text-metu-red hover:underline">şifremi unuttum</button>
                  </div>
                  <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required className="nb-input" placeholder="••••••••" />
                </div>
                {authError && <p className="text-sm text-metu-red">{authError}</p>}
                {unverifiedEmail && (
                  <button type="button" className="text-sm text-metu-red hover:underline" onClick={() => handleResend(unverifiedEmail)}>
                    doğrulama mailini yeniden gönder
                  </button>
                )}
                <button type="submit" disabled={loading} className="nb-btn w-full">
                  {loading ? 'giriş yapılıyor...' : 'giriş yap'}
                </button>
              </form>
              <div className="mt-8 pt-5 border-t border-metu-border text-sm text-metu-gray space-y-3">
                <p>henüz yazar değil misin? <button onClick={() => navigateToView('signup')} className="text-metu-red hover:underline">kayıt ol</button></p>
                <p><button type="button" onClick={() => navigate('/sozlesme')} className="text-xs hover:text-metu-red">kullanıcı sözleşmesi</button></p>
                <button onClick={() => navigate('/')} className="text-xs hover:text-metu-red">vazgeç, sadece okumak istiyorum</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'forgot-password') {
      return (
        <div className="min-h-full flex items-center justify-center px-4">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full nb-paper">
            <div className="p-8">
              <div className="mb-8">
                <h1 className="text-3xl">şifremi unuttum</h1>
                <p className="text-metu-gray text-sm mt-1">kayıtlı e-posta adresine bağlantı gider</p>
              </div>
              {forgotDone ? (
                <p className="text-sm">{forgotDone}</p>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs text-metu-gray mb-1">e-posta</label>
                    <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required className="nb-input" placeholder="e-posta" />
                  </div>
                  {authError && <p className="text-sm text-metu-red">{authError}</p>}
                  <button type="submit" disabled={loading} className="nb-btn w-full">
                    {loading ? 'gönderiliyor…' : 'bağlantı gönder'}
                  </button>
                </form>
              )}
              <div className="mt-8 pt-5 border-t border-metu-border">
                <button onClick={() => setView('login')} className="text-sm text-metu-red hover:underline">giriş ekranına dön</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'verify') {
      return (
        <div className="min-h-full flex items-center justify-center px-4">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full nb-paper">
            <div className="p-8">
              <h1 className="text-3xl mb-3">e-posta doğrulama</h1>
              <p className="text-sm text-metu-gray">{verifyNote}</p>
              <button onClick={() => navigateToView('login')} className="mt-6 text-sm text-metu-red hover:underline">giriş</button>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'reset') {
      return (
        <div className="min-h-full flex items-center justify-center px-4">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full nb-paper">
            <div className="p-8">
              <h1 className="text-3xl mb-2">yeni şifre</h1>
              {resetDone ? (
                <p className="text-sm">{resetDone} <button type="button" className="text-metu-red hover:underline" onClick={() => navigateToView('login')}>giriş yap</button></p>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs text-metu-gray mb-1">yeni şifre</label>
                    <input type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} required minLength={8} className="nb-input" />
                  </div>
                  {authError && <p className="text-sm text-metu-red">{authError}</p>}
                  <button type="submit" disabled={loading} className="nb-btn w-full">{loading ? 'kaydediliyor…' : 'şifreyi güncelle'}</button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'signup') {
      return (
        <div className="min-h-full flex items-center justify-center px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl w-full nb-paper">
            <div className="p-8">
              <div className="mb-8">
                <p className="text-[11px] tracking-[0.25em] uppercase text-metu-gray">odtü sözlüğü</p>
                <h1 className="text-3xl mt-1">yazar ol</h1>
                <p className="text-metu-gray text-sm mt-1">yalnızca ad.soyad@metu.edu.tr — öğrenci numaralı adres kabul edilmez</p>
              </div>
              {signupDone ? (
                <div className="space-y-4 text-sm">
                  <p>{signupDone}</p>
                  <p className="text-metu-gray">mail gelmezse spam klasörüne bak veya giriş ekranından yeniden gönder.</p>
                  <button type="button" className="nb-btn w-full" onClick={() => navigateToView('login')}>girişe dön</button>
                </div>
              ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs text-metu-gray mb-1">kullanıcı adı</label>
                  <input type="text" value={signupUsername} onChange={(e) => setSignupUsername(e.target.value)} required className="nb-input" placeholder="hocam..." />
                </div>
                <div>
                  <label className="block text-xs text-metu-gray mb-1">odtü e-posta</label>
                  <input type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} required className="nb-input" placeholder="ali.yilmaz@metu.edu.tr" />
                  <p className="text-[11px] text-metu-gray mt-1">e123456@metu.edu.tr kabul edilmez.</p>
                </div>
                <div>
                  <label className="block text-xs text-metu-gray mb-1">şifre (en az 8)</label>
                  <input type="password" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} required minLength={8} className="nb-input" placeholder="••••••••" />
                </div>
                <div>
                  <p className="text-xs text-metu-gray mb-2">kullanıcı sözleşmesi</p>
                  <TermsScroll completed={termsRead} onComplete={() => setTermsRead(true)} />
                  <label className={`mt-3 flex items-start gap-2 text-sm ${termsRead ? 'text-metu-text' : 'text-metu-gray'}`}>
                    <input
                      type="checkbox"
                      className="mt-1 disabled:cursor-not-allowed"
                      checked={termsAccepted}
                      disabled={!termsRead}
                      onChange={(e) => setTermsAccepted(e.target.checked && termsRead)}
                    />
                    <span>sözleşmeyi sonuna kadar okudum, 18 yaşını doldurdum, kabul ediyorum.</span>
                  </label>
                  <p className="text-[11px] text-metu-gray mt-1">
                    <a href="/sozlesme" target="_blank" rel="noreferrer" className="nb-link">tam metin</a>
                  </p>
                </div>
                {authError && <p className="text-sm text-metu-red">{authError}</p>}
                <button type="submit" disabled={loading || !termsRead || !termsAccepted} className="nb-btn w-full">
                  {loading ? 'kaydediliyor...' : !termsRead ? 'önce sözleşmeyi oku' : !termsAccepted ? 'sözleşmeyi kabul et' : 'kayıt ol'}
                </button>
              </form>
              )}
              <div className="mt-8 pt-5 border-t border-metu-border text-sm text-metu-gray space-y-3">
                <p>zaten yazar mısın? <button onClick={() => navigateToView('login')} className="text-metu-red hover:underline">giriş yap</button></p>
                <button onClick={() => navigateToView('home')} className="text-xs hover:text-metu-red">vazgeç, sadece okumak istiyorum</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'terms') {
      return (
        <div className="min-h-full px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto w-full nb-paper">
            <div className="p-8">
              <TermsArticles />
              <div className="mt-8 pt-5 border-t border-metu-border flex flex-wrap gap-4 text-sm">
                <button type="button" className="nb-btn" onClick={() => navigateToView('signup')}>kayıt ol</button>
                <button type="button" className="nb-ghost" onClick={() => navigateToView('home')}>sözlüğe dön</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    switch (view) {
      case 'settings':
        if (!isLoggedIn) {
          return (
            <div className="nb-page">
              <h1 className="text-2xl mb-3">ayarlar</h1>
              <p className="text-sm text-metu-gray">
                ayarlar için{' '}
                <button type="button" className="text-metu-red hover:underline" onClick={() => navigateToView('login')}>giriş yap</button>.
              </p>
            </div>
          );
        }
        return <SettingsPage onFlash={showFlash} />;
      case 'trash':
        if (!isLoggedIn) {
          return (
            <div className="nb-page">
              <h1 className="text-2xl mb-3">çöp kutusu</h1>
              <p className="text-sm text-metu-gray">
                çöp kutusu için{' '}
                <button type="button" className="text-metu-red hover:underline" onClick={() => navigateToView('login')}>giriş yap</button>.
              </p>
            </div>
          );
        }
        return (
          <TrashPage
            onFlash={showFlash}
            onOpenTitleName={openTitleByName}
            onNavigateUser={(username) => handleUserClick(username)}
          />
        );
      case 'notifications':
        return (
          <NotificationsPage
            items={notifications}
            fresh={freshNotifs}
            loading={notifsLoading}
            onUser={navigateToUser}
            onEntry={navigateToEntry}
            onOpen={(n) => {
              if (n.entryId) navigateToEntry(n.entryId);
              else if (n.type === 'entry_moved' && (n.slug || n.titleId)) {
                navigate(`/baslik/${encodeURIComponent(n.slug || String(n.titleId))}`);
              }
              else if (n.type === 'message' && n.user) continueChat(n.user, '');
              else if (n.type === 'neobook') navigate(`/neoprofile/${encodeURIComponent(decodeText(currentUser.username))}`);
              else if (n.type === 'follow' || n.type === 'mention') {
                if (n.user) navigateToUser(n.user);
              } else navigateToView('profile');
            }}
          />
        );
      default:
        if (searchQuery.startsWith('#')) {
          const entryId = parseInt(searchQuery.slice(1), 10);
          const found = popular.find((e) => e.id === entryId)
            || badi.find((e) => e.id === entryId)
            || selectedTitle?.entries.find((e) => e.id === entryId)
            || (soloEntry?.id === entryId ? soloEntry : null);
          if (!isNaN(entryId) && found) {
            return (
              <div className="nb-page">
                <div className="flex items-center gap-2 mb-6">
                  <button onClick={() => setSearchQuery('')} className="text-metu-gray hover:text-metu-red"><ArrowLeft size={18} /></button>
              <h1 className="text-2xl">{decodeText(found.title || selectedTitle?.title || '')} <span className="text-metu-gray font-normal text-lg">#{found.id}</span></h1>
                </div>
                {renderEntry(found)}
              </div>
            );
          }
        }

        if (canCreateFromQuery) {
          const related = filteredTitles;
          const qLabel = decodeText(searchQuery).trim();
          return (
            <div className="nb-page">
              <h2 className="text-2xl mb-2">“{qLabel}”</h2>
              <p className="text-metu-gray mb-8">bu isimde bir başlık henüz yok. ilk entry'yi sen girmek ister misin?</p>
              {isLoggedIn ? (
                <div className="border-t border-metu-border pt-5">
                  <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-3">ilk entry'yi gir</h3>
                  <form onSubmit={handleCreateTitle}>
                    {renderIdentity()}
                    <div className="nb-compose">
                    <ComposerTools
                      textareaRef={composeRef}
                      value={newEntryContent}
                      onChange={(value) => setNewEntryContent(lowerEntry(value))}
                      ekCount={pendingAtts.length}
                      pendingCount={pendingAtts.length}
                      onOpenEk={() => composeEkRef.current?.()}
                    />
                    <textarea ref={composeRef} value={newEntryContent} onChange={onEntryInput(setNewEntryContent)} placeholder="hocam bu başlığın ilk entry'si ne olsun?" className="nb-input min-h-[140px] resize-none" />
                    <AttachmentComposer
                      items={pendingAtts}
                      onChange={setPendingAtts}
                      onInsertRef={(n) => insertAtCaret(composeRef, newEntryContent, (value) => setNewEntryContent(lowerEntry(value)), `(ek: ${n})`)}
                      onFlash={showFlash}
                      openRef={composeEkRef}
                    />
                    <div className="nb-compose-actions">
                      <button type="submit" disabled={!newEntryContent.trim() || loading} className="nb-btn">başlığı oluştur</button>
                    </div>
                    </div>
                  </form>
                </div>
              ) : (
                <div>
                  <p className="text-metu-gray mb-3">bu başlığı oluşturmak için giriş yapmalısın.</p>
                  <button onClick={() => setView('login')} className="nb-btn">giriş yap</button>
                </div>
              )}
              {related.length > 0 && (
                <div className="mt-10 pt-5 border-t border-metu-border">
                  <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-3">benzer başlıklar</h3>
                  <ul className="space-y-1">
                    {related.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => navigateToTitle(t)}
                          className="text-sm text-metu-text hover:text-metu-red text-left"
                        >
                          {decodeText(t.title)}
                          <span className="ml-2 text-[11px] text-metu-gray">{t.entryCount}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        }

        if (!selectedTitle) {
          return (
            <div className="nb-page text-metu-gray">
              henüz başlık yok. arama kutusundan ilk başlığı açabilirsin.
            </div>
          );
        }

        return (
          <div className="nb-page nb-reel" key={selectedTitle.id}>
            <div className="nb-reel-cover mb-8">
              {bkzFrom && (
                <p className="nb-bkz-note">
                  <span>«{decodeText(bkzFrom.title)}»</span> buraya yönlendirdi.
                  {' '}
                  <button
                    type="button"
                    className="nb-link"
                    onClick={() => navigate(`/baslik/${encodeURIComponent(bkzFrom.slug || String(bkzFrom.id))}?stay=1`)}
                  >
                    o başlığı da gör
                  </button>
                </p>
              )}
              {selectedTitle.soleBkz && selectedTitle.toTitle && (
                <p className="nb-bkz-note">
                  asıl başlık:{' '}
                  <button
                    type="button"
                    className="nb-link"
                    onClick={() => navigate(`/baslik/${encodeURIComponent(selectedTitle.toSlug || String(selectedTitle.toId))}`)}
                  >
                    {decodeText(selectedTitle.toTitle)}
                  </button>
                  . buraya da entry girebilirsin.
                </p>
              )}
              <div className="flex items-end justify-between gap-4 border-b border-metu-border pb-3">
                <h1 className="text-2xl sm:text-3xl leading-tight">{decodeText(selectedTitle.title)}</h1>
                <div className="flex items-center gap-3 text-metu-gray shrink-0">
                  <ShareButton onClick={shareTitle} className="text-sm" />
                </div>
              </div>
              <p className="nb-reel-hint" aria-hidden="true">
                {selectedTitle.entries.length > 0 ? `${selectedTitle.entries.length} entry` : 'henüz entry yok'}
                <span>kaydırarak oku</span>
              </p>
            </div>
            <div className="nb-entries">
              {[...selectedTitle.entries].sort((a, b) => a.id - b.id).map((entry, idx) => renderEntry(entry, idx))}
              {selectedTitle.entries.length === 0 && <p className="text-sm text-metu-gray">bu başlıkta henüz entry yok.</p>}
            </div>
            {isLoggedIn ? (
              <div className="nb-reel-end mt-10 pt-6 border-t border-metu-border">
                <h3 className="nb-kicker mb-3">entry gir</h3>
                <form onSubmit={handleAddEntry}>
                  {renderIdentity()}
                  <div className="nb-compose">
                  <ComposerTools
                    textareaRef={composeRef}
                    value={newEntryContent}
                    onChange={(value) => setNewEntryContent(lowerEntry(value))}
                    ekCount={pendingAtts.length}
                    pendingCount={pendingAtts.length}
                    onOpenEk={() => composeEkRef.current?.()}
                  />
                  <textarea ref={composeRef} value={newEntryContent} onChange={onEntryInput(setNewEntryContent)} placeholder="hocam ne diyorsun bu başlığa?" className="nb-input min-h-[120px] resize-none" />
                  <AttachmentComposer
                    items={pendingAtts}
                    onChange={setPendingAtts}
                    onInsertRef={(n) => insertAtCaret(composeRef, newEntryContent, (value) => setNewEntryContent(lowerEntry(value)), `(ek: ${n})`)}
                    onFlash={showFlash}
                    openRef={composeEkRef}
                  />
                  <div className="nb-compose-actions">
                    <button type="submit" disabled={!newEntryContent.trim() || loading} className="nb-btn">yolla</button>
                  </div>
                  </div>
                </form>
              </div>
            ) : (
              <div className="nb-reel-end mt-10 pt-6 border-t border-metu-border">
                <p className="text-sm text-metu-gray">bu başlığa entry girmek için <button onClick={() => navigateToView('login')} className="text-metu-red hover:underline">giriş yapmalısın</button>.</p>
              </div>
            )}
          </div>
        );
    }
  };

  const renderStrip = () => (
    <nav className="nb-strip" aria-label="bölüm">
      <button type="button" className={view === 'chat' || view === 'ai' || view === 'book' || view === 'course' ? '' : 'is-on'} aria-current={view === 'chat' || view === 'ai' || view === 'book' || view === 'course' ? undefined : 'page'} onClick={() => navigateToView('home')}>neobaraka</button>
      <button
        type="button"
        className={view === 'chat' ? 'is-on' : ''}
        aria-current={view === 'chat' ? 'page' : undefined}
        onClick={() => {
          setChatHandoff(null);
          navigateToView('chat');
        }}
        aria-label={unreadMessages > 0 ? 'neochat, okunmamış mesaj var' : 'neochat'}
      >
        {isLoggedIn && unreadMessages > 0 && view !== 'chat' && <span className="nb-lamp-bulb" aria-hidden="true" />}
        neochat
      </button>
      <button
        type="button"
        className={view === 'book' ? 'is-on' : ''}
        aria-current={view === 'book' ? 'page' : undefined}
        onClick={() => navigate('/neoprofile')}
      >
        neoprofile
      </button>
      {SHOW_NEOCOURSE && (
        <button
          type="button"
          className={view === 'course' ? 'is-on' : ''}
          aria-current={view === 'course' ? 'page' : undefined}
          onClick={() => navigateToView('course')}
        >
          neocourse
        </button>
      )}
    </nav>
  );

  if (view === 'login' || view === 'signup' || view === 'forgot-password' || view === 'verify' || view === 'reset' || view === 'terms') {
    return (
      <div className={`nb-app nb-frame-${frame} flex flex-col h-screen overflow-hidden`}>
        {renderStrip()}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {renderContent()}
        </div>
      </div>
    );
  }

  return (
    <div className={`nb-app nb-frame-${frame} flex flex-col h-screen overflow-hidden`}>
      {renderStrip()}
      {flash && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-metu-text text-metu-bg text-sm px-4 py-2">{flash}</div>
      )}

      <header className="nb-head flex flex-wrap items-center gap-x-3 gap-y-2 px-3 sm:px-4 py-2 border-b border-metu-border z-20">
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-1 text-metu-gray lg:hidden" aria-label="başlıklar"><Menu size={20} /></button>
        <button
          className="serif text-lg sm:text-xl tracking-tight shrink-0"
          onClick={() => {
            setSearchQuery('');
            setSearchFocus(false);
            setDebouncedQuery('');
            setSidebarTab('all');
            titleQueryRef.current = '';
            if (titlePage !== 1 || debouncedQuery !== '') skipTitleLoad.current = true;
            // Leave chat / profile / course / ai and land on dictionary home.
            if (location.pathname !== '/') navigate('/', { replace: true });
            setView('home');
            if (titlePage !== 1) setTitlePage(1);
            if (window.innerWidth < 1024) setIsSidebarOpen(true);
            const blink = ++titleBlinkRef.current;
            const started = Date.now();
            setTitlesBlink(true);
            const open = (view === 'chat' || view === 'book' || view === 'course' || view === 'ai')
              ? null
              : selectedTitle;
            const reveal = () => {
              const wait = Math.max(0, 420 - (Date.now() - started));
              window.setTimeout(() => {
                if (blink === titleBlinkRef.current) setTitlesBlink(false);
              }, wait);
            };
            loadTitles('', 1, true)
              .then(() => {
                document.querySelector('.nb-side-list')?.scrollTo({ top: 0 });
                reveal();
                if (open) return loadTitleDetail(open.slug || open.id);
              })
              .catch(() => {
                reveal();
                showFlash('başlıklar yüklenemedi');
              });
          }}
        >
          neobaraka
        </button>
        <div className={`relative min-w-0 basis-full order-last sm:order-none sm:basis-auto sm:flex-1 ${searchOpen || searchQuery || searchFocus ? '' : 'max-sm:hidden'}`}>
          <input
            type="text"
            placeholder="başlık, #entry, @yazar"
            className="nb-search"
            value={searchQuery}
            autoComplete="off"
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocus(true)}
            onBlur={() => window.setTimeout(() => setSearchFocus(false), 180)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && suggestions.length) {
                e.preventDefault();
                setSuggestIndex((i) => Math.min(suggestions.length - 1, i + 1));
              } else if (e.key === 'ArrowUp' && suggestions.length) {
                e.preventDefault();
                setSuggestIndex((i) => Math.max(-1, i - 1));
              } else if (e.key === 'Escape') {
                setSearchFocus(false);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                submitSearch();
              }
            }}
          />
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-metu-gray pointer-events-none" size={14} />
          {searchFocus && (suggestions.length > 0 || canCreateFromQuery) && (
            <ul className="nb-menu absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-metu-border max-h-72 overflow-y-auto">
              {canCreateFromQuery && (
                <li>
                  <button
                    type="button"
                    className={`w-full text-left px-3 py-2 text-sm ${suggestIndex < 0 ? 'bg-metu-red/10 text-metu-red' : 'hover:bg-metu-red/5'}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSearchFocus(false);
                      if (location.pathname !== '/') navigate('/');
                    }}
                  >
                    “{decodeText(searchQuery).trim()}” başlığını aç
                  </button>
                </li>
              )}
              {suggestions.map((t, i) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className={`w-full text-left px-3 py-2 text-sm flex justify-between gap-3 ${i === suggestIndex ? 'bg-metu-red/10 text-metu-red' : 'hover:bg-metu-red/5'}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickTitle(t)}
                  >
                    <span className="truncate">{t.title}</span>
                    <span className="text-[11px] text-metu-gray shrink-0">{t.entryCount}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="nb-tray ml-auto sm:ml-0" role="toolbar" aria-label="görünüm ve hesap">
          {memberCount !== null && (
            <span
              className="nb-head-count"
              title={`üye: ${memberCount}${entryCount !== null ? ` · entry: ${entryCount}` : ''}`}
            >
              {memberCount}{entryCount !== null ? ` | ${entryCount}` : ''}
            </span>
          )}
          <button
            type="button"
            className={`nb-tray-btn nb-search-toggle ${searchOpen ? 'is-on' : ''}`}
            title="ara"
            aria-label="ara"
            aria-expanded={searchOpen}
            onClick={() => {
              const next = !searchOpen;
              setSearchOpen(next);
              if (next) window.setTimeout(() => document.querySelector<HTMLInputElement>('.nb-search')?.focus(), 30);
            }}
          >
            <Search size={17} strokeWidth={1.8} />
          </button>
          <div className="nb-seg hidden lg:flex" role="group" aria-label="okuma çerçevesi">
            {([
              ['sheet', RectangleVertical, 'orta: sayfa ortada durur'],
              ['wide', RectangleHorizontal, 'geniş: daha geniş sayfa'],
              ['full', Maximize, 'tam: ekranın tamamı'],
            ] as const).map(([id, Icon, hint]) => (
              <button
                key={id}
                type="button"
                aria-pressed={frame === id}
                aria-label={hint}
                title={hint}
                onClick={() => setFrame(id)}
                className={frame === id ? 'is-on' : ''}
              >
                <Icon size={15} strokeWidth={1.8} />
              </button>
            ))}
          </div>
          <div className="nb-seg" role="group" aria-label="yazı boyutu">
            <button type="button" onClick={() => bumpFont(-1)} disabled={fontSize <= FONT_MIN} title="yazıyı küçült" aria-label="yazıyı küçült">
              <ZoomOut size={15} strokeWidth={1.8} />
            </button>
            <button type="button" onClick={() => bumpFont(1)} disabled={fontSize >= FONT_MAX} title="yazıyı büyüt" aria-label="yazıyı büyüt">
              <ZoomIn size={15} strokeWidth={1.8} />
            </button>
          </div>
          {isLoggedIn && (
            <button
              type="button"
              onClick={() => navigateToView('notifications')}
              title="bildirimler"
              aria-label={unreadNotifs > 0 ? `bildirimler, ${unreadNotifs} okunmamış` : 'bildirimler'}
              aria-current={view === 'notifications' ? 'page' : undefined}
              className={`nb-tray-btn ${view === 'notifications' ? 'is-on' : ''}`}
            >
              <Bell size={17} strokeWidth={1.8} />
              {unreadNotifs > 0 && <span className="nb-badge" aria-hidden="true">{unreadNotifs > 99 ? '99+' : unreadNotifs}</span>}
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              aria-label={isLoggedIn ? `hesap menüsü, @${decodeText(currentUser.username)}` : 'giriş ve kayıt menüsü'}
              title={isLoggedIn ? `@${decodeText(currentUser.username)}` : 'menü'}
              onClick={() => setAccountOpen((open) => !open)}
              className={`nb-tray-btn ${accountOpen || view === 'settings' || view === 'trash' || (view === 'book' && !!bookUser && decodeText(bookUser).toLowerCase() === decodeText(currentUser.username).toLowerCase()) ? 'is-on' : ''}`}
            >
              {isLoggedIn ? (
                <Avatar name={decodeText(currentUser.username)} src={currentUser.avatar} size={22} />
              ) : (
                <CircleUserRound size={18} strokeWidth={1.8} />
              )}
            </button>
            {accountOpen && (
              <>
                <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="kapat" onClick={() => setAccountOpen(false)} />
                <div role="menu" className="nb-menu nb-account-menu absolute right-0 top-full mt-1.5 z-40 min-w-[12rem] border border-metu-border bg-white py-1 text-left">
                  {isLoggedIn ? (
                    <>
                      <p className="nb-account-who">@{decodeText(currentUser.username)}</p>
                      <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); navigateToView('profile'); }}><UserRound size={15} strokeWidth={1.8} />profil</button>
                      <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); navigateToView('settings'); }}><Settings size={15} strokeWidth={1.8} />ayarlar</button>
                      <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); navigateToView('trash'); }}><Trash2 size={15} strokeWidth={1.8} />çöp kutusu</button>
                      <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); handleLogout(); }}><LogOut size={15} strokeWidth={1.8} />çıkış</button>
                    </>
                  ) : (
                    <>
                      <button type="button" role="menuitem" onClick={() => { setAccountOpen(false); navigateToView('login'); }}><LogIn size={15} strokeWidth={1.8} />giriş</button>
                      <button type="button" role="menuitem" className="is-accent" onClick={() => { setAccountOpen(false); navigateToView('signup'); }}><UserPlus size={15} strokeWidth={1.8} />kayıt</button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="nb-columns flex flex-1 overflow-hidden relative">
        {view !== 'chat' && view !== 'ai' && view !== 'book' && view !== 'course' && isSidebarOpen && (
          <button className="fixed inset-0 bg-black/25 z-[9] lg:hidden" aria-label="kapat" onClick={() => setIsSidebarOpen(false)} />
        )}
        {view !== 'chat' && view !== 'ai' && view !== 'book' && view !== 'course' && (
        <aside className={`nb-side fixed lg:relative lg:shrink-0 z-10 h-full transition-transform duration-200 overflow-hidden ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="h-full flex flex-col">
            <div className="flex items-center gap-4 pr-3">
              <p className="nb-rail-label">başlıklar</p>
              {SHOW_SIDEBAR_BADI_TAB && (
                <button
                  onClick={() => {
                    setSidebarTab('badi');
                    loadBadi();
                  }}
                  className={`text-[12px] ${sidebarTab === 'badi' ? 'text-metu-red' : 'text-metu-gray'}`}
                >
                  badi
                </button>
              )}
            </div>
            <div className={`nb-side-list flex-1 overflow-y-auto py-1 pb-20 lg:pb-2 ${titlesBlink ? 'nb-side-blink' : ''}`}>
              {sidebarTab === 'all' ? (
                titles.length === 0 ? (
                  titlesReady ? (
                    <p className="nb-rail-empty">
                      {debouncedQuery ? 'eşleşen başlık yok.' : 'henüz başlık yok.'}
                    </p>
                  ) : null
                ) : titles.map((title) => (
                  <button
                    key={title.id}
                    onClick={() => {
                      navigateToTitle(title);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`nb-rail-item ${view === 'home' && selectedTitle?.id === title.id && !searchQuery.startsWith('#') ? 'is-on' : ''}`}
                  >
                    <span className="nb-rail-name">{decodeText(title.title)}</span>
                    <span className="nb-rail-count">{title.entryCount}</span>
                  </button>
                ))
              ) : !isLoggedIn ? (
                <p className="px-4 py-6 text-[12px] text-metu-gray">
                  badi görmek için{' '}
                  <button type="button" className="text-metu-red hover:underline" onClick={() => navigateToView('login')}>giriş yap</button>.
                </p>
              ) : badi.length === 0 ? (
                <p className="px-4 py-6 text-[12px] text-metu-gray">henüz badi yok. bir yazarın sayfasından badi yap.</p>
              ) : (
                badi.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => {
                      navigateToEntry(entry.id);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`nb-rail-item ${searchQuery === `#${entry.id}` ? 'is-on' : ''}`}
                  >
                    <span className="nb-rail-name">{decodeText(entry.title || '')}</span>
                    <span className="text-[11px] text-metu-gray">
                      {entry.anonymous ? 'anonim' : entry.author ? `@${decodeText(entry.author)}` : ''}
                      {' · '}#{entry.id}
                    </span>
                  </button>
                ))
              )}
            </div>
            {sidebarTab === 'all' && titleTotal > 20 && (
              <div className={`nb-rail-foot ${titlesBlink ? 'nb-side-blink' : ''}`}>
                <button
                  type="button"
                  disabled={titlePage <= 1}
                  onClick={() => setTitlePage((p) => Math.max(1, p - 1))}
                  className="text-metu-gray hover:text-metu-red disabled:opacity-30 disabled:pointer-events-none"
                >
                  önceki
                </button>
                <span className="text-metu-gray">{titlePage} / {Math.max(1, Math.ceil(titleTotal / 20))}</span>
                <button
                  type="button"
                  disabled={titlePage >= Math.ceil(titleTotal / 20)}
                  onClick={() => setTitlePage((p) => p + 1)}
                  className="text-metu-gray hover:text-metu-red disabled:opacity-30 disabled:pointer-events-none"
                >
                  sonraki
                </button>
              </div>
            )}
          </div>
        </aside>
        )}
        <main className={`nb-read flex-1 min-w-0 ${view === 'chat' || view === 'ai' || view === 'book' || view === 'course' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {view === 'book' ? (
            <NeoBook
              me={isLoggedIn ? decodeText(currentUser.username) : ''}
              isLoggedIn={isLoggedIn}
              selected={bookUser}
              onSelect={(name) => navigate(name ? `/neoprofile/${encodeURIComponent(decodeText(name))}` : '/neoprofile')}
              onLogin={() => navigateToView('login')}
              onSelfUpdated={(updated) => {
                setUser(updated);
                setProfileUser(updated);
                const token = localStorage.getItem('nb_token');
                if (token) setSession(token, updated);
              }}
              handlers={{
                onNavigateTitle: (titleId) => titleId && navigate(`/baslik/${titleId}`),
                onNavigateEntry: navigateToEntry,
                onOpenTitleName: openTitleByName,
                onFlash: showFlash,
                onEntryUpdated: patchEntryInLists,
                onEntryDeleted: removeEntryFromLists,
                onFavChange: (id, on) => setFavorited((prev) => ({ ...prev, [id]: on })),
                favorited,
                onBadiChange: loadBadi,
                onSendMessage: sendToAuthor,
                onContinueMessage: continueChat,
                onNeedLogin: () => navigateToView('login'),
              }}
            />
          ) : view === 'course' && SHOW_NEOCOURSE ? (
            <NeoCourse isLoggedIn={isLoggedIn} onLogin={() => navigateToView('login')} />
          ) : view === 'chat' ? (
            isLoggedIn ? <NeoChat me={decodeText(currentUser.username)} handoff={chatHandoff} /> : (
              <section className="nb-stage">
                <div className="nb-stage-body">
                  <aside className="nb-mirc-side">
                    <div className="nb-mirc-channels">
                      <div className="nbk-side-head"><span>kanallar</span></div>
                      <p className="nbk-note">kanal veya kişi aramak için giriş yap</p>
                      <div className="nb-mirc-chan-list">
                        <p className="nb-mirc-chan is-on">#zurna</p>
                      </div>
                    </div>
                  </aside>
                  <div className="nb-stage-main">
                    <div className="nb-topic"><strong>#zurna</strong></div>
                    <div className="nb-mirc-log">
                      <p className="nb-mirc-time">neochat için <button type="button" onClick={() => navigateToView('login')} className="text-metu-red hover:underline">giriş yap</button>.</p>
                    </div>
                    <form className="nb-dock" onSubmit={(event) => event.preventDefault()}>
                      <div className="nb-dock-field">
                        <input disabled placeholder="giriş yapınca yazılır" aria-label="satır" />
                        <button type="submit" className="nb-dock-send" disabled>gönder</button>
                      </div>
                    </form>
                  </div>
                </div>
              </section>
            )
          ) : view === 'ai' ? (
            <NeoAi />
          ) : renderContent()}
        </main>
      </div>

      <nav className="nb-tabbar lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-metu-border bg-white grid grid-cols-3 text-[11px]">
        <button onClick={() => { setIsSidebarOpen(true); navigateToView('home'); }} className={`py-2.5 ${view === 'home' ? 'is-on' : 'text-metu-gray'}`}>
          <Home size={16} className="mx-auto mb-0.5" />başlıklar
        </button>
        <button onClick={() => isLoggedIn ? navigateToView('notifications') : navigateToView('login')} className={`py-2.5 ${view === 'notifications' ? 'is-on' : 'text-metu-gray'}`}>
          <span className="nb-tab-bell">
            <Bell size={16} className="mx-auto mb-0.5" />
            {isLoggedIn && unreadNotifs > 0 && <span className="nb-badge" aria-label={`${unreadNotifs} okunmamış`}>{unreadNotifs > 99 ? '99+' : unreadNotifs}</span>}
          </span>bildirim
        </button>
        <button onClick={() => isLoggedIn ? navigateToView('profile') : navigateToView('login')} className={`py-2.5 ${view === 'book' || view === 'login' ? 'is-on' : 'text-metu-gray'}`}>
          <User size={16} className="mx-auto mb-0.5" />{isLoggedIn ? 'profil' : 'giriş'}
        </button>
      </nav>
    </div>
  );
}
