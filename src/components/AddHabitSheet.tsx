import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { HABIT_ICON_OPTIONS, MAX_HABIT_NAME_LENGTH, type HabitIconOption } from '../types';

interface AddHabitSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (payload: { name: string; icon: string; colorClass: string }) => void;
}

export const AddHabitSheet: React.FC<AddHabitSheetProps> = ({
  isOpen,
  onClose,
  onAdd,
}) => {
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<HabitIconOption>(HABIT_ICON_OPTIONS[0]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setSelectedIcon(HABIT_ICON_OPTIONS[0]);
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().slice(0, MAX_HABIT_NAME_LENGTH);
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    onAdd({
      name: trimmed,
      icon: selectedIcon.emoji,
      colorClass: selectedIcon.colorClass,
    });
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
      aria-label="New habit"
    >
      <div className="animate-sheet-up w-full max-w-2xl rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center justify-between gap-4 pb-4">
          <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            New habit
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new habit"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 ${selectedIcon.colorClass}`}
              aria-hidden="true"
            >
              {selectedIcon.emoji}
            </span>
            <input
              ref={inputRef}
              type="text"
              value={name}
              maxLength={MAX_HABIT_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
              placeholder="Habit name"
              aria-label="Habit name"
              className="flex-1 min-h-[46px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-2.5 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] placeholder:font-normal placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
            />
          </div>

          <div
            role="radiogroup"
            aria-label="Pick habit icon"
            className="flex flex-wrap items-center gap-2"
          >
            {HABIT_ICON_OPTIONS.map((opt) => {
              const isSelected = selectedIcon.id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={opt.label}
                  onClick={() => setSelectedIcon(opt)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-base transition-all duration-100 cursor-pointer ${opt.colorClass} ${
                    isSelected
                      ? 'ring-2 ring-[#000000] dark:ring-[#FFFFFF] scale-105'
                      : 'opacity-80 hover:opacity-100 active:scale-[0.96]'
                  }`}
                >
                  {opt.emoji}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            Add habit
          </button>
        </form>
      </div>
    </div>
  );
};
