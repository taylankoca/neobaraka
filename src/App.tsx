import { useState, useEffect, useMemo, FormEvent } from 'react';
import { Search, Menu, User, Bell, MessageSquare, ChevronRight, Share2, MessageCircle, ThumbsUp, ThumbsDown, MoreHorizontal, Star, Send, X, LogOut, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  api,
  clearSession,
  formatDate,
  getStoredUser,
  setSession,
  type NbConversation,
  type NbEntry,
  type NbMessage,
  type NbNotification,
  type NbTitle,
  type NbTitleDetail,
  type NbUser,
} from './api';

type View = 'home' | 'profile' | 'messages' | 'notifications' | 'login' | 'signup' | 'forgot-password';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [titles, setTitles] = useState<NbTitle[]>([]);
  const [selectedTitle, setSelectedTitle] = useState<NbTitleDetail | null>(null);
  const [popular, setPopular] = useState<NbEntry[]>([]);
  const [user, setUser] = useState<NbUser | null>(getStoredUser());
  const [view, setView] = useState<View>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'all' | 'popular'>('all');
  const [messageModal, setMessageModal] = useState<{ isOpen: boolean; username: string | null }>({ isOpen: false, username: null });
  const [selectedMessageUser, setSelectedMessageUser] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<{ username: string } | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [newEntryContent, setNewEntryContent] = useState('');
  const [authError, setAuthError] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [conversations, setConversations] = useState<NbConversation[]>([]);
  const [conversation, setConversation] = useState<NbMessage[]>([]);
  const [notifications, setNotifications] = useState<NbNotification[]>([]);
  const [profileEntries, setProfileEntries] = useState<NbEntry[]>([]);
  const [profileUser, setProfileUser] = useState<NbUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState('');
  const [favorited, setFavorited] = useState<Record<number, boolean>>({});
  const [modalBody, setModalBody] = useState('');

  const isLoggedIn = !!user;

  const showFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(''), 3500);
  };

  const loadTitles = async (q = '') => {
    const res = await api.getTitles(q);
    setTitles(res.items || []);
    return res.items || [];
  };

  const loadPopular = async () => {
    const res = await api.getPopular(25);
    setPopular(res.items || []);
  };

  const loadTitleDetail = async (idOrSlug: string | number) => {
    const detail = await api.getTitle(idOrSlug);
    setSelectedTitle(detail);
    return detail;
  };

  useEffect(() => {
    loadTitles().catch(() => showFlash('başlıklar yüklenemedi'));
    loadPopular().catch(() => undefined);
    if (getStoredUser()) {
      api.me()
        .then((me) => {
          setUser(me);
          const token = localStorage.getItem('nb_token');
          if (token) setSession(token, me);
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
      const slug = path.replace('/baslik/', '');
      setView('home');
      setSearchQuery('');
      loadTitleDetail(slug).catch(() => showFlash('başlık bulunamadı'));
    } else if (path.startsWith('/girdi/')) {
      const id = path.replace('/girdi/', '');
      setSearchQuery(`#${id}`);
      setView('home');
    } else if (path.startsWith('/yazar/')) {
      const username = path.replace('/yazar/', '');
      setSelectedUser({ username });
      setView('profile');
    } else if (path === '/mesajlar') {
      setView('messages');
    } else if (path === '/bildirimler') {
      setView('notifications');
    } else if (path === '/profil') {
      setView('profile');
      setSelectedUser(null);
    } else if (path === '/giris') {
      setView('login');
    } else if (path === '/kayit') {
      setView('signup');
    } else if (path === '/') {
      setView('home');
      setSearchQuery('');
      if (titles.length && !selectedTitle) {
        loadTitleDetail(titles[0].id).catch(() => undefined);
      }
    }
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname === '/' && titles.length && !selectedTitle) {
      loadTitleDetail(titles[0].id).catch(() => undefined);
    }
  }, [titles, location.pathname]);

  useEffect(() => {
    if (view === 'messages' && isLoggedIn) {
      api.getMessages().then((r) => setConversations(r.items || [])).catch(() => setConversations([]));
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
  }, [view, selectedUser, isLoggedIn, user?.username]);

  useEffect(() => {
    if (selectedMessageUser && isLoggedIn) {
      api.getConversation(selectedMessageUser)
        .then((r) => setConversation(r.items || []))
        .catch(() => setConversation([]));
    }
  }, [selectedMessageUser, isLoggedIn]);

  const navigateToTitle = (title: NbTitle | NbTitleDetail) => {
    navigate(`/baslik/${title.slug || title.id}`);
  };

  const navigateToEntry = (id: number) => {
    navigate(`/girdi/${id}`);
  };

  const navigateToUser = (username: string) => {
    navigate(`/yazar/${username}`);
  };

  const navigateToView = (v: View) => {
    switch (v) {
      case 'home': navigate('/'); break;
      case 'profile': navigate('/profil'); break;
      case 'messages': navigate('/mesajlar'); break;
      case 'notifications': navigate('/bildirimler'); break;
      case 'login': navigate('/giris'); break;
      case 'signup': navigate('/kayit'); break;
      default: navigate('/');
    }
  };

  const filteredTitles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q || q.startsWith('#') || q.startsWith('@')) return titles;
    return titles.filter((t) => t.title.toLowerCase().includes(q));
  }, [searchQuery, titles]);

  const currentUser = user || { username: '', fullName: '' };

  const handleCreateTitle = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEntryContent.trim() || !searchQuery.trim() || !isLoggedIn) return;
    setLoading(true);
    try {
      const created = await api.createTitle(searchQuery.toLowerCase().trim());
      await api.createEntry(created.id, newEntryContent.trim());
      await loadTitles();
      await loadPopular();
      setNewEntryContent('');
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
      await api.createEntry(selectedTitle.id, newEntryContent.trim());
      await loadTitleDetail(selectedTitle.id);
      await loadTitles();
      setNewEntryContent('');
    } catch (err: any) {
      showFlash(err.message || 'entry gönderilemedi');
    } finally {
      setLoading(false);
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
      navigate('/');
    } catch (err: any) {
      setAuthError(err.message || 'giriş başarısız');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.signup({
        username: signupUsername.trim().toLowerCase(),
        email: signupEmail.trim().toLowerCase(),
        password: signupPassword,
      });
      setSession(res.token, res.user);
      setUser(res.user);
      setSignupPassword('');
      navigate('/');
    } catch (err: any) {
      setAuthError(err.message || 'kayıt başarısız');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = (e: FormEvent) => {
    e.preventDefault();
    setAuthError('e-posta gönderimi şimdilik kapalı. şifreni october backend kullanıcı kaydından güncelleyebilirsin.');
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

  const renderEntry = (entry: NbEntry, idx?: number) => (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      key={entry.id}
      className="group border-b border-gray-100 pb-8 last:border-0"
    >
      <div className="text-[15px] leading-relaxed text-gray-800 mb-4 whitespace-pre-wrap">
        {typeof idx === 'number' && <span className="font-bold mr-2 text-gray-400">{idx + 1}.</span>}
        {entry.content}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-gray-400">
          <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-100">
            <button onClick={() => handleVote(entry.id, 'up')} className="p-1.5 hover:text-metu-red transition-colors" title="upvote">
              <ThumbsUp size={14} />
            </button>
            <span className="text-[11px] font-bold px-1 text-gray-500 min-w-[20px] text-center">{entry.votes}</span>
            <button onClick={() => handleVote(entry.id, 'down')} className="p-1.5 hover:text-red-500 transition-colors" title="downvote">
              <ThumbsDown size={14} />
            </button>
          </div>
          {isLoggedIn && (
            <>
              <button onClick={() => handleFavorite(entry.id)} className={`flex items-center gap-1 hover:text-yellow-500 transition-colors ${favorited[entry.id] ? 'text-yellow-500' : ''}`} title="favorilere ekle">
                <Star size={14} fill={favorited[entry.id] ? 'currentColor' : 'none'} />
                <span className="text-[10px]">fav</span>
              </button>
              {entry.author && (
                <button onClick={() => handleMessageClick(entry.author)} className="flex items-center gap-1 hover:text-metu-red transition-colors" title="mesaj gönder">
                  <MessageCircle size={14} />
                  <span className="text-[10px]">mesaj</span>
                </button>
              )}
            </>
          )}
        </div>
        <div className="flex flex-col items-end">
          {entry.author && (
            <button onClick={() => handleUserClick(entry.author)} className="text-metu-red text-sm font-semibold hover:underline">
              @{entry.author}
            </button>
          )}
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] text-gray-400">{formatDate(entry.date)}</span>
            <button onClick={() => navigateToEntry(entry.id)} className="text-[10px] font-bold text-gray-300 hover:text-metu-red transition-colors">
              #{entry.id}
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );

  const renderContent = () => {
    if (view === 'login') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden">
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">neobaraka'ya hoş geldin</h1>
                <p className="text-gray-500 text-sm mt-1">dijital hafıza ve sözlük</p>
              </div>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">e-posta</label>
                  <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all" placeholder="hocam@metu.edu.tr" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1 ml-1">
                    <label className="block text-xs font-bold text-gray-400 uppercase">şifre</label>
                    <button type="button" onClick={() => setView('forgot-password')} className="text-[10px] font-bold text-metu-red hover:underline">şifremi unuttum</button>
                  </div>
                  <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all" placeholder="••••••••" />
                </div>
                {authError && <p className="text-sm text-metu-red">{authError}</p>}
                <button type="submit" disabled={loading} className="w-full py-4 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 active:scale-[0.98] disabled:opacity-50">
                  {loading ? 'giriş yapılıyor...' : 'giriş yap'}
                </button>
              </form>
              <div className="mt-8 pt-6 border-t border-gray-100 text-center space-y-4">
                <p className="text-sm text-gray-500">henüz yazar değil misin? <button onClick={() => setView('signup')} className="text-metu-red font-bold cursor-pointer hover:underline">kayıt ol</button></p>
                <button onClick={() => navigate('/')} className="text-xs text-gray-400 hover:text-metu-red font-medium transition-colors">vazgeç, sadece okumak istiyorum</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'forgot-password') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden">
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">şifremi unuttum</h1>
                <p className="text-gray-500 text-sm mt-1 text-center px-4">e-posta ile sıfırlama şimdilik kapalı</p>
              </div>
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <p className="text-sm text-gray-600 bg-gray-50 border border-gray-100 rounded-xl p-4">
                  kullanıcı hesabını october backend'den açıp şifresini oradan belirleyebilirsin. site kullanıcılarına e-posta gönderilmiyor.
                </p>
                {authError && <p className="text-sm text-metu-red">{authError}</p>}
                <button type="submit" className="w-full py-4 bg-gray-200 text-gray-500 font-bold rounded-xl cursor-not-allowed" disabled>
                  bağlantı gönderilmiyor
                </button>
              </form>
              <div className="mt-8 pt-6 border-t border-gray-100 text-center">
                <button onClick={() => setView('login')} className="text-sm text-metu-red font-bold hover:underline">giriş ekranına dön</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'signup') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden">
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">yazar ol</h1>
                <p className="text-gray-500 text-sm mt-1">neobaraka topluluğuna katıl</p>
              </div>
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">kullanıcı adı</label>
                  <input type="text" value={signupUsername} onChange={(e) => setSignupUsername(e.target.value)} required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all" placeholder="hocam..." />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">e-posta</label>
                  <input type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all" placeholder="hocam@metu.edu.tr" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">şifre</label>
                  <input type="password" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} required minLength={6} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all" placeholder="••••••••" />
                </div>
                {authError && <p className="text-sm text-metu-red">{authError}</p>}
                <button type="submit" disabled={loading} className="w-full py-4 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 active:scale-[0.98] disabled:opacity-50">
                  {loading ? 'kaydediliyor...' : 'kayıt ol'}
                </button>
              </form>
              <div className="mt-8 pt-6 border-t border-gray-100 text-center space-y-4">
                <p className="text-sm text-gray-500">zaten yazar mısın? <button onClick={() => navigateToView('login')} className="text-metu-red font-bold cursor-pointer hover:underline">giriş yap</button></p>
                <button onClick={() => navigateToView('home')} className="text-xs text-gray-400 hover:text-metu-red font-medium transition-colors">vazgeç, sadece okumak istiyorum</button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    switch (view) {
      case 'profile': {
        const displayUser = profileUser || selectedUser || currentUser;
        const entries = profileEntries;
        return (
          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="flex items-center gap-6 mb-8">
              <div className="w-24 h-24 bg-metu-red rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-lg shadow-metu-red/20">
                {(displayUser.username || '?')[0].toUpperCase()}
              </div>
              <div>
                <h1 className="text-2xl font-bold">{displayUser.username}</h1>
                <p className="text-gray-500">{(displayUser as NbUser).fullName || 'yazar'} • neobaraka üyesi</p>
                <div className="flex gap-4 mt-2">
                  <div className="text-center">
                    <span className="block font-bold">{(displayUser as NbUser).entryCount ?? entries.length}</span>
                    <span className="text-xs text-gray-400">entry</span>
                  </div>
                  <div className="text-center">
                    <span className="block font-bold">{(displayUser as NbUser).followerCount ?? 0}</span>
                    <span className="text-xs text-gray-400">takipçi</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-6">
              {entries.length > 0 ? entries.map((entry, idx) => (
                <div key={entry.id} className="p-4 bg-gray-50 rounded-xl border border-metu-border">
                  <button onClick={() => entry.titleId && navigate(`/baslik/${entry.titleId}`)} className="font-bold text-metu-red hover:underline text-left">
                    <span className="text-gray-400 mr-2">{idx + 1}.</span>
                    {entry.title || 'başlık'}
                  </button>
                  <p className="text-sm text-gray-700 mt-2">{entry.content}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="text-[10px] text-gray-400">{formatDate(entry.date)}</div>
                    <button onClick={() => navigateToEntry(entry.id)} className="text-[10px] font-bold text-gray-300 hover:text-metu-red">#{entry.id}</button>
                  </div>
                </div>
              )) : (
                <div className="text-center py-12 text-gray-400">henüz hiç entry girilmemiş.</div>
              )}
            </div>
          </div>
        );
      }
      case 'messages':
        if (selectedMessageUser) {
          return (
            <div className="max-w-4xl mx-auto px-4 py-8 h-full flex flex-col">
              <div className="flex items-center gap-4 mb-6">
                <button onClick={() => setSelectedMessageUser(null)} className="p-2 hover:bg-gray-100 rounded-full text-gray-400">
                  <ArrowLeft size={20} />
                </button>
                <div className="w-10 h-10 bg-metu-red rounded-full flex items-center justify-center text-white font-bold">
                  {selectedMessageUser[0].toUpperCase()}
                </div>
                <h1 className="text-lg font-bold">@{selectedMessageUser}</h1>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 mb-6 min-h-[400px] p-4 bg-gray-50 rounded-2xl border border-metu-border">
                {conversation.length === 0 && <p className="text-sm text-gray-400 text-center py-8">henüz mesaj yok.</p>}
                {conversation.map((msg) => {
                  const mine = msg.from === user?.username;
                  return (
                    <div key={msg.id} className={`flex flex-col ${mine ? 'items-end max-w-[80%] ml-auto' : 'items-start max-w-[80%]'}`}>
                      <div className={`p-3 rounded-2xl shadow-sm ${mine ? 'bg-metu-red text-white rounded-tr-none' : 'bg-white border border-metu-border rounded-tl-none'}`}>
                        <p className="text-sm">{msg.content}</p>
                        <span className={`text-[9px] mt-1 block ${mine ? 'text-white/70 text-right' : 'text-gray-400'}`}>{formatDate(msg.date)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendConversationMessage()} placeholder="mesajını yaz..." className="flex-1 bg-gray-100 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-metu-red outline-none text-sm" />
                <button className="p-3 bg-metu-red text-white rounded-xl hover:bg-metu-dark-red" onClick={sendConversationMessage}>
                  <Send size={20} />
                </button>
              </div>
            </div>
          );
        }
        return (
          <div className="max-w-4xl mx-auto px-4 py-8">
            <h1 className="text-2xl font-bold mb-6">mesajlar</h1>
            <div className="divide-y divide-metu-border">
              {conversations.length === 0 && <p className="text-sm text-gray-400 py-8">henüz konuşma yok.</p>}
              {conversations.map((conv) => (
                <div key={conv.username} onClick={() => setSelectedMessageUser(conv.username)} className="py-4 flex items-center gap-4 hover:bg-gray-50 px-4 rounded-xl cursor-pointer group">
                  <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center font-bold text-gray-500 group-hover:bg-metu-red group-hover:text-white">{conv.username[0].toUpperCase()}</div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-metu-red">@{conv.username}</span>
                      <span className="text-[10px] text-gray-400">{formatDate(conv.date)}</span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">{conv.lastMessage}</p>
                  </div>
                  {conv.unreadCount > 0 && <span className="text-[10px] bg-metu-red text-white rounded-full px-2 py-0.5">{conv.unreadCount}</span>}
                </div>
              ))}
            </div>
          </div>
        );
      case 'notifications':
        return (
          <div className="max-w-4xl mx-auto px-4 py-8">
            <h1 className="text-2xl font-bold mb-6">bildirimler</h1>
            <div className="space-y-4">
              {notifications.length === 0 && <p className="text-sm text-gray-400 py-8">bildirim yok.</p>}
              {notifications.map((n) => (
                <div key={n.id} className="p-4 bg-white border border-metu-border rounded-xl flex items-center gap-4 shadow-sm">
                  <div className={`p-2 rounded-full ${n.type === 'vote' ? 'bg-blue-50 text-blue-500' : n.type === 'fav' ? 'bg-yellow-50 text-yellow-500' : 'bg-metu-red/10 text-metu-red'}`}>
                    {n.type === 'vote' ? <ThumbsUp size={16} /> : n.type === 'fav' ? <Star size={16} /> : <MessageCircle size={16} />}
                  </div>
                  <div className="text-sm">
                    {n.user && <span className="font-bold text-metu-red">@{n.user} </span>}
                    {n.content}
                  </div>
                  <span className="ml-auto text-[10px] text-gray-400">{formatDate(n.date)}</span>
                </div>
              ))}
            </div>
          </div>
        );
      default:
        if (searchQuery.startsWith('#')) {
          const entryId = parseInt(searchQuery.slice(1), 10);
          const found = popular.find((e) => e.id === entryId)
            || selectedTitle?.entries.find((e) => e.id === entryId);
          if (!isNaN(entryId) && found) {
            return (
              <div className="max-w-4xl mx-auto px-4 py-6">
                <div className="flex items-center gap-2 mb-8">
                  <button onClick={() => setSearchQuery('')} className="p-2 hover:bg-gray-100 rounded-full text-gray-400"><ArrowLeft size={20} /></button>
                  <h1 className="text-2xl font-bold">{found.title || selectedTitle?.title} <span className="text-gray-300 font-normal text-lg">#{found.id}</span></h1>
                </div>
                {renderEntry(found)}
              </div>
            );
          }
        }

        if (searchQuery && !searchQuery.startsWith('#') && filteredTitles.length === 0) {
          return (
            <div className="max-w-4xl mx-auto px-4 py-12 text-center">
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-300"><Search size={40} /></div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">"{searchQuery}"</h2>
              <p className="text-gray-500 mb-8">böyle bir başlık henüz yok. ilk entry'yi sen girmek ister misin?</p>
              {isLoggedIn ? (
                <div className="max-w-xl mx-auto bg-gray-50 rounded-2xl p-6 border border-metu-border text-left">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">ilk entry'yi gir</h3>
                  <form onSubmit={handleCreateTitle}>
                    <textarea value={newEntryContent} onChange={(e) => setNewEntryContent(e.target.value)} placeholder="hocam bu başlığın ilk entry'si ne olsun?" className="w-full bg-white border border-metu-border rounded-xl p-4 focus:ring-2 focus:ring-metu-red outline-none text-sm min-h-[150px] resize-none shadow-sm" />
                    <div className="flex justify-end mt-4">
                      <button type="submit" disabled={!newEntryContent.trim() || loading} className="px-8 py-3 bg-metu-red text-white font-bold rounded-xl disabled:opacity-50">başlığı oluştur</button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="p-8 bg-gray-50 rounded-2xl border border-metu-border inline-block">
                  <p className="text-gray-600 mb-4">bu başlığı oluşturmak için giriş yapmalısın.</p>
                  <button onClick={() => setView('login')} className="px-6 py-2 bg-metu-red text-white font-bold rounded-xl">giriş yap</button>
                </div>
              )}
            </div>
          );
        }

        if (!selectedTitle) {
          return (
            <div className="max-w-4xl mx-auto px-4 py-12 text-center text-gray-400">
              henüz başlık yok. arama kutusundan ilk başlığı açabilirsin.
            </div>
          );
        }

        return (
          <div className="max-w-4xl mx-auto px-4 py-6">
            <div className="flex items-center justify-between mb-8">
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                {selectedTitle.title}
                <ChevronRight size={20} className="text-gray-300" />
              </h1>
              <div className="flex items-center gap-2">
                <button className="p-2 hover:bg-gray-100 rounded-full text-gray-400"><Share2 size={18} /></button>
                <button className="p-2 hover:bg-gray-100 rounded-full text-gray-400"><MoreHorizontal size={18} /></button>
              </div>
            </div>
            <div className="space-y-8">
              {selectedTitle.entries.map((entry, idx) => renderEntry(entry, idx))}
              {selectedTitle.entries.length === 0 && <p className="text-sm text-gray-400">bu başlıkta henüz entry yok.</p>}
            </div>
            {isLoggedIn ? (
              <div className="mt-12 pt-8 border-t border-metu-border">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">entry gir</h3>
                <form onSubmit={handleAddEntry} className="bg-gray-50 rounded-2xl p-4 border border-metu-border">
                  <textarea value={newEntryContent} onChange={(e) => setNewEntryContent(e.target.value)} placeholder="hocam ne diyorsun bu başlığa?" className="w-full bg-transparent border-none focus:ring-0 text-sm min-h-[120px] resize-none" />
                  <div className="flex items-center justify-end mt-4">
                    <button type="submit" disabled={!newEntryContent.trim() || loading} className="px-6 py-2 bg-metu-red text-white font-bold rounded-xl disabled:opacity-50">yolla</button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="mt-12 pt-8 border-t border-metu-border text-center">
                <p className="text-sm text-gray-500">bu başlığa entry girmek için <button onClick={() => navigateToView('login')} className="text-metu-red font-bold hover:underline">giriş yapmalısın</button>.</p>
              </div>
            )}
          </div>
        );
    }
  };

  if (view === 'login' || view === 'signup' || view === 'forgot-password') {
    return renderContent();
  }

  return (
    <div className="flex flex-col h-screen bg-white overflow-hidden">
      {flash && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-4 py-2 rounded-full shadow-lg">{flash}</div>
      )}
      <AnimatePresence>
        {messageModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">mesaj gönder</h3>
                  <button onClick={() => setMessageModal({ isOpen: false, username: null })} className="text-gray-400 hover:text-gray-600 p-1 hover:bg-gray-100 rounded-full"><X size={20} /></button>
                </div>
                <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <span className="text-xs text-gray-500 uppercase font-bold tracking-wider">kime:</span>
                  <p className="text-sm font-medium text-metu-red">@{messageModal.username}</p>
                </div>
                <textarea autoFocus value={modalBody} onChange={(e) => setModalBody(e.target.value)} placeholder="mesajınızı buraya yazın..." className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none text-sm resize-none" />
                <div className="mt-6 flex gap-3">
                  <button onClick={() => setMessageModal({ isOpen: false, username: null })} className="flex-1 py-3 px-4 rounded-xl font-bold text-sm text-gray-500 hover:bg-gray-100">vazgeç</button>
                  <button onClick={sendModalMessage} className="flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-metu-red text-white hover:bg-metu-dark-red">gönder</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <header className="flex items-center justify-between px-4 py-2 border-b border-metu-border bg-white z-20">
        <div className="flex items-center gap-4">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-gray-100 rounded-full lg:hidden"><Menu size={20} /></button>
          <div className="flex items-center gap-1 cursor-pointer" onClick={() => navigateToView('home')}>
            <div className="w-8 h-8 bg-metu-red rounded-lg flex items-center justify-center text-white font-bold text-xl">n</div>
            <span className="font-bold text-xl hidden sm:block tracking-tight">neobaraka</span>
          </div>
        </div>
        <div className="flex-1 max-w-2xl mx-4 relative">
          <input type="text" placeholder="başlık, #entry, @yazar" className="w-full bg-gray-100 border-none rounded-full py-2 px-4 pl-10 focus:ring-2 focus:ring-metu-red outline-none text-sm" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          {isLoggedIn ? (
            <>
              <button onClick={() => navigateToView('messages')} className={`p-2 hover:bg-gray-100 rounded-full ${view === 'messages' ? 'text-metu-red bg-metu-red/5' : 'text-gray-600'}`}><MessageSquare size={20} /></button>
              <button onClick={() => navigateToView('notifications')} className={`p-2 hover:bg-gray-100 rounded-full ${view === 'notifications' ? 'text-metu-red bg-metu-red/5' : 'text-gray-600'}`}><Bell size={20} /></button>
              <div className="relative group">
                <div onClick={() => navigateToView('profile')} className={`flex items-center gap-2 cursor-pointer hover:bg-gray-100 p-1 rounded-lg ${view === 'profile' && !selectedUser ? 'bg-metu-red/5' : ''}`}>
                  <div className="w-8 h-8 bg-metu-red/10 rounded-full flex items-center justify-center"><User size={18} className="text-metu-red" /></div>
                  <span className="text-sm font-medium hidden md:block">{currentUser.username}</span>
                </div>
                <div className="absolute right-0 mt-2 w-48 bg-white border border-metu-border rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 overflow-hidden">
                  <button onClick={() => navigateToView('profile')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"><User size={14}/> profilim</button>
                  <button onClick={() => navigateToView('messages')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"><MessageSquare size={14}/> mesajlarım</button>
                  <button onClick={() => navigateToView('notifications')} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"><Bell size={14}/> bildirimler</button>
                  <div className="border-t border-metu-border my-1"></div>
                  <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-gray-400"><LogOut size={14}/> çıkış yap</button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button onClick={() => navigateToView('login')} className="px-4 py-2 text-sm font-bold text-gray-600 hover:text-metu-red">giriş yap</button>
              <button onClick={() => navigateToView('signup')} className="px-4 py-2 text-sm font-bold bg-metu-red text-white rounded-xl hover:bg-metu-dark-red shadow-lg shadow-metu-red/20">kayıt ol</button>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        <aside className={`fixed lg:relative z-10 h-full bg-white border-r border-metu-border transition-all duration-300 ${isSidebarOpen ? 'w-72 translate-x-0' : 'w-0 -translate-x-full lg:w-72 lg:translate-x-0'}`}>
          <div className="h-full flex flex-col">
            <div className="p-4 border-b border-metu-border">
              <div className="flex gap-4">
                <button onClick={() => setSidebarTab('all')} className={`text-[10px] font-bold uppercase tracking-wider ${sidebarTab === 'all' ? 'text-metu-red border-b-2 border-metu-red pb-1' : 'text-gray-400 hover:text-metu-red'}`}>tümü</button>
                <button onClick={() => setSidebarTab('popular')} className={`text-[10px] font-bold uppercase tracking-wider ${sidebarTab === 'popular' ? 'text-metu-red border-b-2 border-metu-red pb-1' : 'text-gray-400 hover:text-metu-red'}`}>beğenilenler</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
              {sidebarTab === 'all' ? (
                filteredTitles.map((title) => (
                  <button
                    key={title.id}
                    onClick={() => {
                      navigateToTitle(title);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between group ${view === 'home' && selectedTitle?.id === title.id && !searchQuery.startsWith('#') ? 'bg-metu-red/5 text-metu-red font-semibold' : 'hover:bg-gray-50 text-gray-700'}`}
                  >
                    <span className="truncate">{title.title}</span>
                    <span className="text-[10px] text-gray-400 group-hover:text-metu-red">{title.entryCount}</span>
                  </button>
                ))
              ) : (
                popular.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => {
                      navigateToEntry(entry.id);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between group ${searchQuery === `#${entry.id}` ? 'bg-metu-red/5 text-metu-red font-semibold' : 'hover:bg-gray-50 text-gray-700'}`}
                  >
                    <span className="truncate flex items-center gap-1">
                      <span className="truncate">{entry.title}</span>
                      <span className="text-gray-300 font-normal">/</span>
                      <span className="text-gray-400 font-mono text-[10px] shrink-0">#{entry.id}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
        <main className="flex-1 overflow-y-auto bg-white">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
