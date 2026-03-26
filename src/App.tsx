import { useState, useEffect, useMemo, FormEvent } from 'react';
import { Search, Menu, User, Bell, MessageSquare, ChevronRight, Share2, MessageCircle, ThumbsUp, ThumbsDown, MoreHorizontal, Star, Send, X, Home, Settings, LogOut, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';

// Utility to slugify titles
const slugify = (text: string) => {
  const trMap: { [key: string]: string } = {
    'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u',
    'Ç': 'C', 'Ğ': 'G', 'İ': 'I', 'Ö': 'O', 'Ş': 'S', 'Ü': 'U'
  };
  return text.toString().toLowerCase()
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (m) => trMap[m])
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};

// Mock data generation
const generateData = () => {
  const titles = [
    "odtü", "devrim stadyumu", "yalıncak", "fizik kantini", "mimarlık kantini", 
    "kütüphane", "yurtlar", "ring", "hocam", "neobaraka",
    "yapay zeka", "istanbul", "kahve", "kitap", "müzik",
    "sinema", "teknoloji", "spor", "yemek", "uzay",
    "tarih", "felsefe", "psikoloji", "ekonomi", "yazılım",
    "oyun", "gezi", "doğa", "sanat", "edebiyat",
    "bilim", "eğitim", "sağlık", "moda", "otomobil",
    "mimari", "fotoğrafçılık", "dans", "tiyatro", "dizi",
    "belgesel", "podcast", "sosyal medya", "internet", "girişimcilik",
    "kariyer", "finans", "yatırım", "kripto para", "blockchain"
  ];

  const authors = ["caylak", "yazar", "mod", "kanji", "siradan_biri", "gece_kusu", "kitap_kurdu", "kod_yazari", "metu_sever", "gece_yolcusu"];
  
  const entryTemplates = [
    "hakkında söylenecek çok şey var aslında.",
    "insanı hayrete düşüren bir konu.",
    "geçenlerde üzerine bir makale okudum, çok ilginçti.",
    "keşke daha önce fark etseydim dediğim şey.",
    "modern dünyanın en büyük sorunlarından biri bence.",
    "aslında her şey göründüğünden daha karmaşık.",
    "bu konuda yapılan son araştırmalar gösteriyor ki...",
    "insanlık tarihi boyunca hep merak edilmiş bir mesele.",
    "bazen sadece durup düşünmek gerekiyor.",
    "hayatın içinden, çok samimi bir başlık.",
    "ilk duyduğumda inanmamıştım ama gerçekmiş.",
    "herkesin bir fikri var ama kimse tam bilmiyor.",
    "gelecekte çok daha fazla konuşacağımız kesin.",
    "bir dönemin en popüler tartışma konusuydu.",
    "nedense bana hep çocukluğumu hatırlatıyor.",
    "üzerine ciltlerce kitap yazılsa yetmez.",
    "biraz abartıldığını düşünüyorum açıkçası.",
    "tam bir fiyat performans ürünü diyebiliriz.",
    "insanı hem güldüren hem düşündüren bir durum.",
    "aslında çözüm çok basit ama biz zorlaştırıyoruz."
  ];

  let globalEntryId = 1;

  return titles.map((title, tIdx) => ({
    id: tIdx + 1,
    title: title,
    entries: Array.from({ length: 40 }, (_, eIdx) => ({
      id: globalEntryId++,
      content: `${title} ${entryTemplates[eIdx % entryTemplates.length]} Bu başlığın ${eIdx + 1}. entry'si olarak tarihe not düşülsün.`,
      author: authors[Math.floor(Math.random() * authors.length)],
      date: `${Math.floor(Math.random() * 28) + 1}.${Math.floor(Math.random() * 12) + 1}.2024 ${String(Math.floor(Math.random() * 24)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`,
      votes: Math.floor(Math.random() * 100) - 20
    }))
  }));
};

const INITIAL_DATA = generateData();

