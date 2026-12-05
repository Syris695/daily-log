import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FileText,
  FolderInput,
  MoreVertical,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { type Note, type Task } from '../types';
import { formatRelativeOrShortDate } from '../utils/dateAndTime';

interface CompletedViewProps {
  tasks: Task[];
  notes: Note[];
  onMarkTaskUndone: (task: Task) => void;
  onArchiveBatch: (taskIds: string[], noteIds: string[]) => void;
  onDeleteBatch: (taskIds: string[], noteIds: string[]) => void;
  onClose: () => void;
}

type CompletedItem =
  | {
      key: string;
      kind: 'task';
      id: string;
      title: string;
      date: string;
      updatedAt: number;
      task: Task;
    }
  | {
      key: string;
      kind: 'note';
      id: string;
      title: string;
      date: string;
      updatedAt: number;
      note: Note;
    };

const REVEAL_UNDONE_WIDTH = 98;

interface CompletedRowProps {
  item: CompletedItem;
  isSelectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: (key: string) => void;
  onMarkTaskUndone: (task: Task) => void;
}

const CompletedRow: React.FC<CompletedRowProps> = ({
  item,
  isSelectionMode,
  isSelected,
  onToggleSelect,
  onMarkTaskUndone,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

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
    startedOnButton: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    swiping: false,
    cancelled: false,
    startedOnButton: false,
  });

  const canSwipeUndone = item.kind === 'task';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeUndone) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement;
    const startedOnButton = Boolean(target.closest('[data-swipe-undone-btn="true"]'));
    if (startedOnButton) return;

    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: offsetX,
      swiping: false,
      cancelled: false,
      startedOnButton: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeUndone) return;
    const st = pointerStateRef.current;
    if (!st.active || st.cancelled || e.pointerId !== st.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.swiping) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        st.cancelled = true;
        return;
      }
      // Left-to-right swipe (dx > 0) or closing an already-revealed row (baseOffset > 0)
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
    if (!canSwipeUndone) return;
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

    if (offsetX >= commitThreshold && item.kind === 'task') {
      setOffsetX(0);
      onMarkTaskUndone(item.task);
    } else if (offsetX >= revealThreshold) {
      setOffsetX(REVEAL_UNDONE_WIDTH);
    } else {
      setOffsetX(0);
    }
  };

  const handleRowClick = () => {
    if (justSwipedRef.current) return;
    if (offsetX > 0) {
      setOffsetX(0);
      return;
    }
    onToggleSelect(item.key);
  };

  return (
    <li
      ref={rowRef}
      className="relative overflow-hidden bg-[#F4F4F4] dark:bg-[#161616]"
    >
      {/* Left revealed layer (Completed Tasks only -> Undone) */}
      {canSwipeUndone && offsetX > 0 && (
        <div className="absolute inset-y-0 left-0 flex items-center pl-2 z-0">
          <button
            type="button"
            data-swipe-undone-btn="true"
            onClick={() => {
              setOffsetX(0);
              onMarkTaskUndone(item.task);
            }}
            aria-label={`Mark "${item.title}" undone`}
            className="min-h-[38px] px-3 rounded-lg bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undone</span>
          </button>
        </div>
      )}

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        style={
          canSwipeUndone
            ? {
                transform: `translateX(${offsetX}px)`,
                touchAction: 'pan-y',
              }
            : undefined
        }
        className={`relative z-10 bg-[#F4F4F4] dark:bg-[#161616] select-none ${
          isDragging ? '' : 'transition-transform duration-150 ease-out'
        }`}
      >
        <button
          type="button"
          onClick={handleRowClick}
          aria-pressed={isSelectionMode ? isSelected : undefined}
          className="w-full min-h-[46px] px-4 py-2 flex items-center justify-between gap-3 text-left hover:bg-[#000000]/[0.03] dark:hover:bg-[#FFFFFF]/[0.03] active:scale-[0.995] transition-all duration-100 cursor-pointer"
        >
          <span className="flex items-center gap-3 min-w-0">
            {isSelectionMode ? (
              <span
                className={`w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                    : 'border-[#000000] dark:border-[#999999] bg-[#FFFFFF] dark:bg-[#0A0A0A]'
                }`}
                aria-hidden="true"
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
              </span>
            ) : item.kind === 'task' ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                aria-hidden="true"
              />
            ) : (
              <FileText
                className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                aria-hidden="true"
              />
            )}

            <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
              {item.title}
            </span>
          </span>

          <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums whitespace-nowrap shrink-0">
            {formatRelativeOrShortDate(item.date)}
          </span>
        </button>
      </div>
    </li>
  );
};

