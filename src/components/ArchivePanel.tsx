import React, { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { type Task } from '../types';
import { formatDisplayDate } from '../utils/dateAndTime';

interface ArchivePanelProps {
  tasks: Task[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onClose: () => void;
}

export const ArchivePanel: React.FC<ArchivePanelProps> = ({
  tasks,
  selectedDate,
  onSelectDate,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const daySummaries = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const task of tasks) {
      const current = map.get(task.date) ?? { total: 0, done: 0 };
      current.total += 1;
      if (task.completed) current.done += 1;
      map.set(task.date, current);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, stats]) => ({ date, ...stats }));
  }, [tasks]);

  return (
    <section
      aria-label="Archive"
      className="mb-6 border border-[#000000] dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#000000] dark:border-[#333333]">
        <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
          Archive
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close archive"
          className="min-h-[36px] min-w-[36px] -mr-1 flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {daySummaries.length === 0 ? (
        <p className="pt-3 text-xs text-[#666666] dark:text-[#999999]">
          No archived days yet.
        </p>
      ) : (
        <ul className="mt-2 max-h-64 overflow-y-auto divide-y divide-[#000000]/15 dark:divide-[#333333]">
          {daySummaries.map((entry) => {
            const isCurrent = entry.date === selectedDate;
            return (
              <li key={entry.date}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(entry.date);
                    onClose();
                  }}
                  className={`w-full min-h-[44px] px-2 py-2 flex items-center justify-between gap-4 text-left text-sm transition-all duration-100 active:scale-[0.99] cursor-pointer ${
                    isCurrent
                      ? 'font-semibold text-[#000000] dark:text-[#F5F5F5]'
                      : 'text-[#000000] dark:text-[#F5F5F5] hover:bg-[#FFFFFF] dark:hover:bg-[#0A0A0A]'
                  }`}
                >
                  <span className="tabular-nums">{formatDisplayDate(entry.date)}</span>
                  <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums shrink-0">
                    {entry.done} of {entry.total} done
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
