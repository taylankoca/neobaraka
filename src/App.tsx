import { useState, useEffect, useMemo, useRef, FormEvent } from 'react';
import { Search, Menu, User, Bell, MessageSquare, X, ArrowLeft, Home, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import ProfilePage from './ProfilePage';
import NeoChat from './NeoChat';
import SettingsPage from './SettingsPage';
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
  type NbConversation,
  type NbEntry,
  type NbMessage,
  type NbNotification,
  type NbRevision,
  type NbTitle,
  type NbTitleDetail,
  type NbUser,
} from './api';

type View = 'home' | 'profile' | 'messages' | 'notifications' | 'settings' | 'login' | 'signup' | 'forgot-password' | 'verify' | 'reset' | 'terms' | 'chat';
type SidebarTab = 'all' | 'badi';
const SHOW_SIDEBAR_BADI_TAB = false;

const startedVerify = new Set<string>();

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
  const [titles, setTitles] = useState<NbTitle[]>([]);
  const [titlePage, setTitlePage] = useState(1);
  const [titleTotal, setTitleTotal] = useState(0);
  const [titlesReady, setTitlesReady] = useState(false);
  const [titlesBlink, setTitlesBlink] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<NbTitleDetail | null>(null);
  const [popular, setPopular] = useState<NbEntry[]>([]);
  const [badi, setBadi] = useState<NbEntry[]>([]);
  const [soloEntry, setSoloEntry] = useState<NbEntry | null>(null);
  const [user, setUser] = useState<NbUser | null>(getStoredUser());
  const [view, setView] = useState<View>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [suggestIndex, setSuggestIndex] = useState(-1);
  const [remoteSuggest, setRemoteSuggest] = useState<NbTitle[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('all');
  const [messageModal, setMessageModal] = useState<{ isOpen: boolean; username: string | null }>({ isOpen: false, username: null });
  const [selectedMessageUser, setSelectedMessageUser] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<{ username: string } | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [newMsgTo, setNewMsgTo] = useState('');
  const [newMsgBody, setNewMsgBody] = useState('');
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
  const [conversations, setConversations] = useState<NbConversation[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [conversation, setConversation] = useState<NbMessage[]>([]);
  const [notifications, setNotifications] = useState<NbNotification[]>([]);
  const [profileEntries, setProfileEntries] = useState<NbEntry[]>([]);
  const [profileUser, setProfileUser] = useState<NbUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState('');
  const [favorited, setFavorited] = useState<Record<number, boolean>>({});
  const [modalBody, setModalBody] = useState('');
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

  const loadTitleDetail = async (idOrSlug: string | number) => {
    const detail = await api.getTitle(idOrSlug);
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
    else if (view === 'chat') page = 'neobarakachat';
    else if (view === 'messages') page = selectedMessageUser ? `@${decodeText(selectedMessageUser)}` : 'mesajlar';
    else if (view === 'notifications') page = 'bildirimler';
    else if (view === 'settings') page = 'ayarlar';
    else if (view === 'profile') {
      const name = profileUser?.username || selectedUser?.username || user?.username;
      page = name ? `@${decodeText(name)}` : 'profil';
    } else if (searchQuery.startsWith('#')) page = searchQuery;
    applySeo({
      title: page || undefined,
      description: DEFAULT_DESCRIPTION,
      path,
    });
  }, [view, location.pathname, selectedTitle, profileUser, selectedUser?.username, user?.username, selectedMessageUser, searchQuery, popular, badi, soloEntry]);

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
    if (path.startsWith('/baslik/')) {
      const slug = decodeText(path.replace('/baslik/', '').split('/')[0]);
      setView('home');
      setSearchQuery('');
      loadTitleDetail(slug).catch(() => showFlash('başlık bulunamadı'));
    } else if (path.startsWith('/girdi/')) {
      const id = path.replace('/girdi/', '').split('/')[0];
      setSearchQuery(`#${id}`);
      setView('home');
    } else if (path.startsWith('/yazar/')) {
      const username = decodeText(path.replace('/yazar/', '').split('/')[0]);
      setSelectedUser({ username });
      setView('profile');
    } else if (path === '/neochat') {
      setView('chat');
    } else if (path === '/mesajlar') {
      setView('messages');
    } else if (path === '/bildirimler') {
      setView('notifications');
    } else if (path === '/profil') {
      setView('profile');
      setSelectedUser(null);
    } else if (path === '/ayarlar') {
      setView('settings');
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
  }, [location.pathname]);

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
    if (view === 'messages' && isLoggedIn && !selectedMessageUser) {
      api.getMessages().then((r) => {
        const items = r.items || [];
        setConversations(items);
        setUnreadMessages(items.reduce((sum, item) => sum + (item.unreadCount || 0), 0));
      }).catch(() => setConversations([]));
    }
    if (view === 'notifications' && isLoggedIn) {
      api.getNotifications().then((r) => setNotifications(r.items || [])).catch(() => setNotifications([]));
    }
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
  }, [view, selectedUser, selectedMessageUser, isLoggedIn, user?.username]);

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
    if (selectedMessageUser && isLoggedIn) {
      const peer = selectedMessageUser;
      api.getConversation(peer)
        .then((r) => {
          setConversation(r.items || []);
          setConversations((prev) => prev.map((item) => item.username === peer ? { ...item, unreadCount: 0 } : item));
          api.peekUnreadMessages().then((peek) => setUnreadMessages(peek.unread || 0)).catch(() => undefined);
        })
        .catch(() => setConversation([]));
    }
  }, [selectedMessageUser, isLoggedIn]);

  const navigateToTitle = (title: NbTitle | NbTitleDetail) => {
    const key = title.slug || String(title.id);
    navigate(`/baslik/${encodeURIComponent(key)}`);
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
    navigate(`/yazar/${encodeURIComponent(decodeText(username))}`);
  };

  const navigateToView = (v: View) => {
    switch (v) {
      case 'home':
        setSearchQuery('');
        setSearchFocus(false);
        navigate('/');
        break;
      case 'profile': navigate('/profil'); break;
      case 'settings': navigate('/ayarlar'); break;
      case 'messages': navigate('/mesajlar'); break;
      case 'chat': navigate('/neochat'); break;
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
      await loadTitleDetail(selectedTitle.id);
      await loadTitles(debouncedQuery, titlePage);
      setNewEntryContent('');
      setPendingAtts([]);
      setAsHidden(false);
      requestAnimationFrame(() => {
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

  const handleMessageClick = (username: string | null) => {
    if (!username) return;
    setMessageModal({ isOpen: true, username });
    setModalBody('');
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
    setSelectedMessageUser(null);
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

  const sendConversationMessage = async () => {
    if (!selectedMessageUser || !newMessage.trim()) return;
    try {
      const msg = await api.sendMessage(selectedMessageUser, newMessage.trim());
      setConversation((prev) => [...prev, msg]);
      setNewMessage('');
    } catch (err: any) {
      showFlash(err.message || 'mesaj gönderilemedi');
    }
  };

  const startNewConversation = async (e: FormEvent) => {
    e.preventDefault();
    const to = decodeText(newMsgTo).trim().replace(/^@+/, '').toLowerCase();
    if (!to) {
      showFlash('kime yazacağını yaz');
      return;
    }
    if (to === user?.username) {
      showFlash('kendine mesaj atamazsın');
      return;
    }
    setLoading(true);
    try {
      await api.getUser(to);
      if (newMsgBody.trim()) {
        await api.sendMessage(to, newMsgBody.trim());
      }
      setNewMsgTo('');
      setNewMsgBody('');
      setSelectedMessageUser(to);
    } catch (err: any) {
      showFlash(err.message || 'kullanıcı bulunamadı');
    } finally {
      setLoading(false);
    }
  };

  const sendModalMessage = async () => {
    if (!messageModal.username || !modalBody.trim()) return;
    try {
      await api.sendMessage(messageModal.username, modalBody.trim());
      setMessageModal({ isOpen: false, username: null });
      setModalBody('');
      showFlash('mesaj gönderildi');
    } catch (err: any) {
      showFlash(err.message || 'mesaj gönderilemedi');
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
      <motion.article
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        key={entry.id}
        className="group border-b border-metu-border pb-5 last:border-0"
      >
        {editing ? (
          <div className="nb-compose mb-3">
            {typeof idx === 'number' && <span className="mr-2 text-metu-gray text-[15px]">{idx + 1}.</span>}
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
          <div className="text-[15px] leading-relaxed text-metu-text mb-3">
            <EntryBody
              prefix={typeof idx === 'number' ? `${idx + 1}.` : undefined}
              content={entry.content}
              onOpenTitle={openTitleByName}
              onOpenUser={(username) => handleUserClick(username)}
              onOpenAttachment={(n) => setAttOpen({ entryId: entry.id, n, token: Date.now() })}
            />
            <EntryAttachments
              entry={entry}
              isOwn={own}
              isLoggedIn={isLoggedIn}
              openRequest={attOpen?.entryId === entry.id ? attOpen : null}
              onAttachmentsChange={(attachments) => patchEntryAttachments(entry.id, attachments)}
              onNavigateUser={(username) => handleUserClick(username)}
              onFlash={showFlash}
            />
          </div>
        )}
        <div className="flex items-start justify-between gap-3 text-[12px] text-metu-gray">
          <div>
            <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <button onClick={() => handleVote(entry.id, 'up')} className="hover:text-metu-red" title="upvote">+</button>
              <span className="min-w-[1.2rem] text-center">{entry.votes}</span>
              <button onClick={() => handleVote(entry.id, 'down')} className="hover:text-metu-red" title="downvote">−</button>
            </span>
            <ShareButton onClick={() => shareEntry(entry)} />
            {isLoggedIn && (
              <>
                <button onClick={() => handleFavorite(entry.id)} className={`hover:text-metu-red ${favorited[entry.id] ? 'text-metu-red' : ''}`} title="favorilere ekle">
                  {favorited[entry.id] ? '★ fav' : '☆ fav'}
                </button>
                {entry.author && !own && (
                  <button onClick={() => handleMessageClick(entry.author)} className="hover:text-metu-red">mesaj</button>
                )}
                {own && !editing && (
                  <button onClick={() => startEditEntry(entry)} className="hover:text-metu-red">düzenle</button>
                )}
                {own && (edited || historyEntryId === entry.id) && (
                  <button onClick={() => toggleHistory(entry.id)} className="hover:text-metu-red">
                    {historyEntryId === entry.id ? 'geçmişi kapat' : 'geçmiş'}
                  </button>
                )}
              </>
            )}
            </div>
          </div>
          <div className="text-right shrink-0">
            {entry.author ? (
              <button onClick={() => handleUserClick(entry.author)} className="text-metu-red hover:underline">
                @{decodeText(entry.author)}
              </button>
            ) : entry.anonymous ? (
              <span>anonim</span>
            ) : null}
            <div className="mt-0.5 whitespace-nowrap">
              <span>{editRange || formatDate(entry.date)}</span>
              <button onClick={() => navigateToEntry(entry.id)} className="ml-1.5 hover:text-metu-red">#{entry.id}</button>
            </div>
          </div>
        </div>
        {own && historyEntryId === entry.id && (
          <EntryHistory items={revisions} loading={historyLoading} onOpenTitle={openTitleByName} onOpenUser={(u) => handleUserClick(u)} />
        )}
      </motion.article>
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
      case 'profile': {
        const isOwn = !selectedUser || selectedUser.username === user?.username;
        return (
          <ProfilePage
            profileUser={profileUser || (isOwn ? user : null)}
            entries={profileEntries}
            isOwn={!!isOwn && isLoggedIn}
            isLoggedIn={isLoggedIn}
            onNavigateTitle={(titleId) => titleId && navigate(`/baslik/${titleId}`)}
            onNavigateEntry={navigateToEntry}
            onNavigateUser={navigateToUser}
            onUpdated={(updated) => {
              setProfileUser(updated);
              if (isOwn) {
                setUser(updated);
                const token = localStorage.getItem('nb_token');
                if (token) setSession(token, updated);
              }
            }}
            onFlash={showFlash}
            onEntryUpdated={patchEntryInLists}
            onOpenTitleName={openTitleByName}
            onFavChange={(id, on) => setFavorited((prev) => ({ ...prev, [id]: on }))}
            onBadiChange={loadBadi}
            onMessage={(username) => {
              setSelectedMessageUser(username);
              navigate('/mesajlar');
            }}
          />
        );
      }
      case 'messages':
        if (selectedMessageUser) {
          return (
            <div className="nb-page h-full flex flex-col">
              <div className="flex items-center justify-between gap-3 mb-5 border-b border-metu-border pb-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => setSelectedMessageUser(null)} className="text-metu-gray hover:text-metu-red">
                    <ArrowLeft size={18} />
                  </button>
                  <h1 className="text-xl">@{selectedMessageUser}</h1>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-5 mb-4 min-h-[280px]">
                {conversation.length === 0 && <p className="text-sm text-metu-gray py-8">henüz mesaj yok.</p>}
                {conversation.map((msg) => {
                  const mine = msg.from === user?.username;
                  return (
                    <article key={msg.id} className="border-b border-metu-border pb-4">
                      <div className="flex justify-between gap-3 text-[11px] text-metu-gray mb-1">
                        <span className={mine ? 'text-metu-red' : ''}>{mine ? 'sen' : `@${msg.from}`}</span>
                        <span>{formatDate(msg.date)}</span>
                      </div>
                      <p className="nb-justify whitespace-pre-wrap">{msg.content}</p>
                    </article>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendConversationMessage()} placeholder="mesajını yaz..." className="nb-input flex-1" />
                <button className="nb-btn" onClick={sendConversationMessage}>gönder</button>
              </div>
            </div>
          );
        }
        return (
          <div className="nb-page">
            <h1 className="text-2xl mb-5">mesajlar</h1>
            <form onSubmit={startNewConversation} className="mb-8 pb-6 border-b border-metu-border">
              <h2 className="text-sm uppercase tracking-wider text-metu-gray mb-3">yeni mesaj</h2>
              <label className="block text-sm mb-3">
                <span className="text-metu-gray">kime</span>
                <input
                  value={newMsgTo}
                  onChange={(e) => setNewMsgTo(e.target.value)}
                  placeholder="@kullanıcıadı"
                  className="nb-input mt-1"
                  autoComplete="off"
                />
              </label>
              <label className="block text-sm mb-3">
                <span className="text-metu-gray">mesaj</span>
                <textarea
                  value={newMsgBody}
                  onChange={(e) => setNewMsgBody(e.target.value)}
                  placeholder="yazmak istediğin şey…"
                  className="nb-input mt-1 min-h-[90px] resize-none"
                />
              </label>
              <button type="submit" disabled={loading} className="nb-btn">
                {newMsgBody.trim() ? 'gönder' : 'yazışmayı aç'}
              </button>
            </form>
            <div className="divide-y divide-metu-border">
              {conversations.length === 0 && <p className="text-sm text-metu-gray py-4">henüz konuşma yok. yukarıdan bir yazara mesaj atabilirsin.</p>}
              {conversations.map((conv) => (
                <button key={conv.username} onClick={() => setSelectedMessageUser(conv.username)} className="py-3 w-full text-left">
                  <div className="flex justify-between items-baseline gap-3">
                    <span className="text-metu-red">@{conv.username}</span>
                    <span className="text-[11px] text-metu-gray">{formatDate(conv.date)}</span>
                  </div>
                  <p className="text-sm text-metu-gray truncate mt-0.5">{conv.lastMessage}</p>
                  {conv.unreadCount > 0 && <span className="text-[11px] text-metu-red">{conv.unreadCount} okunmamış</span>}
                </button>
              ))}
            </div>
          </div>
        );
      case 'notifications':
        return (
          <div className="nb-page">
            <h1 className="text-2xl mb-5">bildirimler</h1>
            <div className="divide-y divide-metu-border">
              {notifications.length === 0 && <p className="text-sm text-metu-gray py-8">bildirim yok.</p>}
              {notifications.map((n) => (
                <div key={n.id} className="py-3 text-sm">
                  {n.user && <button onClick={() => navigateToUser(n.user!)} className="text-metu-red hover:underline">@{n.user}</button>}
                  {' '}{n.content}
                  {n.entryId ? (
                    <>
                      {' '}
                      <button type="button" onClick={() => navigateToEntry(n.entryId!)} className="text-metu-red hover:underline">#{n.entryId}</button>
                    </>
                  ) : null}
                  <span className="block text-[11px] text-metu-gray mt-1">{formatDate(n.date)}</span>
                </div>
              ))}
            </div>
          </div>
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
          <div className="nb-page">
            <div className="flex items-end justify-between mb-8 border-b border-metu-border pb-3">
              <h1 className="text-2xl sm:text-3xl leading-tight">{decodeText(selectedTitle.title)}</h1>
              <div className="flex items-center gap-3 text-metu-gray shrink-0 ml-4">
                <ShareButton onClick={shareTitle} className="text-sm" />
              </div>
            </div>
            <div className="space-y-6">
              {[...selectedTitle.entries].sort((a, b) => a.id - b.id).map((entry, idx) => renderEntry(entry, idx))}
              {selectedTitle.entries.length === 0 && <p className="text-sm text-metu-gray">bu başlıkta henüz entry yok.</p>}
            </div>
            {isLoggedIn ? (
              <div className="mt-10 pt-6 border-t border-metu-border">
                <h3 className="text-xs uppercase tracking-wider text-metu-gray mb-3">entry gir</h3>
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
              <div className="mt-10 pt-6 border-t border-metu-border">
                <p className="text-sm text-metu-gray">bu başlığa entry girmek için <button onClick={() => navigateToView('login')} className="text-metu-red hover:underline">giriş yapmalısın</button>.</p>
              </div>
            )}
          </div>
        );
    }
  };

  const renderStrip = () => (
    <nav className="nb-strip" aria-label="bölüm">
      <button type="button" className={view === 'chat' ? '' : 'is-on'} onClick={() => navigateToView('home')}>neobaraka</button>
      <button type="button" className={view === 'chat' ? 'is-on' : ''} onClick={() => navigateToView('chat')}>neobarakachat</button>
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
      <AnimatePresence>
        {messageModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40">
            <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} className="bg-metu-bg border border-metu-border w-full sm:max-w-md">
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg">mesaj gönder</h3>
                  <button onClick={() => setMessageModal({ isOpen: false, username: null })} className="text-metu-gray"><X size={18} /></button>
                </div>
                <p className="text-sm mb-3">kime: <span className="text-metu-red">@{messageModal.username}</span></p>
                <textarea autoFocus value={modalBody} onChange={(e) => setModalBody(e.target.value)} placeholder="mesajınızı buraya yazın..." className="nb-input h-32 resize-none" />
                <div className="mt-4 flex gap-3">
                  <button onClick={() => setMessageModal({ isOpen: false, username: null })} className="flex-1 py-2 text-sm text-metu-gray">vazgeç</button>
                  <button onClick={sendModalMessage} className="nb-btn flex-1">gönder</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <header className="flex items-center gap-3 px-3 sm:px-4 py-2.5 border-b border-metu-border bg-white z-20">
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
            if (location.pathname !== '/') navigate('/');
            if (titlePage !== 1) setTitlePage(1);
            if (window.innerWidth < 1024) setIsSidebarOpen(true);
            const blink = ++titleBlinkRef.current;
            const started = Date.now();
            setTitlesBlink(true);
            const open = selectedTitle;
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
        <div className="flex-1 relative min-w-0">
          <input
            type="text"
            placeholder="başlık, #entry, @yazar"
            className="w-full bg-transparent border-b border-metu-border py-1.5 pl-7 pr-2 text-sm outline-none focus:border-metu-red"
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
          <Search className="absolute left-0 top-2 text-metu-gray" size={14} />
          {searchFocus && (suggestions.length > 0 || canCreateFromQuery) && (
            <ul className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-metu-border max-h-72 overflow-y-auto">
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
        <div className="flex items-center gap-2 sm:gap-3 text-sm shrink-0">
          <div className="hidden lg:flex items-center gap-2 text-[11px]" role="group" aria-label="okuma çerçevesi">
            {([
              ['sheet', 'orta', 'sayfa ortada durur'],
              ['wide', 'geniş', 'daha geniş sayfa'],
              ['full', 'tam', 'ekranın tamamı'],
            ] as const).map(([id, label, hint]) => (
              <button
                key={id}
                type="button"
                aria-pressed={frame === id}
                title={hint}
                onClick={() => setFrame(id)}
                className={`pb-0.5 ${frame === id ? 'text-metu-red border-b border-metu-red' : 'text-metu-gray hover:text-metu-red'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-baseline gap-1" title="yazı boyutu">
            <button type="button" onClick={() => bumpFont(-1)} disabled={fontSize <= FONT_MIN} className="px-1 text-[11px] text-metu-gray hover:text-metu-red disabled:opacity-30" aria-label="yazıyı küçült">A−</button>
            <button type="button" onClick={() => bumpFont(1)} disabled={fontSize >= FONT_MAX} className="px-1 text-[16px] leading-none text-metu-gray hover:text-metu-red disabled:opacity-30" aria-label="yazıyı büyüt">A+</button>
          </div>
          {isLoggedIn && (
            <button
              onClick={() => navigateToView('messages')}
              aria-label={unreadMessages > 0 ? 'mesajlar, okunmamış var' : 'mesajlar'}
              className={unreadMessages > 0 ? 'nb-lamp inline-flex items-center' : view === 'messages' ? 'text-metu-red' : 'text-metu-gray hover:text-metu-red'}
            >
              {unreadMessages > 0 && <span className="nb-lamp-bulb" aria-hidden="true" />}
              mesajlar
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              onClick={() => setAccountOpen((open) => !open)}
              className={`inline-flex items-center gap-1 max-w-[9rem] sm:max-w-[12rem] ${accountOpen || view === 'settings' || view === 'notifications' || (view === 'profile' && !selectedUser) ? 'text-metu-red' : 'text-metu-gray hover:text-metu-red'}`}
            >
              <span className="truncate">{isLoggedIn ? `@${decodeText(currentUser.username)}` : 'menü'}</span>
              <ChevronDown size={14} className="shrink-0" />
            </button>
            {accountOpen && (
              <>
                <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="kapat" onClick={() => setAccountOpen(false)} />
                <div role="menu" className="absolute right-0 top-full mt-1 z-40 min-w-[11rem] border border-metu-border bg-white py-1 text-left">
                  {isLoggedIn ? (
                    <>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 hover:text-metu-red" onClick={() => { setAccountOpen(false); navigateToView('notifications'); }}>bildirim</button>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 hover:text-metu-red" onClick={() => { setAccountOpen(false); navigateToView('profile'); }}>profil</button>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 hover:text-metu-red" onClick={() => { setAccountOpen(false); navigateToView('settings'); }}>ayarlar</button>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 hover:text-metu-red" onClick={() => { setAccountOpen(false); handleLogout(); }}>çıkış</button>
                    </>
                  ) : (
                    <>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 hover:text-metu-red" onClick={() => { setAccountOpen(false); navigateToView('login'); }}>giriş</button>
                      <button type="button" role="menuitem" className="block w-full text-left px-3 py-2 text-metu-red" onClick={() => { setAccountOpen(false); navigateToView('signup'); }}>kayıt</button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="nb-columns flex flex-1 overflow-hidden relative">
        {view !== 'chat' && isSidebarOpen && (
          <button className="fixed inset-0 bg-black/25 z-[9] lg:hidden" aria-label="kapat" onClick={() => setIsSidebarOpen(false)} />
        )}
        {view !== 'chat' && (
        <aside className={`nb-side fixed lg:relative lg:shrink-0 z-10 h-full bg-white border-r border-metu-border transition-transform duration-200 overflow-hidden ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="h-full flex flex-col">
            <div className="px-4 py-3 border-b border-metu-border flex gap-5">
              <button onClick={() => setSidebarTab('all')} className={`text-[11px] uppercase tracking-wider ${sidebarTab === 'all' ? 'text-metu-red border-b border-metu-red pb-0.5' : 'text-metu-gray'}`}>tümü</button>
              {SHOW_SIDEBAR_BADI_TAB && (
                <button
                  onClick={() => {
                    setSidebarTab('badi');
                    loadBadi();
                  }}
                  className={`text-[11px] uppercase tracking-wider ${sidebarTab === 'badi' ? 'text-metu-red border-b border-metu-red pb-0.5' : 'text-metu-gray'}`}
                >
                  badi
                </button>
              )}
            </div>
            <div className={`nb-side-list flex-1 overflow-y-auto py-1 pb-20 lg:pb-2 ${titlesBlink ? 'nb-side-blink' : ''}`}>
              {sidebarTab === 'all' ? (
                titles.length === 0 ? (
                  titlesReady ? (
                    <p className="px-4 py-6 text-[12px] text-metu-gray">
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
                    className={`w-full text-left px-4 py-2 text-[13px] flex items-baseline justify-between gap-2 ${view === 'home' && selectedTitle?.id === title.id && !searchQuery.startsWith('#') ? 'text-metu-red' : 'text-metu-text hover:text-metu-red'}`}
                  >
                    <span className="truncate">{decodeText(title.title)}</span>
                    <span className="text-[11px] text-metu-gray shrink-0">{title.entryCount}</span>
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
                    className={`w-full text-left px-4 py-2 text-[13px] ${searchQuery === `#${entry.id}` ? 'text-metu-red' : 'text-metu-text hover:text-metu-red'}`}
                  >
                    <span className="truncate block">{decodeText(entry.title || '')}</span>
                    <span className="text-[11px] text-metu-gray">
                      {entry.anonymous ? 'anonim' : entry.author ? `@${decodeText(entry.author)}` : ''}
                      {' · '}#{entry.id}
                    </span>
                  </button>
                ))
              )}
            </div>
            {sidebarTab === 'all' && titleTotal > 20 && (
              <div className={`border-t border-metu-border px-4 py-2 flex items-center justify-between text-[12px] ${titlesBlink ? 'nb-side-blink' : ''}`}>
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
        <main className={`nb-read flex-1 min-w-0 ${view === 'chat' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          {view === 'chat' ? (
            isLoggedIn ? <NeoChat me={decodeText(currentUser.username)} /> : (
              <div className="p-8 text-sm">
                neobarakachat için <button type="button" onClick={() => navigateToView('login')} className="text-metu-red hover:underline">giriş yap</button>.
              </div>
            )
          ) : renderContent()}
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-metu-border bg-white grid grid-cols-4 text-[11px]">
        <button onClick={() => { setIsSidebarOpen(true); navigateToView('home'); }} className={`py-2.5 ${view === 'home' ? 'text-metu-red' : 'text-metu-gray'}`}>
          <Home size={16} className="mx-auto mb-0.5" />başlıklar
        </button>
        <button onClick={() => isLoggedIn ? navigateToView('messages') : navigateToView('login')} aria-label={unreadMessages > 0 ? 'mesaj, okunmamış var' : 'mesaj'} className={`py-2.5 ${unreadMessages > 0 ? 'nb-lamp' : view === 'messages' ? 'text-metu-red' : 'text-metu-gray'}`}>
          <span className="relative inline-block">
            <MessageSquare size={16} className="mx-auto mb-0.5" />
            {unreadMessages > 0 && <span className="nb-lamp-bulb absolute -top-0.5 -right-1.5 !mr-0" aria-hidden="true" />}
          </span>
          mesaj
        </button>
        <button onClick={() => isLoggedIn ? navigateToView('notifications') : navigateToView('login')} className={`py-2.5 ${view === 'notifications' ? 'text-metu-red' : 'text-metu-gray'}`}>
          <Bell size={16} className="mx-auto mb-0.5" />bildirim
        </button>
        <button onClick={() => isLoggedIn ? navigateToView('profile') : navigateToView('login')} className={`py-2.5 ${view === 'profile' || view === 'login' ? 'text-metu-red' : 'text-metu-gray'}`}>
          <User size={16} className="mx-auto mb-0.5" />{isLoggedIn ? 'profil' : 'giriş'}
        </button>
      </nav>
    </div>
  );
}