export const CompletedView: React.FC<CompletedViewProps> = ({
  tasks,
  notes,
  onMarkTaskUndone,
  onArchiveBatch,
  onDeleteBatch,
  onClose,
}) => {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [isConfirmingBatchDelete, setIsConfirmingBatchDelete] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const moreMenuRef = useRef<HTMLDivElement>(null);

  const items = useMemo<CompletedItem[]>(() => {
    const taskItems: CompletedItem[] = tasks
      .filter((t) => t.completed && !t.archived)
      .map((t) => ({
        key: `task:${t.id}`,
        kind: 'task',
        id: t.id,
        title: t.text,
        date: t.date,
        updatedAt: t.clientUpdatedAt,
        task: t,
      }));

    const noteItems: CompletedItem[] = notes
      .filter((n) => !n.archived)
      .map((n) => ({
        key: `note:${n.id}`,
        kind: 'note',
        id: n.id,
        title: n.title,
        date: n.date,
        updatedAt: n.clientUpdatedAt,
        note: n,
      }));

    return [...taskItems, ...noteItems].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.updatedAt - a.updatedAt;
    });
  }, [tasks, notes]);

  // Keep selectedKeys synchronized with currently visible items
  useEffect(() => {
    const validKeys = new Set(items.map((item) => item.key));
    setSelectedKeys((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      for (const key of prev) {
        if (validKeys.has(key)) next.add(key);
      }
      if (next.size === prev.size) return prev;
      return next;
    });
  }, [items]);

  useEffect(() => {
    if (selectedKeys.size === 0) {
      setIsConfirmingBatchDelete(false);
      setIsMoreOpen(false);
    }
  }, [selectedKeys.size]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [isMoreOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isConfirmingBatchDelete) {
          setIsConfirmingBatchDelete(false);
        } else if (isMoreOpen) {
          setIsMoreOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isConfirmingBatchDelete, isMoreOpen, onClose]);

  const isSelectionMode = selectedKeys.size > 0;
  const allSelected = items.length > 0 && selectedKeys.size === items.length;

  const handleToggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleSelectAllToggle = () => {
    if (allSelected) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(items.map((item) => item.key)));
    }
    setIsMoreOpen(false);
  };

  const getSelectedIds = (): { taskIds: string[]; noteIds: string[] } => {
    const taskIds: string[] = [];
    const noteIds: string[] = [];
    for (const item of items) {
      if (!selectedKeys.has(item.key)) continue;
      if (item.kind === 'task') {
        taskIds.push(item.id);
      } else {
        noteIds.push(item.id);
      }
    }
    return { taskIds, noteIds };
  };

  const handleArchiveSelected = () => {
    const { taskIds, noteIds } = getSelectedIds();
    if (taskIds.length === 0 && noteIds.length === 0) return;
    setSelectedKeys(new Set());
    setIsMoreOpen(false);
    onArchiveBatch(taskIds, noteIds);
  };

  const handleConfirmBatchDelete = () => {
    const { taskIds, noteIds } = getSelectedIds();
    if (taskIds.length === 0 && noteIds.length === 0) return;
    setIsConfirmingBatchDelete(false);
    setSelectedKeys(new Set());
    setIsMoreOpen(false);
    onDeleteBatch(taskIds, noteIds);
  };

  return (
    <section aria-label="Completed" className="space-y-4">
      {/* Screen header */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5] tabular-nums">
          Completed {items.length}
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleSelectAllToggle}
              className="min-h-[38px] px-3 rounded-xl text-xs font-medium border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap cursor-pointer"
            >
              {allSelected ? 'Deselect All' : 'Select All'}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close completed"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bulk action bar when 1+ items are selected */}
      {isSelectionMode && (
        <div className="rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-4 py-2.5">
          {isConfirmingBatchDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-[#000000] dark:text-[#F5F5F5]">
                Delete {selectedKeys.size} {selectedKeys.size === 1 ? 'item' : 'items'}?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleConfirmBatchDelete}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingBatchDelete(false)}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#000000] dark:text-[#F5F5F5] tabular-nums">
                {selectedKeys.size} selected
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleArchiveSelected}
                  aria-label="Archive selected"
                  title="Move to Archive"
                  className="min-h-[36px] px-3 rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] flex items-center gap-1.5 text-xs font-medium transition-all duration-100 cursor-pointer"
                >
                  <FolderInput className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Archive</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMoreOpen(false);
                    setIsConfirmingBatchDelete(true);
                  }}
                  aria-label="Delete selected"
                  title="Delete selected"
                  className="min-h-[36px] px-3 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] flex items-center gap-1.5 text-xs font-medium transition-all duration-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>

                <div ref={moreMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setIsMoreOpen((prev) => !prev)}
                    aria-label="More options"
                    aria-expanded={isMoreOpen}
                    aria-haspopup="menu"
                    className="min-h-[36px] min-w-[36px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] flex items-center justify-center transition-all duration-100 cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {isMoreOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-40 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#FFFFFF] dark:bg-[#0A0A0A] py-1 z-30"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSelectAllToggle}
                        className="w-full min-h-[38px] px-3.5 text-left text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] transition-colors cursor-pointer"
                      >
                        {allSelected ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Completed Tasks + Notes plain-row list */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] py-12 text-center">
          <p className="text-sm text-[#666666] dark:text-[#999999]">
            No completed tasks or notes yet.
          </p>
        </div>
      ) : (
        <ul className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden py-1.5">
          {items.map((item) => (
            <CompletedRow
              key={item.key}
              item={item}
              isSelectionMode={isSelectionMode}
              isSelected={selectedKeys.has(item.key)}
              onToggleSelect={handleToggleSelect}
              onMarkTaskUndone={onMarkTaskUndone}
            />
          ))}
        </ul>
      )}
    </section>
  );
};
