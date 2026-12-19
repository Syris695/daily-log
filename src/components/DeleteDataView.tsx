import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { type DeleteDataSelection } from '../services/taskStorage';

interface DeleteDataCounts {
  tasks: number;
  notes: number;
  slipUps: number;
  blockers: number;
}

interface DeleteDataViewProps {
  counts: DeleteDataCounts;
  onConfirmDelete: (selection: DeleteDataSelection) => void;
  onBack: () => void;
}

const DATA_OPTIONS: Array<{
  key: keyof DeleteDataSelection;
  label: string;
}> = [
  { key: 'tasks', label: 'Tasks' },
  { key: 'notes', label: 'Notes' },
  { key: 'slipUps', label: 'Slip-ups' },
  { key: 'blockers', label: 'Blockers' },
];

export const DeleteDataView: React.FC<DeleteDataViewProps> = ({
  counts,
  onConfirmDelete,
  onBack,
}) => {
  const [selection, setSelection] = useState<DeleteDataSelection>({
    tasks: false,
    notes: false,
    slipUps: false,
    blockers: false,
  });
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectedCount = DATA_OPTIONS.filter((opt) => selection[opt.key]).length;
  const allSelected = selectedCount === DATA_OPTIONS.length;
  const someSelected = selectedCount > 0;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [someSelected, allSelected]);

  useEffect(() => {
    if (!isConfirmingReset) return;
    setSecondsLeft(5);

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsConfirmingReset(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isConfirmingReset]);

  useEffect(() => {
    if (isConfirmingReset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isConfirmingReset, onBack]);

  const handleToggleAll = () => {
    const next = !allSelected;
    setSelection({
      tasks: next,
      notes: next,
      slipUps: next,
      blockers: next,
    });
    if (!next) {
      setIsConfirmingReset(false);
    }
  };

  const handleToggleItem = (key: keyof DeleteDataSelection) => {
    setSelection((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const stillAny = DATA_OPTIONS.some((opt) => next[opt.key]);
      if (!stillAny) {
        setIsConfirmingReset(false);
      }
      return next;
    });
  };

  return (
    <section aria-label="Delete data" className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Settings"
          className="min-h-[44px] min-w-[44px] -ml-1.5 rounded-xl flex items-center justify-center text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.98] transition-all duration-100 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5]">
          Delete data
        </h1>
      </div>

      <p className="text-xs leading-relaxed text-[#666666] dark:text-[#999999] px-1">
        Choose what to remove from this device. Your profile, saved tags, and settings are never deleted.
      </p>

      <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden divide-y divide-[#000000]/10 dark:divide-[#333333]">
        <label className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#EAEAEA]/60 dark:hover:bg-[#1F1F1F] transition-colors">
          <span className="flex items-center gap-3 text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={allSelected}
              onChange={handleToggleAll}
              className="w-5 h-5 rounded accent-[#000000] dark:accent-[#F5F5F5] cursor-pointer"
            />
            <span>Select All</span>
          </span>
          <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
            {selectedCount} of {DATA_OPTIONS.length}
          </span>
        </label>

        {DATA_OPTIONS.map(({ key, label }) => (
          <label
            key={key}
            className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#EAEAEA]/60 dark:hover:bg-[#1F1F1F] transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
              <input
                type="checkbox"
                checked={selection[key]}
                onChange={() => handleToggleItem(key)}
                className="w-5 h-5 rounded accent-[#000000] dark:accent-[#F5F5F5] cursor-pointer"
              />
              <span>{label}</span>
            </span>
            <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
              {counts[key]} {counts[key] === 1 ? 'item' : 'items'}
            </span>
          </label>
        ))}
      </div>

      {isConfirmingReset ? (
        <div className="rounded-2xl border border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-3">
          <p className="text-xs leading-relaxed text-[#000000] dark:text-[#F5F5F5]">
            This will permanently erase all tasks, notes, slip-ups, blockers, habits, streak history, and completed items on this device. This action is irreversible.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsConfirmingReset(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={secondsLeft > 0}
              onClick={() => {
                setIsConfirmingReset(false);
                onConfirmDelete(selection);
                onBack();
              }}
              className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium tabular-nums transition-all duration-100 ${
                secondsLeft > 0
                  ? 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#666666] dark:text-[#999999] cursor-not-allowed'
                  : 'border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] cursor-pointer'
              }`}
            >
              {secondsLeft > 0
                ? `Confirm delete (${secondsLeft}s)`
                : 'Confirm Delete All Data'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!someSelected}
          onClick={() => setIsConfirmingReset(true)}
          className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-center gap-2 text-sm font-semibold transition-all duration-100 ${
            someSelected
              ? 'border-red-600 bg-red-600 text-[#FFFFFF] dark:border-red-500 dark:bg-red-500 dark:text-[#FFFFFF] hover:opacity-90 active:scale-[0.99] cursor-pointer'
              : 'border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-[#666666]/60 dark:text-[#999999]/60 cursor-not-allowed'
          }`}
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Delete All</span>
        </button>
      )}
    </section>
  );
};
