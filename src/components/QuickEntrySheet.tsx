import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { MAX_TEXT_LENGTH } from '../types';

export type QuickEntryKind = 'slipUp' | 'blocker' | 'motivation';

interface QuickEntrySheetProps {
  kind: QuickEntryKind | null;
  initialValue?: string;
  onClose: () => void;
  onSubmit: (kind: QuickEntryKind, text: string) => void;
}

const SHEET_COPY: Record<
  QuickEntryKind,
  { title: string; placeholder: string; submitLabel: string; ariaLabel: string }
> = {
  slipUp: {
    title: 'New slip-up',
    placeholder: 'Log a slip-up or avoided habit...',
    submitLabel: 'Add',
    ariaLabel: 'Slip-up description',
  },
  blocker: {
    title: 'New blocker',
    placeholder: 'Log an external blocker...',
    submitLabel: 'Add',
    ariaLabel: 'Blocker description',
  },
  motivation: {
    title: 'Motivation line',
    placeholder: 'Add a motivation line for today',
    submitLabel: 'Save',
    ariaLabel: 'Daily motivation line',
  },
};

export const QuickEntrySheet: React.FC<QuickEntrySheetProps> = ({
  kind,
  initialValue = '',
  onClose,
  onSubmit,
}) => {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!kind) return;
    setValue(initialValue);
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(t);
  }, [kind, initialValue]);

  useEffect(() => {
    if (!kind) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [kind, onClose]);

  if (!kind) return null;

  const copy = SHEET_COPY[kind];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim().slice(0, MAX_TEXT_LENGTH);
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    onSubmit(kind, trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 dark:bg-black/65"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div className="animate-sheet-up w-full max-w-2xl rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center justify-between gap-4 pb-4">
          <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            {copy.title}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${copy.title}`}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={value}
            maxLength={MAX_TEXT_LENGTH}
            onChange={(e) => setValue(e.target.value)}
            placeholder={copy.placeholder}
            aria-label={copy.ariaLabel}
            className="flex-1 min-h-[46px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-2.5 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] placeholder:font-normal placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
          />
          <button
            type="submit"
            className="min-h-[46px] px-4 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.submitLabel}
          </button>
        </form>
      </div>
    </div>
  );
};
