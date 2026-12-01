import React, { useEffect, useRef, useState } from 'react';
import { Archive, Check, Flag, Pencil, Trash2, X } from 'lucide-react';
import { MAX_TEXT_LENGTH, type Task } from '../types';
import { formatTaskTimeDisplay, getPriorityOption } from '../utils/dateAndTime';

interface TaskRowProps {
  task: Task;
  onToggle: (task: Task) => void;
  onUpdateText: (task: Task, newText: string) => void;
  onEditDetails: (task: Task) => void;
  onArchive: (task: Task) => void;
  onRequestDeleteConfirm: (taskId: string) => void;
}

const REVEAL_RIGHT_WIDTH = 144; // Archive + Delete width (px)
const REVEAL_LEFT_WIDTH = 92;   // Complete toggle width (px)

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  onToggle,
  onUpdateText,
  onEditDetails,
  onArchive,
  onRequestDeleteConfirm,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [draftText, setDraftText] = useState(task.text);
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const rowRef = useRef<HTMLLIElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
    setDraftText(task.text);
  }, [task.text]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (!isConfirmingDelete) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsConfirmingDelete(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmingDelete]);

  // Reset swipe offset when entering edit or confirm mode
  useEffect(() => {
    if (isEditing || isConfirmingDelete) {
      setOffsetX(0);
      setIsDragging(false);
    }
  }, [isEditing, isConfirmingDelete]);

  const commitEdit = () => {
    const trimmed = draftText.trim().slice(0, MAX_TEXT_LENGTH);
    setIsEditing(false);
    if (!trimmed) {
      setDraftText(task.text);
      return;
    }
    if (trimmed !== task.text) {
      onUpdateText(task, trimmed);
    }
  };

  const cancelEdit = () => {
    setDraftText(task.text);
    setIsEditing(false);
  };

  const triggerDeleteConfirmation = () => {
    setOffsetX(0);
    setIsEditing(false);
    setIsConfirmingDelete(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditing || isConfirmingDelete) return;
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
      // Cancel swipe if vertical scroll intent dominates
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        st.cancelled = true;
        return;
      }
      // Require intentional horizontal drag (> 10px) before engaging swipe
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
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
    const maxNegative = -rowWidth * 0.8;
    const clamped = Math.max(maxNegative, Math.min(maxPositive, rawOffset));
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
      // If row was revealed and user tapped the card surface (not a button), snap closed
      if (offsetX !== 0 && !st.startedOnControl) {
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

    if (offsetX <= -commitThreshold) {
      // Full right-to-left swipe -> trigger Delete flow directly
      triggerDeleteConfirmation();
    } else if (offsetX <= -revealThreshold) {
      setOffsetX(-REVEAL_RIGHT_WIDTH);
    } else if (offsetX >= commitThreshold) {
      // Full left-to-right swipe -> toggle complete directly
      setOffsetX(0);
      onToggle(task);
    } else if (offsetX >= revealThreshold) {
      setOffsetX(REVEAL_LEFT_WIDTH);
    } else {
      setOffsetX(0);
    }
  };

  const rowWidth = rowRef.current?.offsetWidth || 320;
  const isCommitRight = offsetX >= rowWidth * 0.65;
  const isCommitLeft = offsetX <= -rowWidth * 0.65;
  const timeDisplay = formatTaskTimeDisplay(task);
  const priorityOption = getPriorityOption(task.priority);

  return (
    <li
      ref={rowRef}
      className="relative overflow-hidden rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616]"
    >
      {/* Left revealed layer (Swipe left-to-right -> Completion switch) */}
      {offsetX > 0 && !isConfirmingDelete && (
        <div className="absolute inset-y-0 left-0 flex items-center pl-2 z-0">
          <button
            type="button"
            onClick={() => {
              setOffsetX(0);
              onToggle(task);
            }}
            aria-label={task.completed ? `Mark "${task.text}" incomplete` : `Mark "${task.text}" complete`}
            className={`min-h-[44px] px-3 rounded-lg flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
              isCommitRight || !task.completed
                ? 'bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                : 'bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] border border-[#000000]/20 dark:border-[#333333]'
            }`}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{task.completed ? 'Undo' : 'Done'}</span>
          </button>
        </div>
      )}

      {/* Right revealed layer (Swipe right-to-left -> Archive & Delete) */}
      {offsetX < 0 && !isConfirmingDelete && (
        <div className="absolute inset-y-0 right-0 flex items-center gap-1.5 pr-2 z-0">
          {!isCommitLeft && (
            <button
              type="button"
              onClick={() => {
                setOffsetX(0);
                onArchive(task);
              }}
              aria-label={`Archive "${task.text}"`}
              className="min-h-[44px] px-2.5 rounded-lg border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Archive</span>
            </button>
          )}
          <button
            type="button"
            onClick={triggerDeleteConfirmation}
            aria-label={`Delete "${task.text}"`}
            className="min-h-[44px] px-2.5 rounded-lg bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Foreground swipeable card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onClickCapture={(e) => {
          if (justSwipedRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        style={{
          transform: `translateX(${offsetX}px)`,
          touchAction: 'pan-y',
        }}
        className={`relative z-10 group flex items-start gap-2 rounded-xl bg-[#F4F4F4] dark:bg-[#161616] px-3 py-1.5 sm:py-2 select-none ${
          isDragging ? '' : 'transition-transform duration-150 ease-out'
        }`}
      >
        <button
          type="button"
          onClick={() => onToggle(task)}
          aria-label={task.completed ? `Mark "${task.text}" incomplete` : `Mark "${task.text}" complete`}
          aria-pressed={task.completed}
          className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center shrink-0 active:scale-[0.99] transition-transform duration-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
        >
          <span
            className={`w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center transition-colors ${
              task.completed
                ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                : 'border-[#000000] dark:border-[#999999] bg-[#FFFFFF] dark:bg-[#0A0A0A] group-hover:border-[#000000] dark:group-hover:border-[#FFFFFF]'
            }`}
          >
            {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </span>
        </button>

        {isConfirmingDelete ? (
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
              Delete <span className="text-[#666666] dark:text-[#999999]">“{task.text}”</span>?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmingDelete(false);
                  onRequestDeleteConfirm(task.id);
                }}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 min-w-0 py-2.5">
              {isEditing ? (
                <input
                  ref={inputRef}
                  type="text"
                  value={draftText}
                  maxLength={MAX_TEXT_LENGTH}
                  onChange={(e) => setDraftText(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitEdit();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEdit();
                    }
                  }}
                  aria-label="Edit task description"
                  className="w-full border-b border-[#000000] dark:border-[#FFFFFF] bg-transparent pb-0.5 text-[15px] leading-snug text-[#000000] dark:text-[#F5F5F5] focus:outline-none select-text"
                />
              ) : (
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {priorityOption && (
                      <button
                        type="button"
                        onClick={() => onEditDetails(task)}
                        title={`${priorityOption.label} priority — tap to change`}
                        aria-label={`${priorityOption.label} priority`}
                        className="inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Flag
                          className={`w-3.5 h-3.5 fill-current ${priorityOption.textClass} ${
                            task.completed ? 'opacity-50' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      title="Tap to edit title"
                      className={`text-left text-[15px] leading-snug break-words cursor-text active:scale-[0.99] transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] ${
                        task.completed
                          ? 'line-through text-[#666666] dark:text-[#999999]'
                          : 'text-[#000000] dark:text-[#F5F5F5]'
                      }`}
                    >
                      {task.text}
                    </button>

                    {task.tag && (
                      <span
                        className={`text-xs whitespace-nowrap ${
                          task.completed
                            ? 'text-[#666666] dark:text-[#999999] opacity-60'
                            : 'text-[#666666] dark:text-[#999999]'
                        }`}
                      >
                        [{task.tag}]
                      </span>
                    )}

                    {timeDisplay && (
                      <span
                        className={`text-xs tabular-nums whitespace-nowrap ${
                          task.completed
                            ? 'text-[#666666] dark:text-[#999999] opacity-60'
                            : 'text-[#666666] dark:text-[#999999]'
                        }`}
                      >
                        {timeDisplay}
                      </span>
                    )}
                  </div>

                  {task.description && (
                    <p
                      className={`mt-1 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                        task.completed
                          ? 'text-[#666666]/60 dark:text-[#999999]/60 line-through'
                          : 'text-[#666666] dark:text-[#999999]'
                      }`}
                    >
                      {task.description}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Accessible non-swipe fallback controls */}
            <div className="flex items-center shrink-0 -mr-1.5">
              <button
                type="button"
                onClick={() => onEditDetails(task)}
                aria-label={`Edit details for "${task.text}"`}
                title="Edit details & priority"
                className="min-h-[44px] min-w-[36px] rounded-lg flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={triggerDeleteConfirmation}
                aria-label={`Delete "${task.text}"`}
                className="min-h-[44px] min-w-[36px] rounded-lg flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </li>
  );
};
