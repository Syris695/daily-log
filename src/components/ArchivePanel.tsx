import React, { useEffect, useMemo } from 'react';
import { FileText, RotateCcw, X } from 'lucide-react';
import { type Note, type Task } from '../types';
import { formatDisplayDate } from '../utils/dateAndTime';

interface ArchivePanelProps {
  tasks: Task[];
  notes: Note[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onUnarchiveTask: (task: Task) => void;
  onUnarchiveNote: (note: Note) => void;
  onClose: () => void;
}

export const ArchivePanel: React.FC<ArchivePanelProps> = ({
  tasks,
  notes,
  selectedDate,
  onSelectDate,
  onUnarchiveTask,
  onUnarchiveNote,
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

  const archivedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.archived)
        .sort((a, b) => b.clientUpdatedAt - a.clientUpdatedAt),
    [tasks]
  );

  const archivedNotes = useMemo(
    () =>
      notes
        .filter((n) => Boolean(n.archived))
        .sort((a, b) => b.clientUpdatedAt - a.clientUpdatedAt),
    [notes]
  );

  const daySummaries = useMemo(() => {
    const map = new Map<string, { total: number; done: number; noteCount: number }>();
    for (const task of tasks) {
      if (task.archived) continue;
      const current = map.get(task.date) ?? { total: 0, done: 0, noteCount: 0 };
      current.total += 1;
      if (task.completed) current.done += 1;
      map.set(task.date, current);
    }
    for (const note of notes) {
      if (note.archived) continue;
      const current = map.get(note.date) ?? { total: 0, done: 0, noteCount: 0 };
      current.noteCount += 1;
      map.set(note.date, current);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, stats]) => ({ date, ...stats }));
  }, [tasks, notes]);

  return (
    <section
      aria-label="Archive"
      className="mb-6 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
          Archive
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close archive"
          className="min-h-[36px] min-w-[36px] -mr-1 rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {archivedTasks.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            Archived tasks
          </p>
          <ul className="max-h-48 overflow-y-auto space-y-1.5">
            {archivedTasks.map((task) => (
              <li
                key={task.id}
                className="rounded-xl bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
                    {task.text}
                  </p>
                  <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                    {formatDisplayDate(task.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUnarchiveTask(task)}
                  aria-label={`Restore "${task.text}"`}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#000000]/20 dark:border-[#333333] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] flex items-center gap-1.5 shrink-0 transition-all duration-100 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Restore</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {archivedNotes.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            Archived notes
          </p>
          <ul className="max-h-48 overflow-y-auto space-y-1.5">
            {archivedNotes.map((note) => (
              <li
                key={note.id}
                className="rounded-xl bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 py-2 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText
                    className="w-3.5 h-3.5 shrink-0 text-[#666666] dark:text-[#999999]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
                      {note.title}
                    </p>
                    <p className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                      {formatDisplayDate(note.date)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUnarchiveNote(note)}
                  aria-label={`Restore "${note.title}"`}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#000000]/20 dark:border-[#333333] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] flex items-center gap-1.5 shrink-0 transition-all duration-100 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Restore</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-medium text-[#666666] dark:text-[#999999]">
          Logged days
        </p>
        {daySummaries.length === 0 ? (
          <p className="text-xs text-[#666666] dark:text-[#999999]">
            No logged days yet.
          </p>
        ) : (
          <ul className="max-h-56 overflow-y-auto space-y-1.5">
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
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-4 text-left text-sm transition-all duration-100 active:scale-[0.99] cursor-pointer ${
                      isCurrent
                        ? 'bg-[#FFFFFF] dark:bg-[#0A0A0A] font-semibold text-[#000000] dark:text-[#F5F5F5]'
                        : 'bg-[#FFFFFF]/70 dark:bg-[#0A0A0A]/70 text-[#000000] dark:text-[#F5F5F5] hover:bg-[#FFFFFF] dark:hover:bg-[#0A0A0A]'
                    }`}
                  >
                    <span className="tabular-nums">{formatDisplayDate(entry.date)}</span>
                    <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums shrink-0">
                      {entry.total > 0
                        ? `${entry.done} of ${entry.total} done`
                        : `${entry.noteCount} ${entry.noteCount === 1 ? 'note' : 'notes'}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
