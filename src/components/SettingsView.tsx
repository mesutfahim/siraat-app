import React from 'react';
import {
  Database,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Type,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {toBengaliDigits} from '../utils/helpers';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  fontSize: number;
  onChangeFontSize: (next: number) => void;
  articlesCount: number;
  dbStatusMessage: string;
  isOnline: boolean;
  onSyncDb: () => void;
  syncing: boolean;
  onOpenAdmin: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onToggleTheme,
  fontSize,
  onChangeFontSize,
  articlesCount,
  dbStatusMessage,
  isOnline,
  onSyncDb,
  syncing,
  onOpenAdmin,
}) => {
  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 sm:px-6 py-5 bg-[var(--canvas)]">
      <div className="max-w-3xl mx-auto flex flex-col gap-5 pb-6">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink)]">
            অ্যাপ সেটিংস
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
            থিম, লেখার আকার, ডাটাবেজ সিঙ্ক ও অ্যাডমিন পরিচালনা
          </p>
        </div>

        {/* Display & Reading Controls */}
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] divide-y divide-[var(--line)]">
          {/* Theme Row */}
          <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--surface-alt)] flex items-center justify-center text-[var(--accent)] shrink-0">
                {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[15px] text-[var(--ink)]">থিম নির্বাচন</div>
                <div className="text-xs text-[var(--muted)]">
                  {theme === 'dark' ? 'গাঢ় থিম (রাতের পড়ার উপযোগী)' : 'হালকা থিম (দিনের আলোর উপযোগী)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--gold)] text-sm font-semibold text-[var(--ink)] shrink-0 transition-colors"
            >
              {theme === 'dark' ? 'হালকা করুন' : 'গাঢ় করুন'}
            </button>
          </div>

          {/* Font Size Row */}
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--surface-alt)] flex items-center justify-center text-[var(--accent)] shrink-0">
                  <Type className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-[15px] text-[var(--ink)]">লেখার আকার</div>
                  <div className="text-xs text-[var(--muted)] tabular-nums">
                    বর্তমান আকার: {toBengaliDigits(Math.round(fontSize))} পিক্সেল
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeFontSize(fontSize - 1.5)}
                  className="min-w-[44px] min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--gold)] font-bold text-sm text-[var(--ink)]"
                  aria-label="লেখা ছোট করুন"
                >
                  ক−
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFontSize(fontSize + 1.5)}
                  className="min-w-[44px] min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--gold)] font-bold text-sm text-[var(--ink)]"
                  aria-label="লেখা বড় করুন"
                >
                  ক+
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--canvas)] border border-[var(--line)] px-4 py-3 reading-prose text-[var(--ink)]">
              সাইয়্যিদুনা হযরত খ্বলীফাতুল উমাম আলাইহিস সালাম উনার সীরাত মুবারক।
            </div>
          </div>

          {/* Offline & Sync Status Row */}
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--surface-alt)] flex items-center justify-center text-[var(--accent)] shrink-0 mt-0.5">
                {isOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[15px] text-[var(--ink)]">
                  সংরক্ষিত সীরাত ও ডাটাবেজ ({toBengaliDigits(articlesCount)}টি অধ্যায়)
                </div>
                <div className="text-xs text-[var(--muted)] mt-0.5 leading-relaxed">
                  {dbStatusMessage ||
                    (isOnline
                      ? 'অনলাইন ও অফলাইন উভয় মোডেই সক্রিয়'
                      : 'অফলাইন মোডে সংরক্ষিত অধ্যায় ব্যবহৃত হচ্ছে')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSyncDb}
              disabled={syncing || !isOnline}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--gold)] text-sm font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>সিঙ্ক করুন</span>
            </button>
          </div>
        </section>

        {/* Admin Panel Entry */}
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface-alt)] flex items-center justify-center text-[var(--accent)] shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[15px] text-[var(--ink)]">অ্যাডমিন প্যানেল</div>
              <div className="text-xs text-[var(--muted)]">
                নতুন সীরাত যোগ, সম্পাদনা, ওয়ার্ড আপলোড ও Supabase ডাটাবেজ পরিচালনা
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--gold-soft)] bg-[var(--canvas)] hover:border-[var(--gold)] text-sm font-semibold text-[var(--accent)] inline-flex items-center gap-1.5 shrink-0"
          >
            <Database className="w-4 h-4" />
            <span>প্রবেশ</span>
          </button>
        </section>
      </div>
    </div>
  );
};
