import React, {useMemo, useState} from 'react';
import {
  Copy,
  Database,
  Download,
  FileText,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {SUPA_SQL} from '../data/seeratKb';
import type {AppConfig, Article} from '../types';
import {downloadBlob, getSourceLabel, sha256, toBengaliDigits} from '../utils/helpers';
import {dbAdd, dbDelete, dbList, dbUpdate, isDbConfigured} from '../utils/supabaseClient';

interface AdminPanelProps {
  articles: Article[];
  config: AppConfig;
  dbStatusMessage: string;
  onUpdateArticles: (next: Article[]) => void;
  onUpdateConfig: (next: AppConfig) => void;
  onSyncDb: (overrideCfg?: AppConfig) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type AdminSection = 'add' | 'list' | 'db' | 'security';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  articles,
  config,
  dbStatusMessage,
  onUpdateArticles,
  onUpdateConfig,
  onSyncDb,
  onClose,
  onToast,
}) => {
  const [section, setSection] = useState<AdminSection>('add');
  const [editIdx, setEditIdx] = useState<number>(-1);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const [listFilter, setListFilter] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [dbUrl, setDbUrl] = useState(config.dbUrl);
  const [dbKey, setDbKey] = useState(config.dbKey);
  const [testingDb, setTestingDb] = useState(false);
  const [confirmSeed, setConfirmSeed] = useState(false);

  const [newPassword, setNewPassword] = useState('');

  const filteredArticles = useMemo(() => {
    const q = listFilter.trim().toLowerCase();
    return articles
      .map((a, i) => ({a, i}))
      .filter(({a}) => !q || a.t.toLowerCase().includes(q) || a.x.toLowerCase().includes(q));
  }, [articles, listFilter]);

  const resetForm = () => {
    setEditIdx(-1);
    setTitle('');
    setBody('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let text = '';
      if (/\.docx$/i.test(file.name)) {
        const resp = await fetch('/api/parse-docx', {
          method: 'POST',
          headers: {'Content-Type': 'application/octet-stream'},
          body: await file.arrayBuffer(),
        });
        if (!resp.ok) throw new Error('DOCX parse failed');
        const data = (await resp.json()) as {text?: string};
        text = data.text || '';
      } else {
        text = await file.text();
      }
      setBody(text.trim());
      if (!title.trim()) {
        setTitle(file.name.replace(/\.\w+$/, ''));
      }
      onToast('ফাইলের লেখা লোড হয়েছে! এখন সংরক্ষণ করুন।');
    } catch {
      onToast('ফাইলটি পড়া যায়নি। সঠিক .docx বা .txt ফাইল দিন।');
    }
    e.target.value = '';
  };

  const handleSaveArticle = async () => {
    const cleanBody = body.trim();
    const cleanTitle = title.trim() || 'নতুন লেখা';
    if (!cleanBody) {
      onToast('অনুগ্রহ করে সীরাত মুবারকের লেখা দিন');
      return;
    }

    setSaving(true);
    try {
      const next = [...articles];
      const useDb = isDbConfigured(config);

      if (editIdx >= 0 && next[editIdx]) {
        const cur = next[editIdx];
        if (useDb) {
          next[editIdx] =
            cur.dbId != null
              ? await dbUpdate(config, cur.dbId, cleanTitle, cleanBody)
              : await dbAdd(config, cleanTitle, cleanBody);
        } else {
          next[editIdx] = {...cur, t: cleanTitle, x: cleanBody};
        }
        onToast('লেখাটি সফলভাবে আপডেট হয়েছে');
      } else {
        const item = useDb
          ? await dbAdd(config, cleanTitle, cleanBody)
          : {id: `local-${Date.now()}`, t: cleanTitle, x: cleanBody, src: 'local'};
        next.push(item);
        onToast('নতুন লেখা সফলভাবে সংরক্ষিত হয়েছে');
      }

      onUpdateArticles(next);
      resetForm();
    } catch {
      onToast('ডাটাবেজে সংরক্ষণ করা যায়নি। Supabase সংযোগ পরীক্ষা করুন।');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteArticle = async (art: Article, index: number) => {
    if (confirmDeleteId !== art.id) {
      setConfirmDeleteId(art.id);
      setTimeout(() => setConfirmDeleteId((c) => (c === art.id ? null : c)), 3500);
      return;
    }
    setConfirmDeleteId(null);
    try {
      if (isDbConfigured(config) && art.dbId != null) {
        await dbDelete(config, art.dbId);
      }
      const next = articles.filter((_, i) => i !== index);
      onUpdateArticles(next);
      if (editIdx === index) resetForm();
      onToast('লেখাটি মুছে ফেলা হয়েছে');
    } catch {
      onToast('ডাটাবেজ থেকে মোছা যায়নি। সংযোগ পরীক্ষা করুন।');
    }
  };

  const handleExportJson = () => {
    downloadBlob(
      new Blob([JSON.stringify(articles, null, 2)], {type: 'application/json'}),
      'seerat-backup.json'
    );
    onToast('JSON ব্যাকআপ ডাউনলোড হয়েছে');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!Array.isArray(parsed)) throw new Error('Invalid JSON');
      const next = [...articles];
      const useDb = isDbConfigured(config);
      let added = 0;

      for (const v of parsed) {
        if (v && typeof v === 'object' && 'x' in v && typeof v.x === 'string' && v.x.trim()) {
          const itemTitle =
            't' in v && typeof v.t === 'string' && v.t.trim() ? v.t.trim() : 'নতুন লেখা';
          const item = useDb
            ? await dbAdd(config, itemTitle, v.x.trim())
            : {id: `imp-${Date.now()}-${added}`, t: itemTitle, x: v.x.trim(), src: 'local'};
          next.push(item);
          added++;
        }
      }
      onUpdateArticles(next);
      onToast(`${toBengaliDigits(added)}টি লেখা ব্যাকআপ থেকে যোগ হয়েছে`);
    } catch {
      onToast('সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন');
    }
    e.target.value = '';
  };

  const handleSaveAndTestDb = async () => {
    const cleanUrl = dbUrl.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
    const cleanKey = dbKey.trim();
    const nextCfg: AppConfig = {...config, dbUrl: cleanUrl, dbKey: cleanKey};
    setDbUrl(cleanUrl);
    onUpdateConfig(nextCfg);
    setTestingDb(true);
    try {
      await onSyncDb(nextCfg);
      onToast('ডাটাবেজ সংযোগ পরীক্ষা সম্পন্ন হয়েছে');
    } finally {
      setTestingDb(false);
    }
  };

  const handleSeedDb = async () => {
    if (!isDbConfigured(config)) {
      onToast('আগে Supabase URL ও কী দিয়ে সংযোগ করুন');
      return;
    }
    if (!confirmSeed) {
      setConfirmSeed(true);
      setTimeout(() => setConfirmSeed(false), 4000);
      return;
    }
    setConfirmSeed(false);
    try {
      const existing = await dbList(config);
      const existingTitles = new Set(existing.map((a) => a.t.trim()));
      let count = 0;
      for (const a of articles) {
        if (!existingTitles.has(a.t.trim())) {
          await dbAdd(config, a.t, a.x);
          count++;
        }
      }
      await onSyncDb(config);
      onToast(`${toBengaliDigits(count)}টি নতুন লেখা ডাটাবেজে পাঠানো হয়েছে`);
    } catch {
      onToast('ডাটাবেজে পাঠানো যায়নি। SQL টেবিল তৈরি করা আছে কি না দেখুন।');
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPA_SQL);
      onToast('Supabase SQL কোড কপি হয়েছে');
    } catch {
      onToast('কপি করা যায়নি');
    }
  };

  const handleChangePassword = () => {
    const np = newPassword.trim();
    if (np.length < 3) {
      onToast('কমপক্ষে ৩ অক্ষরের পাসওয়ার্ড দিন');
      return;
    }
    onUpdateConfig({...config, pwHash: sha256(np)});
    setNewPassword('');
    onToast('অ্যাডমিন পাসওয়ার্ড পরিবর্তন হয়েছে');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      {/* Header */}
      <header className="flex-none header-gradient text-[#FAF6F0] border-b-2 border-[var(--gold)] pt-safe">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-3 max-w-5xl mx-auto">
          <h1 className="font-display text-lg font-bold truncate">অ্যাডমিন প্যানেল</h1>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>লগআউট</span>
          </button>
        </div>
      </header>

      {/* Section Tabs */}
      <nav className="flex-none bg-[var(--surface)] border-b border-[var(--line)] px-3 sm:px-6 py-2">
        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ['add', 'নতুন লেখা', Plus],
              ['list', `সংরক্ষিত (${toBengaliDigits(articles.length)})`, FileText],
              ['db', 'ডাটাবেজ', Database],
              ['security', 'পাসওয়ার্ড', KeyRound],
            ] as Array<[AdminSection, string, React.ElementType]>
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                section === key
                  ? 'btn-primary-gradient text-[#FAF6F0]'
                  : 'bg-[var(--canvas)] text-[var(--ink)] border border-[var(--line)] hover:border-[var(--gold)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 pb-safe">
        <div className="max-w-3xl mx-auto">
          {section === 'add' && (
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col gap-4 shadow-sm">
              <h2 className="font-display text-lg font-bold">
                {editIdx >= 0 ? 'লেখা সম্পাদনা করুন' : 'নতুন লেখা যোগ করুন'}
              </h2>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-title" className="text-sm font-semibold">
                  শিরোনাম
                </label>
                <input
                  id="admin-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="যেমন: উনার নতুন কোনো কারামত বা ঘটনা…"
                  className="min-h-[46px] px-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-[15px]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-body" className="text-sm font-semibold">
                  সীরাত মুবারকের লেখা
                </label>
                <textarea
                  id="admin-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={8}
                  placeholder="এখানে তথ্য বা বিবরণ লিখুন, অথবা নিচের বাটন থেকে ওয়ার্ড ফাইল আপলোড করুন…"
                  className="p-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-[15px] leading-relaxed resize-y"
                />
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveArticle()}
                  className="min-h-[46px] px-5 rounded-xl btn-primary-gradient text-[#FAF6F0] font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{saving ? 'সংরক্ষণ হচ্ছে…' : editIdx >= 0 ? 'পরিবর্তন সংরক্ষণ' : 'সংরক্ষণ করুন'}</span>
                </button>

                {editIdx >= 0 && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="min-h-[46px] px-4 rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-sm font-semibold"
                  >
                    সম্পাদনা বাতিল
                  </button>
                )}

                <label className="min-h-[46px] px-4 rounded-xl border border-[var(--gold-soft)] bg-[var(--canvas)] hover:border-[var(--gold)] text-sm font-semibold text-[var(--accent)] inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>ওয়ার্ড (.docx / .txt) আপলোড</span>
                  <input
                    type="file"
                    accept=".docx,.txt"
                    onChange={(e) => void handleFileUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {section === 'list' && (
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col gap-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold tabular-nums">
                  সংরক্ষিত সীরাত মুবারক ({toBengaliDigits(articles.length)}টি)
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON ব্যাকআপ</span>
                  </button>
                  <label className="min-h-[40px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>JSON আপলোড</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => void handleImportJson(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={listFilter}
                  onChange={(e) => setListFilter(e.target.value)}
                  placeholder="সংরক্ষিত লেখা খুঁজুন…"
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-sm"
                />
              </div>

              <div className="divide-y divide-[var(--line)]">
                {filteredArticles.map(({a, i}) => {
                  const armed = confirmDeleteId === a.id;
                  return (
                    <div
                      key={a.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[15px] text-[var(--ink)]">{a.t}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5 tabular-nums">
                          {getSourceLabel(a.src)} · {toBengaliDigits(a.x.length)} অক্ষর
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditIdx(i);
                            setTitle(a.t);
                            setBody(a.x);
                            setSection('add');
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-xs font-semibold"
                        >
                          সম্পাদনা
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteArticle(a, i)}
                          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 ${
                            armed
                              ? 'border-[#C62828] bg-[#C62828] text-white'
                              : 'border-[#C62828]/50 text-[#C62828] bg-[var(--canvas)]'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{armed ? 'নিশ্চিত?' : 'মুছুন'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'db' && (
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col gap-4 shadow-sm">
              <h2 className="font-display text-lg font-bold">লাইভ ডাটাবেজ (Supabase)</h2>
              <div className="rounded-xl bg-[var(--canvas)] border border-[var(--line)] p-3.5 text-sm text-[var(--muted)] leading-relaxed">
                {dbStatusMessage}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="supa-url" className="text-sm font-semibold">
                  Supabase প্রজেক্ট URL
                </label>
                <input
                  id="supa-url"
                  value={dbUrl}
                  onChange={(e) => setDbUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="min-h-[46px] px-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="supa-key" className="text-sm font-semibold">
                  Supabase পাবলিক (anon / publishable) কী
                </label>
                <input
                  id="supa-key"
                  type="password"
                  value={dbKey}
                  onChange={(e) => setDbKey(e.target.value)}
                  placeholder="sb_publishable_... অথবা eyJ..."
                  className="min-h-[46px] px-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-sm"
                />
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={testingDb}
                  onClick={() => void handleSaveAndTestDb()}
                  className="min-h-[46px] px-5 rounded-xl btn-primary-gradient text-[#FAF6F0] font-semibold text-sm disabled:opacity-50"
                >
                  {testingDb ? 'পরীক্ষা চলছে…' : 'সংযোগ সংরক্ষণ ও পরীক্ষা'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="min-h-[46px] px-4 rounded-xl border border-[var(--line)] bg-[var(--canvas)] text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>SQL কোড কপি</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSeedDb()}
                  className={`min-h-[46px] px-4 rounded-xl border text-sm font-semibold ${
                    confirmSeed
                      ? 'border-[var(--gold)] btn-primary-gradient text-white'
                      : 'border-[var(--line)] bg-[var(--canvas)]'
                  }`}
                >
                  {confirmSeed ? 'নিশ্চিত? আবার চাপুন' : 'সব লেখা ডাটাবেজে পাঠান'}
                </button>
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col gap-4 shadow-sm">
              <h2 className="font-display text-lg font-bold">অ্যাডমিন পাসওয়ার্ড পরিবর্তন</h2>
              <p className="text-sm text-[var(--muted)] leading-relaxed">
                AI প্রশ্নোত্তর ইঞ্জিন সার্ভারের মাধ্যমে স্বয়ংক্রিয়ভাবে যুক্ত রয়েছে। এখান থেকে আপনি আপনার অ্যাডমিন প্যানেলের পাসওয়ার্ড পরিবর্তন করতে পারবেন।
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড লিখুন (কমপক্ষে ৩ অক্ষর)"
                  className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[var(--canvas)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-sm"
                />
                <button
                  type="button"
                  onClick={handleChangePassword}
                  className="min-h-[46px] px-5 rounded-xl btn-primary-gradient text-[#FAF6F0] font-semibold text-sm shrink-0"
                >
                  পাসওয়ার্ড বদলান
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
