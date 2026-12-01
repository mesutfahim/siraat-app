import React, {useCallback, useEffect, useState} from 'react';
import {
  BookOpen,
  Download,
  History,
  MessageCircle,
  Moon,
  Plus,
  Settings,
  Sun,
  WifiOff,
} from 'lucide-react';
import {AdminPanel} from './components/AdminPanel';
import {ChatView} from './components/ChatView';
import {HistoryView} from './components/HistoryView';
import {InstallGuideModal} from './components/PWAInstallModal';
import {SettingsView} from './components/SettingsView';
import {DEFAULT_CONFIG, EMBEDDED_ARTICLES} from './data/seeratKb';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWAInstall';
import type {AppConfig, Article, ChatMessage, ChatSession, NavTab} from './types';
import {safeStorage, sha256, toBengaliDigits} from './utils/helpers';
import {isDbConfigured, syncArticlesWithDb} from './utils/supabaseClient';

const KB_SIG = sha256(JSON.stringify(EMBEDDED_ARTICLES)).slice(0, 16);

function loadInitialArticles(): Article[] {
  const savedSig = safeStorage.get<string>('sm_kb_sig_v3', '');
  const saved = safeStorage.get<Article[] | null>('sm_articles_v3', null);
  if (savedSig === KB_SIG && Array.isArray(saved) && saved.length > 0) {
    return saved;
  }
  safeStorage.set('sm_kb_sig_v3', KB_SIG);
  safeStorage.set('sm_articles_v3', EMBEDDED_ARTICLES);
  return EMBEDDED_ARTICLES.map((a) => ({...a}));
}