type View = 'home' | 'profile' | 'messages' | 'notifications' | 'login' | 'signup' | 'forgot-password';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(INITIAL_DATA);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [view, setView] = useState<View>('home');
  const [selectedTitleId, setSelectedTitleId] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'all' | 'popular'>('all');
  const [messageModal, setMessageModal] = useState<{ isOpen: boolean; entryId: number | null }>({ isOpen: false, entryId: null });
  const [selectedMessageUser, setSelectedMessageUser] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<{ username: string } | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [newEntryContent, setNewEntryContent] = useState("");

  // Sync state from URL on initial load and URL changes
  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/baslik/')) {
      const slug = path.replace('/baslik/', '');
      const title = data.find(t => slugify(t.title) === slug);
      if (title) {
        setSelectedTitleId(title.id);
        setView('home');
        setSearchQuery("");
      }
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
      setSearchQuery("");
    }
  }, [location.pathname, data]);

  // Update URL when state changes (only for user-initiated actions)
  const navigateToTitle = (id: number) => {
    const title = data.find(t => t.id === id);
    if (title) {
      navigate(`/baslik/${slugify(title.title)}`);
    }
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

  // Mock user data
  const currentUser = {
    username: 'taylankoca',
    fullName: 'Taylan Koca'
  };

  const selectedTitle = useMemo(() => 
    data.find(t => t.id === selectedTitleId) || data[0],
    [selectedTitleId, data]
  );

  const filteredTitles = useMemo(() => 
    data.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase())),
    [searchQuery, data]
  );

  const userEntries = useMemo(() => {
    const username = selectedUser?.username || currentUser.username;
    const allEntries: any[] = [];
    data.forEach(title => {
      title.entries.forEach(entry => {
        if (entry.author === username) {
          allEntries.push({ ...entry, titleName: title.title, titleId: title.id });
        }
      });
    });
    return allEntries;
  }, [selectedUser, currentUser.username, data]);

  const popularEntries = useMemo(() => {
    const allEntries: any[] = [];
    data.forEach(title => {
      title.entries.forEach(entry => {
        allEntries.push({ ...entry, titleName: title.title, titleId: title.id });
      });
    });
    // Sort by votes and take top 25 for "popular"
    return allEntries.sort((a, b) => b.votes - a.votes).slice(0, 25);
  }, [data]);

  const handleCreateTitle = (e: FormEvent) => {
    e.preventDefault();
    if (!newEntryContent.trim() || !searchQuery.trim()) return;

    // Calculate next global entry ID
    const allEntriesCount = data.reduce((acc, title) => acc + title.entries.length, 0);
    const nextEntryId = allEntriesCount + 1;

    const newTitle = {
      id: data.length + 1,
      title: searchQuery.toLowerCase().trim(),
      entries: [{
        id: nextEntryId,
        content: newEntryContent,
        author: currentUser.username,
        date: new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        votes: 0
      }]
    };

    setData([newTitle, ...data]);
    navigateToTitle(newTitle.id);
    setNewEntryContent("");
    setSearchQuery("");
  };

  const handleAddEntry = (e: FormEvent) => {
    e.preventDefault();
    if (!newEntryContent.trim()) return;

    // Calculate next global entry ID
    const allEntriesCount = data.reduce((acc, title) => acc + title.entries.length, 0);
    const nextEntryId = allEntriesCount + 1;

    const updatedData = data.map(title => {
      if (title.id === selectedTitleId) {
        return {
          ...title,
          entries: [...title.entries, {
            id: nextEntryId,
            content: newEntryContent,
            author: currentUser.username,
            date: new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            votes: 0
          }]
        };
      }
      return title;
    });

    setData(updatedData);
    setNewEntryContent("");
  };

  const handleMessageClick = (entryId: number) => {
    setMessageModal({ isOpen: true, entryId });
  };

  const handleUserClick = (username: string) => {
    navigateToUser(username);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    navigateToView('home');
    setSelectedMessageUser(null);
    setSelectedUser(null);
  };

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setIsLoggedIn(true);
    setView('home');
  };

  const handleSignup = (e: FormEvent) => {
    e.preventDefault();
    setIsLoggedIn(true);
    setView('home');
  };

  const handleForgotPassword = (e: FormEvent) => {
    e.preventDefault();
    alert('Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.');
    setView('login');
  };

  useEffect(() => {
    if (!isLoggedIn && view !== 'login' && view !== 'signup' && view !== 'forgot-password' && view !== 'home') {
      setView('login');
    }
  }, [isLoggedIn, view]);

  const renderContent = () => {
    if (view === 'login') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden"
          >
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">neobaraka'ya hoş geldin</h1>
                <p className="text-gray-500 text-sm mt-1">dijital hafıza ve sözlük</p>
              </div>
              
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">e-posta</label>
                  <input 
                    type="email" 
                    defaultValue="taylan.koca@metu.edu.tr"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="hocam@metu.edu.tr"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1 ml-1">
                    <label className="block text-xs font-bold text-gray-400 uppercase">şifre</label>
                    <button 
                      type="button"
                      onClick={() => setView('forgot-password')}
                      className="text-[10px] font-bold text-metu-red hover:underline"
                    >
                      şifremi unuttum
                    </button>
                  </div>
                  <input 
                    type="password" 
                    defaultValue="password"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 active:scale-[0.98]"
                >
                  giriş yap
                </button>
              </form>
              
              <div className="mt-8 pt-6 border-t border-gray-100 text-center space-y-4">
                <p className="text-sm text-gray-500">henüz yazar değil misin? <button onClick={() => setView('signup')} className="text-metu-red font-bold cursor-pointer hover:underline">kayıt ol</button></p>
                <button 
                  onClick={() => setView('home')}
                  className="text-xs text-gray-400 hover:text-metu-red font-medium transition-colors"
                >
                  vazgeç, sadece okumak istiyorum
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    if (view === 'forgot-password') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden"
          >
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">şifremi unuttum</h1>
                <p className="text-gray-500 text-sm mt-1 text-center px-4">e-posta adresini gir, sana bir sıfırlama bağlantısı gönderelim</p>
              </div>
              
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">e-posta</label>
                  <input 
                    type="email" 
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="hocam@metu.edu.tr"
                    required
                  />
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 active:scale-[0.98]"
                >
                  bağlantı gönder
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
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-metu-border overflow-hidden"
          >
            <div className="p-8">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 bg-metu-red rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg shadow-metu-red/20">n</div>
                <h1 className="text-2xl font-bold text-gray-900">yazar ol</h1>
                <p className="text-gray-500 text-sm mt-1">neobaraka topluluğuna katıl</p>
              </div>
              
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">kullanıcı adı</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="hocam..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">e-posta</label>
                  <input 
                    type="email" 
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="hocam@metu.edu.tr"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">şifre</label>
                  <input 
                    type="password" 
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 active:scale-[0.98]"
                >
                  kayıt ol
                </button>
              </form>
              
              <div className="mt-8 pt-6 border-t border-gray-100 text-center space-y-4">
                <p className="text-sm text-gray-500">zaten yazar mısın? <button onClick={() => navigateToView('login')} className="text-metu-red font-bold cursor-pointer hover:underline">giriş yap</button></p>
                <button 
                  onClick={() => navigateToView('home')}
                  className="text-xs text-gray-400 hover:text-metu-red font-medium transition-colors"
                >
                  vazgeç, sadece okumak istiyorum
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    switch (view) {
      case 'profile':
        const displayUser = selectedUser || currentUser;
        return (
          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="flex items-center gap-6 mb-8">
              <div className="w-24 h-24 bg-metu-red rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-lg shadow-metu-red/20">
                {displayUser.username[0].toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold">{displayUser.username}</h1>
                </div>
                <p className="text-gray-500">yazar • neobaraka üyesi</p>
                <div className="flex gap-4 mt-2">
                  <div className="text-center">
                    <span className="block font-bold">{userEntries.length}</span>
                    <span className="text-xs text-gray-400">entry</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="border-b border-metu-border mb-6">
              <div className="flex gap-8">
                <button className="pb-2 border-b-2 border-metu-red font-bold text-sm">entry'ler</button>
                {isLoggedIn && (
                  <>
                    <button className="pb-2 text-gray-400 text-sm hover:text-metu-red transition-colors">favoriler</button>
                  </>
                )}
              </div>
            </div>
            <div className="space-y-6">
              {userEntries.length > 0 ? (
                userEntries.map((entry, idx) => (
                  <div key={`${entry.titleId}-${entry.id}`} className="p-4 bg-gray-50 rounded-xl border border-metu-border">
                    <div className="flex items-center justify-between mb-2">
                      <button 
                        onClick={() => {
                          navigateToTitle(entry.titleId);
                        }}
                        className="font-bold text-metu-red hover:underline text-left"
                      >
                        <span className="text-gray-400 mr-2">{idx + 1}.</span>
                        {entry.titleName}
                      </button>
                    </div>
                    <p className="text-sm text-gray-700">{entry.content}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="text-[10px] text-gray-400">{entry.date}</div>
                      <button 
                        onClick={() => navigateToEntry(entry.id)}
                        className="text-[10px] font-bold text-gray-300 hover:text-metu-red transition-colors"
                      >
                        #{entry.id}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-gray-400">
                  henüz hiç entry girilmemiş.
                </div>
              )}
            </div>
          </div>
        );
      case 'messages':
        if (selectedMessageUser) {
          return (
            <div className="max-w-4xl mx-auto px-4 py-8 h-full flex flex-col">
              <div className="flex items-center gap-4 mb-6">
                <button 
                  onClick={() => setSelectedMessageUser(null)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
                <div className="w-10 h-10 bg-metu-red rounded-full flex items-center justify-center text-white font-bold">
                  {selectedMessageUser[0].toUpperCase()}
                </div>
                <div>
                  <h1 className="text-lg font-bold">@{selectedMessageUser}</h1>
                  <p className="text-[10px] text-green-500 font-bold uppercase tracking-wider">çevrimiçi</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 mb-6 min-h-[400px] p-4 bg-gray-50 rounded-2xl border border-metu-border">
                <div className="flex flex-col items-start max-w-[80%]">
                  <div className="bg-white p-3 rounded-2xl rounded-tl-none border border-metu-border shadow-sm">
                    <p className="text-sm text-gray-800">selam hocam, yazdığın son entry hakkında bir şey sormak istiyordum...</p>
                    <span className="text-[9px] text-gray-400 mt-1 block">14:20</span>
                  </div>
                </div>
                <div className="flex flex-col items-end max-w-[80%] ml-auto">
                  <div className="bg-metu-red p-3 rounded-2xl rounded-tr-none text-white shadow-md">
                    <p className="text-sm">tabii hocam, buyur sorabilirsin.</p>
                    <span className="text-[9px] text-white/70 mt-1 block text-right">14:22</span>
                  </div>
                </div>
                <div className="flex flex-col items-start max-w-[80%]">
                  <div className="bg-white p-3 rounded-2xl rounded-tl-none border border-metu-border shadow-sm">
                    <p className="text-sm text-gray-800">devrim stadyumu hakkındaki entry'den bahsediyorum. o gün oradaydım ben de.</p>
                    <span className="text-[9px] text-gray-400 mt-1 block">14:25</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="mesajını yaz..."
                  className="flex-1 bg-gray-100 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-metu-red outline-none text-sm"
                />
                <button 
                  className="p-3 bg-metu-red text-white rounded-xl hover:bg-metu-dark-red transition-colors shadow-lg shadow-metu-red/20"
                  onClick={() => setNewMessage("")}
                >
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
              {['caylak', 'yazar', 'mod'].map((user, i) => (
                <div 
                  key={i} 
                  onClick={() => setSelectedMessageUser(user)}
                  className="py-4 flex items-center gap-4 hover:bg-gray-50 px-4 rounded-xl transition-colors cursor-pointer group"
                >
                  <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center font-bold text-gray-500 group-hover:bg-metu-red group-hover:text-white transition-colors">{user[0].toUpperCase()}</div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-metu-red">@{user}</span>
                      <span className="text-[10px] text-gray-400">14:20</span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">selam hocam, yazdığın son entry hakkında bir şey sormak istiyordum...</p>
                  </div>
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
              {[
                { type: 'vote', user: 'kanji', text: 'entry\'ni beğendi' },
                { type: 'fav', user: 'gece_kusu', text: 'entry\'ni favorilerine ekledi' },
                { type: 'mention', user: 'mod', text: 'bir başlıkta senden bahsetti' }
              ].map((n, i) => (
                <div key={i} className="p-4 bg-white border border-metu-border rounded-xl flex items-center gap-4 shadow-sm">
                  <div className={`p-2 rounded-full ${n.type === 'vote' ? 'bg-blue-50 text-blue-500' : n.type === 'fav' ? 'bg-yellow-50 text-yellow-500' : 'bg-metu-red/10 text-metu-red'}`}>
                    {n.type === 'vote' ? <ThumbsUp size={16} /> : n.type === 'fav' ? <Star size={16} /> : <MessageCircle size={16} />}
                  </div>
                  <div className="text-sm">
                    <span className="font-bold text-metu-red">@{n.user}</span> {n.text}
                  </div>
                  <span className="ml-auto text-[10px] text-gray-400">2 saat önce</span>
                </div>
              ))}
            </div>
          </div>
        );
      default:
        // Check for entry ID search (#123)
        if (searchQuery.startsWith('#')) {
          const entryId = parseInt(searchQuery.slice(1));
          if (!isNaN(entryId)) {
            let foundEntry: any = null;
            let foundTitle: any = null;
            
            data.forEach(t => {
              const entry = t.entries.find(e => e.id === entryId);
              if (entry) {
                foundEntry = entry;
                foundTitle = t;
              }
            });

            if (foundEntry) {
              return (
                <div className="max-w-4xl mx-auto px-4 py-6">
                  <div className="flex items-center gap-2 mb-8">
                    <button 
                      onClick={() => setSearchQuery("")}
                      className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-all"
                    >
                      <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                      {foundTitle.title}
                      <span className="text-gray-300 font-normal text-lg">#{foundEntry.id}</span>
                    </h1>
                  </div>

                  <motion.article 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="group border-b border-gray-100 pb-8"
                  >
                    <div className="text-[15px] leading-relaxed text-gray-800 mb-4 whitespace-pre-wrap">
                      {foundEntry.content}
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-gray-400">
                        <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-100">
                          <button className="p-1.5 hover:text-metu-red transition-colors" title="upvote">
                            <ThumbsUp size={14} />
                          </button>
                          <span className="text-[11px] font-bold px-1 text-gray-500 min-w-[20px] text-center">
                            {foundEntry.votes}
                          </span>
                          <button className="p-1.5 hover:text-red-500 transition-colors" title="downvote">
                            <ThumbsDown size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col items-end">
                        <button 
                          onClick={() => handleUserClick(foundEntry.author)}
                          className="text-metu-red text-sm font-semibold hover:underline"
                        >
                          @{foundEntry.author}
                        </button>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-gray-400">
                            {foundEntry.date}
                          </span>
                          <span className="text-[10px] font-bold text-gray-300">
                            #{foundEntry.id}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.article>

                  <div className="mt-8 text-center">
                    <button 
                      onClick={() => {
                        navigateToTitle(foundTitle.id);
                        setSearchQuery("");
                      }}
                      className="text-sm text-metu-red font-bold hover:underline"
                    >
                      başlığın tamamını gör
                    </button>
                  </div>
                </div>
              );
            }
          }
        }

        if (searchQuery && filteredTitles.length === 0) {
          return (
            <div className="max-w-4xl mx-auto px-4 py-12 text-center">
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-300">
                <Search size={40} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">"{searchQuery}"</h2>
              <p className="text-gray-500 mb-8">böyle bir başlık henüz yok. ilk entry'yi sen girmek ister misin?</p>
              
              {isLoggedIn ? (
                <div className="max-w-xl mx-auto bg-gray-50 rounded-2xl p-6 border border-metu-border text-left">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">ilk entry'yi gir</h3>
                  <form onSubmit={handleCreateTitle}>
                    <textarea 
                      value={newEntryContent}
                      onChange={(e) => setNewEntryContent(e.target.value)}
                      placeholder="hocam bu başlığın ilk entry'si ne olsun?"
                      className="w-full bg-white border border-metu-border rounded-xl p-4 focus:ring-2 focus:ring-metu-red outline-none text-sm min-h-[150px] resize-none shadow-sm"
                    ></textarea>
                    <div className="flex justify-end mt-4">
                      <button 
                        type="submit"
                        disabled={!newEntryContent.trim()}
                        className="px-8 py-3 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 disabled:opacity-50 disabled:shadow-none"
                      >
                        başlığı oluştur
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="p-8 bg-gray-50 rounded-2xl border border-metu-border inline-block">
                  <p className="text-gray-600 mb-4">bu başlığı oluşturmak için giriş yapmalısın.</p>
                  <button 
                    onClick={() => setView('login')}
                    className="px-6 py-2 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all"
                  >
                    giriş yap
                  </button>
                </div>
              )}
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
                <button className="p-2 hover:bg-gray-100 rounded-full text-gray-400">
                  <Share2 size={18} />
                </button>
                <button className="p-2 hover:bg-gray-100 rounded-full text-gray-400">
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>

            <div className="space-y-8">
              {selectedTitle.entries.map((entry, idx) => (
                <motion.article 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.05, 0.5) }}
                  key={entry.id} 
                  className="group border-b border-gray-100 pb-8 last:border-0"
                >
                  <div className="text-[15px] leading-relaxed text-gray-800 mb-4 whitespace-pre-wrap">
                    <span className="font-bold mr-2 text-gray-400">{idx + 1}.</span>
                    {entry.content}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-4 text-gray-400">
                        <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-100">
                          <button className="p-1.5 hover:text-metu-red transition-colors" title="upvote">
                            <ThumbsUp size={14} />
                          </button>
                          <span className="text-[11px] font-bold px-1 text-gray-500 min-w-[20px] text-center">
                            {entry.votes}
                          </span>
                          <button className="p-1.5 hover:text-red-500 transition-colors" title="downvote">
                            <ThumbsDown size={14} />
                          </button>
                        </div>
                        
                        {isLoggedIn && (
                          <>
                            <button className="flex items-center gap-1 hover:text-yellow-500 transition-colors" title="favorilere ekle">
                              <motion.div whileTap={{ scale: 1.5 }}>
                                <Star size={14} />
                              </motion.div>
                              <span className="text-[10px]">fav</span>
                            </button>

                            <button 
                              onClick={() => handleMessageClick(entry.id)}
                              className="flex items-center gap-1 hover:text-metu-red transition-colors" 
                              title="mesaj gönder"
                            >
                              <MessageCircle size={14} />
                              <span className="text-[10px]">mesaj</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-1.5">
                        <button 
                          onClick={() => handleUserClick(entry.author)}
                          className="text-metu-red text-sm font-semibold hover:underline"
                        >
                          @{entry.author}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-gray-400">
                          {entry.date}
                        </span>
                        <button 
                          onClick={() => navigateToEntry(entry.id)}
                          className="text-[10px] font-bold text-gray-300 hover:text-metu-red transition-colors"
                        >
                          #{entry.id}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>

            {isLoggedIn ? (
              <div className="mt-12 pt-8 border-t border-metu-border">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">entry gir</h3>
                <form onSubmit={handleAddEntry} className="bg-gray-50 rounded-2xl p-4 border border-metu-border">
                  <textarea 
                    value={newEntryContent}
                    onChange={(e) => setNewEntryContent(e.target.value)}
                    placeholder="hocam ne diyorsun bu başlığa?"
                    className="w-full bg-transparent border-none focus:ring-0 text-sm min-h-[120px] resize-none"
                  ></textarea>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-2 text-gray-400">
                      <button type="button" className="p-2 hover:bg-white hover:text-metu-red rounded-lg transition-all"><Share2 size={16}/></button>
                    </div>
                    <button 
                      type="submit"
                      disabled={!newEntryContent.trim()}
                      className="px-6 py-2 bg-metu-red text-white font-bold rounded-xl hover:bg-metu-dark-red transition-all shadow-lg shadow-metu-red/20 disabled:opacity-50 disabled:shadow-none"
                    >
                      yolla
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="mt-12 pt-8 border-t border-metu-border text-center">
                <p className="text-sm text-gray-500">
                  bu başlığa entry girmek için <button onClick={() => navigateToView('login')} className="text-metu-red font-bold hover:underline">giriş yapmalısın</button>.
                </p>
              </div>
            )}

            {/* Pagination / Footer */}
            <div className="mt-12 pt-8 border-t border-gray-100 flex items-center justify-center gap-4">
              <button className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-metu-red transition-colors">önceki</button>
              <div className="flex items-center gap-2">
                {[1, 2, 3, '...', 10].map((p, i) => (
                  <button key={i} className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${p === 1 ? 'bg-metu-red text-white' : 'hover:bg-gray-100'}`}>
                    {p}
                  </button>
                ))}
              </div>
              <button className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-metu-red transition-colors">sonraki</button>
            </div>
          </div>
        );
    }
  };

  if (view === 'login' || view === 'signup' || view === 'forgot-password') {
    return renderContent();
  }

  return (
    <div className="flex flex-col h-screen bg-white overflow-hidden">
      {/* Message Modal */}
      <AnimatePresence>
        {messageModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">mesaj gönder</h3>
                  <button 
                    onClick={() => setMessageModal({ isOpen: false, entryId: null })}
                    className="text-gray-400 hover:text-gray-600 p-1 hover:bg-gray-100 rounded-full transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <span className="text-xs text-gray-500 uppercase font-bold tracking-wider">konu:</span>
                  <p className="text-sm font-medium text-metu-red">#{messageModal.entryId} nolu entry hakkında</p>
                </div>
                <textarea 
                  autoFocus
                  placeholder="mesajınızı buraya yazın..."
                  className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-metu-red outline-none text-sm resize-none"
                />
                <div className="mt-6 flex gap-3">
                  <button 
                    onClick={() => setMessageModal({ isOpen: false, entryId: null })}
                    className="flex-1 py-3 px-4 rounded-xl font-bold text-sm text-gray-500 hover:bg-gray-100 transition-colors"
                  >
                    vazgeç
                  </button>
                  <button 
                    onClick={() => setMessageModal({ isOpen: false, entryId: null })}
                    className="flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-metu-red text-white hover:bg-metu-dark-red transition-colors shadow-lg shadow-metu-red/20"
                  >
                    gönder
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-metu-border bg-white z-20">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-full lg:hidden"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-1 cursor-pointer" onClick={() => navigateToView('home')}>
            <div className="w-8 h-8 bg-metu-red rounded-lg flex items-center justify-center text-white font-bold text-xl">n</div>
            <span className="font-bold text-xl hidden sm:block tracking-tight">neobaraka</span>
          </div>
        </div>

        <div className="flex-1 max-w-2xl mx-4 relative">
          <input 
            type="text" 
            placeholder="başlık, #entry, @yazar" 
            className="w-full bg-gray-100 border-none rounded-full py-2 px-4 pl-10 focus:ring-2 focus:ring-metu-red outline-none text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {isLoggedIn ? (
            <>
              <button 
                onClick={() => navigateToView('messages')}
                className={`p-2 hover:bg-gray-100 rounded-full transition-colors ${view === 'messages' ? 'text-metu-red bg-metu-red/5' : 'text-gray-600'}`}
              >
                <MessageSquare size={20} />
              </button>
              <button 
                onClick={() => navigateToView('notifications')}
                className={`p-2 hover:bg-gray-100 rounded-full transition-colors ${view === 'notifications' ? 'text-metu-red bg-metu-red/5' : 'text-gray-600'}`}
              >
                <Bell size={20} />
              </button>
              <div className="relative group">
                <div 
                  onClick={() => navigateToView('profile')}
                  className={`flex items-center gap-2 cursor-pointer hover:bg-gray-100 p-1 rounded-lg transition-colors ${view === 'profile' && !selectedUser ? 'bg-metu-red/5' : ''}`}
                >
                  <div className="w-8 h-8 bg-metu-red/10 rounded-full flex items-center justify-center">
                    <User size={18} className="text-metu-red" />
                  </div>
                  <span className="text-sm font-medium hidden md:block">{currentUser.username}</span>
                </div>
                {/* Dropdown Menu */}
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
              <button 
                onClick={() => navigateToView('login')}
                className="px-4 py-2 text-sm font-bold text-gray-600 hover:text-metu-red transition-colors"
              >
                giriş yap
              </button>
              <button 
                onClick={() => navigateToView('signup')}
                className="px-4 py-2 text-sm font-bold bg-metu-red text-white rounded-xl hover:bg-metu-dark-red transition-colors shadow-lg shadow-metu-red/20"
              >
                kayıt ol
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Sidebar */}
        <aside 
          className={`
            fixed lg:relative z-10 h-full bg-white border-r border-metu-border transition-all duration-300
            ${isSidebarOpen ? 'w-72 translate-x-0' : 'w-0 -translate-x-full lg:w-72 lg:translate-x-0'}
          `}
        >
          <div className="h-full flex flex-col">
            <div className="p-4 border-b border-metu-border">
              <div className="flex gap-4">
                <button 
                  onClick={() => setSidebarTab('all')}
                  className={`text-[10px] font-bold uppercase tracking-wider transition-colors ${sidebarTab === 'all' ? 'text-metu-red border-b-2 border-metu-red pb-1' : 'text-gray-400 hover:text-metu-red'}`}
                >
                  tümü
                </button>
                <button 
                  onClick={() => setSidebarTab('popular')}
                  className={`text-[10px] font-bold uppercase tracking-wider transition-colors ${sidebarTab === 'popular' ? 'text-metu-red border-b-2 border-metu-red pb-1' : 'text-gray-400 hover:text-metu-red'}`}
                >
                  beğenilenler
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
              {sidebarTab === 'all' ? (
                filteredTitles.map((title) => (
                  <button
                    key={title.id}
                    onClick={() => {
                      navigateToTitle(title.id);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`
                      w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between group
                      ${view === 'home' && selectedTitleId === title.id && !searchQuery.startsWith('#') ? 'bg-metu-red/5 text-metu-red font-semibold' : 'hover:bg-gray-50 text-gray-700'}
                    `}
                  >
                    <span className="truncate">{title.title}</span>
                    <span className="text-[10px] text-gray-400 group-hover:text-metu-red">{title.entries.length}</span>
                  </button>
                ))
              ) : (
                popularEntries.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => {
                      navigateToEntry(entry.id);
                      if (window.innerWidth < 1024) setIsSidebarOpen(false);
                    }}
                    className={`
                      w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between group
                      ${searchQuery === `#${entry.id}` ? 'bg-metu-red/5 text-metu-red font-semibold' : 'hover:bg-gray-50 text-gray-700'}
                    `}
                  >
                    <span className="truncate flex items-center gap-1">
                      <span className="truncate">{entry.titleName}</span>
                      <span className="text-gray-300 font-normal">/</span>
                      <span className="text-gray-400 font-mono text-[10px] shrink-0">#{entry.id}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-white">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
