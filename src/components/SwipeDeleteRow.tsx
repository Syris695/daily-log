import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface SwipeDeleteRowProps {
  itemLabel: string;
  onConfirmDelete: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

const REVEAL_DELETE_WIDTH = 92; // px

export const SwipeDeleteRow: React.FC<SwipeDeleteRowProps> = ({
  itemLabel,
  onConfirmDelete,
  disabled = false,
  className = 'rounded-xl bg-[#FFFFFF] dark:bg-[#0A0A0A]',
  children,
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
    startedOnDeleteButton: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    swiping: false,
    cancelled: false,
    startedOnDeleteButton: false,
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
    if (disabled || isConfirmingDelete) {
      setOffsetX(0);
      setIsDragging(false);
    }
  }, [disabled, isConfirmingDelete]);

  const triggerDeleteConfirmation = () => {
    setOffsetX(0);
    setIsConfirmingDelete(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isConfirmingDelete) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement;
    const startedOnDeleteButton = Boolean(target.closest('[data-swipe-delete-btn="true"]'));
    if (startedOnDeleteButton) return;

    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: offsetX,
      swiping: false,
      cancelled: false,
      startedOnDeleteButton: false,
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
      // Only initiate swipe right-to-left (dx < 0) or closing an already revealed row (baseOffset < 0)
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2 && (dx < 0 || st.baseOffset < 0)) {
        st.swiping = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors
        }
      } else {
        return;
      }
    }

    const rowWidth = rowRef.current?.offsetWidth || 320;
    const rawOffset = st.baseOffset + dx;
    const minOffset = -rowWidth * 0.8;
    const clamped = Math.max(minOffset, Math.min(0, rawOffset));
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
      return;
    }

    justSwipedRef.current = true;
    window.setTimeout(() => {
      justSwipedRef.current = false;
    }, 80);

    const rowWidth = rowRef.current?.offsetWidth || 320;
    const revealThreshold = rowWidth * 0.25;
    const commitThreshold = rowWidth * 0.65;

    if (offsetX <= -commitThreshold) {
      triggerDeleteConfirmation();
    } else if (offsetX <= -revealThreshold) {
      setOffsetX(-REVEAL_DELETE_WIDTH);
    } else {
      setOffsetX(0);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (justSwipedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (offsetX < 0) {
      e.preventDefault();
      e.stopPropagation();
      setOffsetX(0);
    }
  };

  return (
    <li
      ref={rowRef}
      className={`relative overflow-hidden ${className}`}
    >
      {/* Right revealed layer (Delete only) */}
      {offsetX < 0 && !isConfirmingDelete && (
        <div className="absolute inset-y-0 right-0 flex items-center pr-2 z-0">
          <button
            type="button"
            data-swipe-delete-btn="true"
            onClick={triggerDeleteConfirmation}
            aria-label={`Delete "${itemLabel}"`}
            className="min-h-[38px] px-3 rounded-lg bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {isConfirmingDelete ? (
        <div className="relative z-10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate min-w-0 flex-1">
            Delete <span className="text-[#666666] dark:text-[#999999]">“{itemLabel}”</span>?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsConfirmingDelete(false);
                onConfirmDelete();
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
          onClickCapture={handleClickCapture}
          style={{
            transform: `translateX(${offsetX}px)`,
            touchAction: 'pan-y',
          }}
          className={`relative z-10 ${className} ${
            isDragging ? '' : 'transition-transform duration-150 ease-out'
          }`}
        >
          {children}
        </div>
      )}
    </li>
  );
};
