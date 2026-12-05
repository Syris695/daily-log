import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { getEffectiveHabitStreak } from '../services/habitStorage';
import { type Habit } from '../types';
import { getTodayDateStr } from '../utils/dateAndTime';

interface HabitDetailSheetProps {
  habit: Habit | null;
  onClose: () => void;
  onDeletePermanent: (habitId: string) => void;
}

export const HabitDetailSheet: React.FC<HabitDetailSheetProps> = ({
  habit,
  onClose,
  onDeletePermanent,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!habit) return;
    setConfirmingDelete(false);
  }, [habit]);

  useEffect(() => {
    if (!habit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmingDelete) {
          setConfirmingDelete(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [habit, confirmingDelete, onClose]);

  if (!habit) return null;

  const todayStr = getTodayDateStr();
  const currentStreak = getEffectiveHabitStreak(habit, todayStr);
  const longestStreak = Math.max(habit.longestStreak, currentStreak);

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
      aria-label={habit.name}
    >
      <div className="animate-sheet-up w-full max-w-2xl rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-4 pb-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0 ${habit.colorClass}`}
              aria-hidden="true"
            >
              {habit.icon}
            </span>
            <h2 className="text-lg font-bold tracking-tight text-[#000000] dark:text-[#F5F5F5] truncate">
              {habit.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close habit details"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-3.5">
            <p className="text-xs text-[#666666] dark:text-[#999999]">Current streak</p>
            <p className="mt-1 text-lg font-semibold text-[#000000] dark:text-[#F5F5F5] tabular-nums">
              🔥 {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
            </p>
          </div>

          <div className="rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-3.5">
            <p className="text-xs text-[#666666] dark:text-[#999999]">Longest streak</p>
            <p className="mt-1 text-lg font-semibold text-[#000000] dark:text-[#F5F5F5] tabular-nums">
              {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        {confirmingDelete ? (
          <div className="rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4 flex items-center justify-between gap-3">
            <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
              Delete <span className="text-[#666666] dark:text-[#999999]">“{habit.name}”</span> and streak history?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onDeletePermanent(habit.id)}
                className="min-h-[36px] px-3 rounded-lg bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium active:scale-[0.99] cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="min-h-[36px] px-3 rounded-lg border border-[#000000]/20 dark:border-[#333333] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] active:scale-[0.99] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="w-full min-h-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 py-2 flex items-center justify-center gap-2 text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete habit</span>
          </button>
        )}
      </div>
    </div>
  );
};