function loadInitialConfig(): AppConfig {
  const saved = safeStorage.get<Partial<AppConfig>>('sm_cfg_v3', {});
  return {
    dbUrl: saved.dbUrl ?? DEFAULT_CONFIG.dbUrl,
    dbKey: saved.dbKey ?? DEFAULT_CONFIG.dbKey,
    pwHash: saved.pwHash ?? DEFAULT_CONFIG.pwHash,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [articles, setArticles] = useState<Article[]>(loadInitialArticles);
  const [config, setConfig] = useState<AppConfig>(loadInitialConfig);
  const [dbStatusMsg, setDbStatusMsg] = useState('');
  const [syncingDb, setSyncingDb] = useState(false);

  const [chats, setChats] = useState<ChatSession[]>(() =>
    safeStorage.get<ChatSession[]>('sm_chats_v3', [])
  );
  const [currentChatId, setCurrentChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    safeStorage.get<'light' | 'dark'>('sm_theme_v3', 'light')
  );
  const [fontSize, setFontSize] = useState<number>(() =>
    safeStorage.get<number>('sm_fs_v3', 17)
  );

  const [gateOpen, setGateOpen] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Sync theme to documentElement
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    safeStorage.set('sm_theme_v3', theme);
  }, [theme]);

  // Sync reading font size CSS var
  useEffect(() => {
    const clamped = Math.max(14, Math.min(24, fontSize));
    document.documentElement.style.setProperty('--reading-fs', `${clamped}px`);
    safeStorage.set('sm_fs_v3', clamped);
  }, [fontSize]);

  const handleUpdateArticles = useCallback((next: Article[]) => {
    setArticles(next);
    safeStorage.set('sm_articles_v3', next);
  }, []);

  const handleUpdateConfig = useCallback((next: AppConfig) => {
    setConfig(next);
    safeStorage.set('sm_cfg_v3', next);
  }, []);

  const handleSyncDb = useCallback(
    async (overrideCfg?: AppConfig) => {
      const targetCfg = overrideCfg ?? config;
      setSyncingDb(true);
      try {
        const res = await syncArticlesWithDb(targetCfg, articles);
        setArticles(res.articles);
        safeStorage.set('sm_articles_v3', res.articles);
        setDbStatusMsg(res.statusMessage);
      } finally {
        setSyncingDb(false);
      }
    },
    [config, articles]
  );

  // Initial sync & silent refresh when returning to app
  useEffect(() => {
    void handleSyncDb(config);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && isDbConfigured(config)) {
        void handleSyncDb(config);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Chat persistence
  const handleUpdateMessages = useCallback(
    (nextMessages: ChatMessage[]) => {
      setMessages(nextMessages);
      if (nextMessages.length === 0) return;

      setChats((prev) => {
        let targetId = currentChatId;
        let updated: ChatSession[];

        if (targetId == null) {
          targetId = Date.now();
          setCurrentChatId(targetId);
          const firstQuestion = nextMessages.find((m) => m.u === 1)?.t || 'নতুন জিজ্ঞাসা';
          const created: ChatSession = {
            id: targetId,
            t: firstQuestion.slice(0, 44),
            m: nextMessages,
          };
          updated = [created, ...prev].slice(0, 100);
        } else {
          const exists = prev.some((c) => c.id === targetId);
          if (exists) {
            updated = prev.map((c) => (c.id === targetId ? {...c, m: nextMessages} : c));
          } else {
            const firstQuestion = nextMessages.find((m) => m.u === 1)?.t || 'নতুন জিজ্ঞাসা';
            updated = [{id: targetId, t: firstQuestion.slice(0, 44), m: nextMessages}, ...prev].slice(
              0,
              100
            );
          }
        }

        safeStorage.set('sm_chats_v3', updated);
        return updated;
      });
    },
    [currentChatId]
  );

  const handleNewChat = useCallback(() => {
    setCurrentChatId(null);
    setMessages([]);
    setActiveTab('chat');
  }, []);

  const handleSelectChat = useCallback((chat: ChatSession) => {
    setCurrentChatId(chat.id);
    setMessages(chat.m);
    setActiveTab('chat');
  }, []);

  const handleDeleteChat = useCallback(
    (id: number) => {
      setChats((prev) => {
        const next = prev.filter((c) => c.id !== id);
        safeStorage.set('sm_chats_v3', next);
        return next;
      });
      if (currentChatId === id) {
        setCurrentChatId(null);
        setMessages([]);
      }
      showToast('জিজ্ঞাসা মুছে ফেলা হয়েছে');
    },
    [currentChatId, showToast]
  );

  const handleClearAllChats = useCallback(() => {
    setChats([]);
    safeStorage.set('sm_chats_v3', []);
    setCurrentChatId(null);
    setMessages([]);
    showToast('সব জিজ্ঞাসা মুছে ফেলা হয়েছে');
  }, [showToast]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        showToast('অ্যান্ড্রয়েড অ্যাপ ইনস্টল হচ্ছে…');
      }
    } else {
      setInstallModalOpen(true);
    }
  };

  const handlePasswordSubmit = () => {
    if (sha256(pwInput) === config.pwHash) {
      setGateOpen(false);
      setPwInput('');
      setPwError('');
      setAdminOpen(true);
    } else {
      setPwError('পাসওয়ার্ড সঠিক নয়');
    }
  };

  const navItems: Array<{id: NavTab; label: string; Icon: React.ElementType}> = [
    {id: 'chat', label: 'জিজ্ঞাসা', Icon: MessageCircle},
    {id: 'history', label: 'ইতিহাস', Icon: History},
    {id: 'settings', label: 'সেটিংস', Icon: Settings},
  ];

  return (
    <div className="h-full w-full flex flex-col lg:flex-row overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      {/* Desktop Navigation Sidebar (>= lg) */}
      <aside className="hidden lg:flex lg:w-[276px] flex-none flex-col bg-[var(--surface-alt)] border-r border-[var(--line)] p-4 gap-2 overflow-y-auto">
        <div className="flex flex-col items-center text-center py-3 px-2 gap-2.5">
          <div className="w-16 h-16 rounded-2xl btn-primary-gradient border-2 border-[var(--gold)] flex items-center justify-center shadow-md">
            <BookOpen className="w-8 h-8 text-[#FAF6F0]" />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-[var(--ink)] leading-snug">
              সীরাতে খলীফাতুল উমাম
            </div>
            <div className="text-xs text-[var(--accent)] mt-0.5 font-medium">
              অ্যান্ড্রয়েড অ্যাপ ও প্রশ্নোত্তর সহকারী
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNewChat}
          className="min-h-[44px] px-4 rounded-xl btn-primary-gradient text-[#FAF6F0] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm mb-2"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন জিজ্ঞাসা</span>
        </button>

        <nav className="flex flex-col gap-1" aria-label="প্রধান নেভিগেশন">
          {navItems.map(({id, label, Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--gold-soft)] shadow-xs'
                    : 'text-[var(--ink)] hover:bg-[var(--surface)]/70'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Recent Chats in Sidebar */}
        {chats.length > 0 && (
          <div className="mt-4 pt-3 border-t border-[var(--line)] flex flex-col gap-1">
            <div className="px-2 pb-1 text-xs font-semibold text-[var(--muted)]">
              সাম্প্রতিক জিজ্ঞাসা
            </div>
            {chats.slice(0, 5).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectChat(c)}
                className={`min-h-[38px] px-3 rounded-lg text-left text-[13.5px] truncate transition-colors ${
                  c.id === currentChatId && activeTab === 'chat'
                    ? 'bg-[var(--surface)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--ink)] hover:bg-[var(--surface)]/60'
                }`}
              >
                {c.t}
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4 border-t border-[var(--line)] flex flex-col gap-2">
          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="min-h-[42px] px-3.5 rounded-xl border border-[var(--gold-soft)] bg-[var(--surface)] hover:border-[var(--gold)] text-xs font-semibold text-[var(--accent)] flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>অ্যাপ ইনস্টল করুন</span>
            </button>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="flex-1 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'হালকা' : 'গাঢ়'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.max(14, f - 1.5))}
              className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-bold"
              aria-label="লেখা ছোট করুন"
            >
              ক−
            </button>
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.min(24, f + 1.5))}
              className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-bold"
              aria-label="লেখা বড় করুন"
            >
              ক+
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Top App Bar (Compact 54px Android Material Header) */}
        <header className="flex-none header-gradient text-[#FAF6F0] border-b-2 border-[var(--gold)] pt-safe z-30">
          <div className="h-[54px] px-3.5 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/12 border border-[var(--gold-soft)] flex items-center justify-center lg:hidden shrink-0">
                <BookOpen className="w-4 h-4 text-[#FAF6F0]" />
              </div>
              <span className="font-display text-[17px] sm:text-lg font-bold truncate whitespace-nowrap">
                সীরাতে খলীফাতুল উমাম
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="min-h-[38px] px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ইনস্টল</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label="থিম পরিবর্তন করুন"
                className="lg:hidden min-w-[40px] min-h-[40px] rounded-xl hover:bg-white/15 flex items-center justify-center"
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </header>

        {/* Real Offline Connectivity Banner (only appears when actually offline) */}
        {!isOnline && (
          <div className="flex-none bg-amber-700 text-white px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>অফলাইন মোড — সংরক্ষিত {toBengaliDigits(articles.length)}টি অধ্যায় থেকে উত্তর দেওয়া হচ্ছে</span>
          </div>
        )}

        {/* Active Screen */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === 'chat' && (
            <ChatView
              articles={articles}
              messages={messages}
              isOnline={isOnline}
              onUpdateMessages={handleUpdateMessages}
              onNewChat={handleNewChat}
              onToast={showToast}
              pendingQuestion={null}
              onClearPendingQuestion={() => {}}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              chats={chats}
              currentChatId={currentChatId}
              onSelectChat={handleSelectChat}
              onDeleteChat={handleDeleteChat}
              onClearAllChats={handleClearAllChats}
              onToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              fontSize={fontSize}
              onChangeFontSize={setFontSize}
              articlesCount={articles.length}
              dbStatusMessage={dbStatusMsg}
              isOnline={isOnline}
              onSyncDb={() => void handleSyncDb()}
              syncing={syncingDb}
              onOpenAdmin={() => {
                setPwInput('');
                setPwError('');
                setGateOpen(true);
              }}
            />
          )}
        </main>

        {/* Mobile Android Bottom Navigation Bar (< lg) */}
        <nav
          aria-label="মোবাইল নেভিগেশন"
          className="lg:hidden flex-none bg-[var(--surface)]/95 backdrop-blur-md border-t border-[var(--line)] pb-safe z-30"
        >
          <div className="grid grid-cols-3 h-[60px] items-center">
            {navItems.map(({id, label, Icon}) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                >
                  <div
                    className={`px-4 py-1 rounded-full transition-colors ${
                      active ? 'bg-[var(--surface-alt)]' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                  </div>
                  <span className={`text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Admin Password Gate Modal */}
      {gateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setGateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="অ্যাডমিন লগইন"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-6 shadow-2xl flex flex-col gap-3.5"
          >
            <label htmlFor="admin-pw-input" className="font-display text-base font-bold text-[var(--ink)]">
              অ্যাডমিন পাসওয়ার্ড
            </label>
            <input
              id="admin-pw-input"
              type="password"
              autoFocus
              value={pwInput}
              onChange={(e) => {
                setPwInput(e.target.value);
                setPwError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePasswordSubmit();
              }}
              placeholder="পাসওয়ার্ড দিন (ডিফল্ট: 999)"
              className="min-h-[46px] px-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-[15px]"
            />
            {pwError && <div className="text-xs font-medium text-[#C62828]">{pwError}</div>}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handlePasswordSubmit}
                className="min-h-[44px] rounded-xl btn-primary-gradient text-[#FAF6F0] text-sm font-semibold"
              >
                প্রবেশ করুন
              </button>
              <button
                type="button"
                onClick={() => setGateOpen(false)}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-sm font-semibold text-[var(--ink)]"
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Admin Panel */}
      {adminOpen && (
        <AdminPanel
          articles={articles}
          config={config}
          dbStatusMessage={dbStatusMsg}
          onUpdateArticles={handleUpdateArticles}
          onUpdateConfig={handleUpdateConfig}
          onSyncDb={handleSyncDb}
          onClose={() => setAdminOpen(false)}
          onToast={showToast}
        />
      )}

      {/* Install Guide Modal */}
      <InstallGuideModal
        open={installModalOpen}
        isIOS={isIOS}
        onClose={() => setInstallModalOpen(false)}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] header-gradient text-[#FAF6F0] border border-[var(--gold-soft)] px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium shadow-xl max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
