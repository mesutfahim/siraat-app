import React from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';

interface InstallGuideModalProps {
  open: boolean;
  isIOS: boolean;
  onClose: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({open, isIOS, onClose}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="অ্যাপ ইনস্টল নির্দেশিকা"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 sm:p-6 pb-safe shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--line)] mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl btn-primary-gradient border border-[var(--gold)] flex items-center justify-center text-[#FAF6F0] shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                {isIOS ? 'iPhone / iPad-এ ইনস্টল করুন' : 'অ্যান্ড্রয়েড ফোনে ইনস্টল করুন'}
              </h3>
              <p className="text-xs text-[var(--muted)]">সীরাতে খলীফাতুল উমাম অ্যাপ</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-alt)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-4 space-y-2.5 text-sm text-[var(--ink)] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">১.</span>
              <span>
                Safari ব্রাউজারের নিচে <Share className="w-4 h-4 inline mx-0.5 text-[var(--accent)]" /> <strong>Share</strong> বাটনে ট্যাপ করুন।
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">২.</span>
              <span>নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">৩.</span>
              <span>উপরে ডানদিকে <strong>Add</strong> চাপলেই অ্যাপটি হোম স্ক্রিনে যুক্ত হয়ে যাবে।</span>
            </li>
          </ol>
        ) : (
          <ol className="mt-4 space-y-2.5 text-sm text-[var(--ink)] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">১.</span>
              <span>আপনার অ্যান্ড্রয়েড ফোনের <strong>Google Chrome</strong> ব্রাউজারে এই লিংকটি খুলুন।</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">২.</span>
              <span>উপরের ডানদিকের থ্রি-ডট মেনু (<strong>⋮</strong>) ট্যাপ করুন।</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--accent)]">৩.</span>
              <span>
                <Download className="w-4 h-4 inline mx-0.5 text-[var(--accent)]" /> <strong>Install app</strong> অথবা <strong>Add to Home screen</strong> ট্যাপ করুন।
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[46px] rounded-xl btn-primary-gradient text-[#FAF6F0] text-sm font-semibold"
        >
          বুঝেছি
        </button>
      </div>
    </div>
  );
};
