import React, {useEffect, useRef, useState} from 'react';
import {ArrowUp, BookOpen, Copy, Check, RotateCcw, Share2, Square} from 'lucide-react';
import {STARTER_QUESTIONS} from '../data/seeratKb';
import type {Article, ChatMessage} from '../types';
import {streamServerChat} from '../utils/chatClient';
import {cleanReplyMarkdown, parseReply, shareOrCopyText} from '../utils/helpers';
import {smartOfflineAnswer} from '../utils/offlineSearch';

interface ChatViewProps {
  articles: Article[];
  messages: ChatMessage[];
  isOnline: boolean;
  onUpdateMessages: (next: ChatMessage[]) => void;
  onNewChat: () => void;
  onToast: (msg: string) => void;
  pendingQuestion: string | null;
  onClearPendingQuestion: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  articles,
  messages,
  isOnline,
  onUpdateMessages,
  onNewChat,
  onToast,
  pendingQuestion,
  onClearPendingQuestion,
}) => {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const rawBufferRef = useRef('');

  const scrollToBottom = (force = false) => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
    if (force || nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length]);

  useEffect(() => {
    if (streamingText !== null) {
      scrollToBottom(false);
    }
  }, [streamingText]);

  const askQuestion = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query || busy) return;

    setBusy(true);
    setInput('');
    rawBufferRef.current = '';
    setStreamingText('');

    const userMsg: ChatMessage = {u: 1, t: query};
    const nextHistory = [...messages, userMsg];
    onUpdateMessages(nextHistory);

    const controller = new AbortController();
    controllerRef.current = controller;

    let usedAi = false;
    if (isOnline) {
      try {
        usedAi = await streamServerChat(
          query,
          messages,
          articles,
          (piece) => {
            rawBufferRef.current += piece;
            const cleaned = cleanReplyMarkdown(rawBufferRef.current);
            const idx = cleaned.indexOf('[[');
            const visible =
              idx >= 0
                ? cleaned.slice(0, idx).trimEnd()
                : cleaned.endsWith('[')
                  ? cleaned.slice(0, -1)
                  : cleaned;
            setStreamingText(visible);
          },
          controller.signal
        );
      } catch {
        if (!controller.signal.aborted) {
          usedAi = false;
        }
      }
    }

    let finalAnswer = '';
    let finalSuggestions: string[] = [];
    let mode: 'ai' | 'offline' = 'ai';

    if (usedAi || rawBufferRef.current.trim().length > 0) {
      const parsed = parseReply(rawBufferRef.current);
      finalAnswer = parsed.answer || 'উত্তর থামানো হয়েছে।';
      finalSuggestions = controller.signal.aborted ? [] : parsed.suggestions;
      mode = 'ai';
    } else if (!controller.signal.aborted) {
      const off = smartOfflineAnswer(query, articles, messages);
      finalAnswer = off.answer;
      finalSuggestions = off.suggestions;
      mode = 'offline';
    } else {
      finalAnswer = 'উত্তর থামানো হয়েছে।';
    }

    setStreamingText(null);
    controllerRef.current = null;
    setBusy(false);

    onUpdateMessages([
      ...nextHistory,
      {
        u: 0,
        t: finalAnswer,
        suggestions: finalSuggestions,
        mode,
      },
    ]);
  };

  useEffect(() => {
    if (pendingQuestion && !busy) {
      const qToAsk = pendingQuestion;
      onClearPendingQuestion();
      void askQuestion(qToAsk);
    }
  }, [pendingQuestion, busy]);

  const handleStop = () => {
    controllerRef.current?.abort();
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      onToast('উত্তর কপি করা হয়েছে');
      setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 2000);
    } catch {
      onToast('কপি করা যায়নি');
    }
  };

  const handleShare = async (text: string) => {
    const res = await shareOrCopyText('সীরাতে খলীফাতুল উমাম', text);
    if (res === 'copied') onToast('শেয়ারের জন্য কপি করা হয়েছে');
  };

  const lastMessage = messages[messages.length - 1];
  const activeSuggestions =
    !busy && lastMessage?.u === 0 && lastMessage.suggestions?.length
      ? lastMessage.suggestions
      : [];

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--canvas)]">
      {/* Scrollable Chat Stream */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 pt-4 pb-4 scroll-smooth"
      >
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          {messages.length === 0 ? (
            <div className="pt-2 sm:pt-6 pb-4 flex flex-col gap-6">
              {/* Welcome Card */}
              <div className="rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 sm:p-6 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl btn-primary-gradient border border-[var(--gold)] flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6 text-[#FAF6F0]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink)] leading-snug">
                      আসসালামু আলাইকুম
                    </h2>
                    <p className="mt-1.5 text-[15px] sm:text-base leading-relaxed text-[var(--muted)]">
                      সাইয়্যিদুনা হযরত খ্বলীফাতুল উমাম আলাইহিস সালাম উনার সীরাত মুবারক সম্পর্কে যা জানতে চান, নিচে লিখুন অথবা যেকোনো প্রশ্ন বেছে নিন।
                    </p>
                  </div>
                </div>
              </div>

              {/* Starter Question Chips */}
              <div>
                <p className="text-xs font-semibold text-[var(--muted)] mb-3 px-1">
                  জনপ্রিয় জিজ্ঞাসা
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_QUESTIONS.map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => void askQuestion(sq)}
                      className="min-h-[46px] text-left rounded-2xl px-4 py-3 bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--gold)] text-[14.5px] font-medium text-[var(--ink)] transition-colors active:scale-[0.99]"
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, idx) => {
                const isUser = msg.u === 1;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[85%] px-4 py-3.5 reading-prose whitespace-pre-wrap break-words ${
                        isUser
                          ? 'btn-primary-gradient text-[#FAF6F0] rounded-2xl rounded-tr-sm shadow-sm'
                          : 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-2xl rounded-tl-sm shadow-sm'
                      }`}
                    >
                      {msg.t}
                    </div>

                    {!isUser && (
                      <div className="flex items-center gap-3 mt-1.5 px-1 text-xs text-[var(--muted)]">
                        <span>{msg.mode === 'offline' ? 'অফলাইন সংরক্ষিত তথ্য' : 'সীরাত মুবারক ভিত্তিক'}</span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.t, idx)}
                          className="inline-flex items-center gap-1 min-h-[32px] px-1.5 rounded-lg hover:text-[var(--accent)] transition-colors"
                          aria-label="উত্তর কপি করুন"
                        >
                          {copiedIdx === idx ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>কপি</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShare(msg.t)}
                          className="inline-flex items-center gap-1 min-h-[32px] px-1.5 rounded-lg hover:text-[var(--accent)] transition-colors"
                          aria-label="উত্তর শেয়ার করুন"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>শেয়ার</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Streaming Bubble */}
              {busy && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[90%] sm:max-w-[85%] px-4 py-3.5 reading-prose whitespace-pre-wrap break-words bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-2xl rounded-tl-sm shadow-sm">
                    {streamingText ? (
                      <>
                        {streamingText}
                        <span className="streaming-caret" aria-hidden="true" />
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 py-1.5 px-1" aria-label="উত্তর তৈরি হচ্ছে">
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)] typing-dot" />
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)] typing-dot" />
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)] typing-dot" />
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Follow-up Suggestions */}
              {activeSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {activeSuggestions.map((sg) => (
                    <button
                      key={sg}
                      type="button"
                      onClick={() => void askQuestion(sg)}
                      className="min-h-[42px] px-4 py-2 rounded-2xl bg-[var(--surface)] border border-[var(--gold-soft)] hover:border-[var(--gold)] text-[13.5px] font-medium text-[var(--accent)] text-left transition-colors active:scale-[0.98]"
                    >
                      {sg}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bottom Input Composer */}
      <div className="flex-none border-t border-[var(--line)] bg-[var(--canvas)] px-3 sm:px-6 py-2.5">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onNewChat}
                disabled={busy}
                title="নতুন জিজ্ঞাসা"
                aria-label="নতুন জিজ্ঞাসা শুরু করুন"
                className="min-w-[44px] min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--gold)] flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && !busy) {
                  void askQuestion(input);
                }
              }}
              placeholder="আপনার প্রশ্ন লিখুন…"
              aria-label="আপনার প্রশ্ন লিখুন"
              autoComplete="off"
              className="flex-1 min-w-0 min-h-[46px] rounded-full px-4 sm:px-5 bg-[var(--surface)] border border-[var(--line)] focus:border-[var(--gold)] focus:outline-none text-[15.5px] text-[var(--ink)] placeholder:text-[var(--muted)] transition-colors"
            />

            <button
              type="button"
              onClick={() => (busy ? handleStop() : void askQuestion(input))}
              disabled={!busy && !input.trim()}
              aria-label={busy ? 'থামান' : 'পাঠান'}
              className={`min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 disabled:opacity-45 ${
                busy
                  ? 'bg-[#B83227] text-white'
                  : 'btn-primary-gradient text-[#FAF6F0] border border-[var(--gold-soft)] shadow-sm'
              }`}
            >
              {busy ? <Square className="w-4 h-4 fill-current" /> : <ArrowUp className="w-5 h-5" />}
            </button>
          </div>
          <p className="text-[11.5px] text-[var(--muted)] text-center mt-1.5">
            উত্তর শুধু সংরক্ষিত সীরাত মুবারকের তথ্যের ভিত্তিতে দেওয়া হয়
          </p>
        </div>
      </div>
    </div>
  );
};
