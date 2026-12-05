import React, { useEffect, useRef, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { getEffectiveHabitStreak } from '../services/habitStorage';
import { type Habit } from '../types';
import { getTodayDateStr } from '../utils/dateAndTime';

interface HabitRowProps {
  habit: Habit;
  completed: boolean;
  variant: 'slim' | 'manage';
  onToggle: (habit: Habit) => void;
  onOpenDetail?: (habit: Habit) => void;
  onDeletePermanent?: (habitId: string) => void;
}

const REVEAL_LEFT_WIDTH = 92; // Complete toggle width (px)

export const HabitRow: React.FC<HabitRowProps> = ({
  habit,
  completed,
  variant,
  onToggle,
  onOpenDetail,
  onDeletePermanent,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const rowRef = useRef<HTMLLIElement>(null);
  const justSwipedRef = useRef(false);
  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    baseOffset: number;
    swiping: boolean;
    cancelled: boolean;
    startedOnControl: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    swiping: false,
    cancelled: false,
    startedOnControl: false,
  });

  useEffect(() => {
    if (!isConfirmingDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsConfirmingDelete(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isConfirmingDelete]);

  useEffect(() => {
    if (isConfirmingDelete) {
      setOffsetX(0);
      setIsDragging(false);
    }
  }, [isConfirmingDelete]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isConfirmingDelete) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement;
    const startedOnControl = Boolean(target.closest('button, input, a'));

    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: offsetX,
      swiping: false,
      cancelled: false,
      startedOnControl,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = pointerStateRef.current;
    if (!st.active || st.cancelled || e.pointerId !== st.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.swiping) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        st.cancelled = true;
        return;
      }
      // Left-to-right swipe only (dx > 0), or closing an already-revealed left switch (baseOffset > 0)
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2 && (dx > 0 || st.baseOffset > 0)) {
        st.swiping = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else {
        return;
      }
    }

    const rowWidth = rowRef.current?.offsetWidth || 320;
    const rawOffset = st.baseOffset + dx;
    const maxPositive = rowWidth * 0.8;
    const clamped = Math.max(0, Math.min(maxPositive, rawOffset));
    setOffsetX(clamped);
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = pointerStateRef.current;
    if (!st.active || e.pointerId !== st.pointerId) return;

    const wasSwiping = st.swiping;
    st.active = false;
    st.swiping = false;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (!wasSwiping) {
      if (offsetX > 0 && !st.startedOnControl) {
        setOffsetX(0);
      }
      return;
    }

    justSwipedRef.current = true;
    window.setTimeout(() => {
      justSwipedRef.current = false;
    }, 80);

    const rowWidth = rowRef.current?.offsetWidth || 320;
    const revealThreshold = rowWidth * 0.25;
    const commitThreshold = rowWidth * 0.65;

    if (offsetX >= commitThreshold) {
      setOffsetX(0);
      onToggle(habit);
    } else if (offsetX >= revealThreshold) {
      setOffsetX(REVEAL_LEFT_WIDTH);
    } else {
      setOffsetX(0);
    }
  };

  const rowWidth = rowRef.current?.offsetWidth || 320;
  const isCommitRight = offsetX >= rowWidth * 0.65;
  const streak = variant === 'manage' ? getEffectiveHabitStreak(habit, getTodayDateStr()) : 0;

  return (
    <li
      ref={rowRef}
      className="relative overflow-hidden bg-[#F4F4F4] dark:bg-[#161616]"
    >
      {/* Left revealed layer (Swipe left-to-right -> Completion switch) */}
      {offsetX > 0 && !isConfirmingDelete && (
        <div className="absolute inset-y-0 left-0 flex items-center pl-2 z-0">
          <button
            type="button"
            onClick={() => {
              setOffsetX(0);
              onToggle(habit);
            }}
            aria-label={
              completed
                ? `Mark "${habit.name}" incomplete`
                : `Mark "${habit.name}" complete`
            }
            className={`min-h-[38px] px-3 rounded-lg flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
              isCommitRight || !completed
                ? 'bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                : 'bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] border border-[#000000]/20 dark:border-[#333333]'
            }`}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{completed ? 'Undo' : 'Done'}</span>
          </button>
        </div>
      )}

      {isConfirmingDelete && variant === 'manage' && onDeletePermanent ? (
        <div className="relative z-10 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate min-w-0 flex-1">
            Delete <span className="text-[#666666] dark:text-[#999999]">“{habit.name}”</span>?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsConfirmingDelete(false);
                onDeletePermanent(habit.id);
              }}
              className="min-h-[34px] px-3 rounded-lg text-xs font-medium border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(false)}
              className="min-h-[34px] px-3 rounded-lg text-xs font-medium border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishSwipe}
          onPointerCancel={finishSwipe}
          onClickCapture={(e) => {
            if (justSwipedRef.current) {
              e.preventDefault();
              e.stopPropagation();
              return;
            }
            if (offsetX > 0) {
              e.preventDefault();
              e.stopPropagation();
              setOffsetX(0);
            }
          }}
          style={{
            transform: `translateX(${offsetX}px)`,
            touchAction: 'pan-y',
          }}
          className={`relative z-10 bg-[#F4F4F4] dark:bg-[#161616] px-4 py-1.5 flex items-center gap-2.5 select-none ${
            isDragging ? '' : 'transition-transform duration-150 ease-out'
          }`}
        >
          <button
            type="button"
            onClick={() => onToggle(habit)}
            aria-label={
              completed
                ? `Mark "${habit.name}" incomplete`
                : `Mark "${habit.name}" done`
            }
            aria-pressed={completed}
            className="min-h-[42px] min-w-[36px] -ml-1.5 flex items-center justify-center shrink-0 active:scale-[0.99] transition-transform duration-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
          >
            <span
              className={`w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center transition-colors ${
                completed
                  ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                  : 'border-[#000000] dark:border-[#999999] bg-[#FFFFFF] dark:bg-[#0A0A0A]'
              }`}
            >
              {completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
            </span>
          </button>

          {variant === 'manage' && onOpenDetail ? (
            <button
              type="button"
              onClick={() => onOpenDetail(habit)}
              className="flex-1 min-w-0 min-h-[42px] flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform duration-100 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 ${habit.colorClass}`}
                  aria-hidden="true"
                >
                  {habit.icon}
                </span>
                <span
                  className={`text-[15px] leading-snug truncate ${
                    completed
                      ? 'text-[#666666] dark:text-[#999999]'
                      : 'text-[#000000] dark:text-[#F5F5F5]'
                  }`}
                >
                  {habit.name}
                </span>
              </span>

              <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums whitespace-nowrap shrink-0">
                🔥 {streak} {streak === 1 ? 'day' : 'days'}
              </span>
            </button>
          ) : (
            <div className="flex-1 min-w-0 min-h-[40px] flex items-center gap-2.5">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 ${habit.colorClass}`}
                aria-hidden="true"
              >
                {habit.icon}
              </span>
              <span
                className={`text-[15px] leading-snug truncate ${
                  completed
                    ? 'line-through text-[#666666] dark:text-[#999999]'
                    : 'text-[#000000] dark:text-[#F5F5F5]'
                }`}
              >
                {habit.name}
              </span>
            </div>
          )}

          {variant === 'manage' && onDeletePermanent && (
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
              aria-label={`Delete "${habit.name}"`}
              title="Delete habit"
              className="min-h-[40px] min-w-[36px] -mr-1.5 rounded-lg flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </li>
  );
};
