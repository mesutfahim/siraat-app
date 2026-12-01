import React, {useMemo, useState} from 'react';
import {Download, History, MessageSquare, Search, Trash2} from 'lucide-react';
import type {ChatSession} from '../types';
import {downloadBlob, toBengaliDigits} from '../utils/helpers';

interface HistoryViewProps {
  chats: ChatSession[];
  currentChatId: number | null;
  onSelectChat: (chat: ChatSession) => void;
  onDeleteChat: (id: number) => void;
  onClearAllChats: () => void;
  onToast: (msg: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  chats,
  currentChatId,
  onSelectChat,
  onDeleteChat,
  onClearAllChats,
  onToast,
}) => {
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.t.toLowerCase().includes(q) ||
        c.m.some((msg) => msg.t.toLowerCase().includes(q))
    );
  }, [chats, query]);

  const handleExportChat = (chat: ChatSession) => {
    const text = chat.m.map((h) => `${h.u ? 'প্রশ্ন' : 'উত্তর'}: ${h.t}`).join('\n\n');
    downloadBlob(new Blob([text], {type: 'text/plain;charset=utf-8'}), 'seerat-chat.txt');
    onToast('কথোপকথন সংরক্ষণ করা হয়েছে');
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setConfirmClear(false);
    onClearAllChats();
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 sm:px-6 py-5 bg-[var(--canvas)]">
      <div className="max-w-3xl mx-auto flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink)]">
              জিজ্ঞাসার ইতিহাস
            </h1>
            <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5 tabular-nums">
              {chats.length
                ? `মোট ${toBengaliDigits(chats.length)}টি সংরক্ষিত কথোপকথন`
                : 'এখনো কোনো জিজ্ঞাসা সংরক্ষিত হয়নি'}
            </p>
          </div>

          {chats.length > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              className={`min-h-[42px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors ${
                confirmClear
                  ? 'border-[#C62828] bg-[#C62828] text-white'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[#C62828] hover:border-[#C62828]'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>{confirmClear ? 'নিশ্চিত? আবার চাপুন' : 'সব মুছুন'}</span>
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="পূর্বের জিজ্ঞাসা খুঁজুন…"
            aria-label="পূর্বের জিজ্ঞাসা খুঁজুন"
            className="w-full min-h-[46px] pl-11 pr-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)]"
          />
        </div>

        {/* List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-8 text-center">
            <History className="w-8 h-8 text-[var(--muted)] mx-auto mb-2 opacity-60" />
            <p className="text-sm text-[var(--muted)]">
              {chats.length ? 'খোঁজা শব্দের সাথে কোনো ইতিহাস মেলেনি।' : 'আপনার করা প্রশ্ন ও উত্তর এখানে জমা থাকবে।'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filtered.map((chat) => {
              const isCurrent = chat.id === currentChatId;
              const dateObj = new Date(chat.id);
              const dateLabel = Number.isNaN(dateObj.getTime())
                ? ''
                : dateObj.toLocaleDateString('bn-BD', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  });

              return (
                <div
                  key={chat.id}
                  className={`rounded-2xl bg-[var(--surface)] border p-3.5 sm:p-4 flex items-center gap-3 transition-colors ${
                    isCurrent ? 'border-[var(--gold)]' : 'border-[var(--line)] hover:border-[var(--gold-soft)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat)}
                    className="flex-1 min-w-0 text-left flex items-start gap-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center shrink-0 text-[var(--accent)] mt-0.5">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[15px] text-[var(--ink)] truncate">
                        {chat.t}
                      </div>
                      <div className="text-xs text-[var(--muted)] mt-1 tabular-nums">
                        <span>{toBengaliDigits(chat.m.length)}টি বার্তা</span>
                        {dateLabel && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{dateLabel}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExportChat(chat)}
                      aria-label="টেক্সট হিসেবে সংরক্ষণ করুন"
                      className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-[var(--muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-alt)] transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteChat(chat.id)}
                      aria-label="ইতিহাস মুছুন"
                      className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-[var(--muted)] hover:text-[#C62828] hover:bg-[var(--surface-alt)] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
