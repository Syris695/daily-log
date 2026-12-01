import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Pencil, Trash2, X } from 'lucide-react';
import { MAX_NOTE_BODY_LENGTH, MAX_NOTE_TITLE_LENGTH, type Note } from '../types';
import { formatDisplayDate, formatRelativeOrShortDate } from '../utils/dateAndTime';

interface NoteSheetProps {
  isOpen: boolean;
  note: Note | null;
  selectedDate: string;
  onClose: () => void;
  onSave: (payload: { title: string; body: string }, existingNoteId: string | null) => void;
  onDelete: (noteId: string) => void;
}

export const NoteSheet: React.FC<NoteSheetProps> = ({
  isOpen,
  note,
  selectedDate,
  onClose,
  onSave,
  onDelete,
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmingDelete(false);

    if (note) {
      setTitle(note.title);
      setBody(note.body);
      setMode('view');
    } else {
      setTitle('');
      setBody('');
      setMode('edit');
    }
  }, [isOpen, note]);

  useEffect(() => {
    if (isOpen && mode === 'edit') {
      const t = window.setTimeout(() => titleInputRef.current?.focus(), 30);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmingDelete) {
          setConfirmingDelete(false);
        } else if (mode === 'edit' && note) {
          setTitle(note.title);
          setBody(note.body);
          setMode('view');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmingDelete, mode, note, onClose]);

  if (!isOpen) return null;

  const displayDate = note ? note.date : selectedDate;
  const dateLabel = `${formatRelativeOrShortDate(displayDate)} · ${formatDisplayDate(displayDate)}`;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      titleInputRef.current?.focus();
      return;
    }
    onSave({ title: trimmedTitle, body: body.trim() }, note?.id ?? null);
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
      aria-label={note ? note.title : 'New note'}
    >
      <div className="animate-sheet-up w-full max-w-2xl min-h-[55vh] max-h-[88vh] overflow-y-auto rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-4 pb-8">
        {/* Top bar: calendar icon + date on left, actions on right */}
        <div className="flex items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-2 text-xs text-[#666666] dark:text-[#999999] min-w-0">
            <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate tabular-nums">{dateLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'view' && note && !confirmingDelete && (
              <>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  aria-label="Edit note"
                  className="min-h-[38px] px-3 rounded-xl border border-[#000000]/20 dark:border-[#333333] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] flex items-center gap-1.5 transition-all duration-100 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  aria-label="Delete note"
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-[#000000]/20 dark:border-[#333333] flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            {mode === 'edit' && (
              <button
                type="button"
                onClick={() => handleSubmit()}
                className="min-h-[38px] px-4 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
              >
                Save
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close note"
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {confirmingDelete && note ? (
          <div className="my-4 rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4 flex items-center justify-between gap-3">
            <span className="text-sm text-[#000000] dark:text-[#F5F5F5]">
              Delete this note?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(note.id)}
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
        ) : null}

        {mode === 'view' && note ? (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#000000] dark:text-[#F5F5F5] break-words">
              {note.title}
            </h2>
            {note.body ? (
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#000000]/90 dark:text-[#F5F5F5]/90 whitespace-pre-wrap break-words">
                {note.body}
              </p>
            ) : (
              <p className="text-sm text-[#666666] dark:text-[#999999]">
                No description added.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              maxLength={MAX_NOTE_TITLE_LENGTH}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title"
              aria-label="Note title"
              className="w-full min-h-[46px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-2.5 text-lg font-bold text-[#000000] dark:text-[#F5F5F5] placeholder:font-normal placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
            />
            <textarea
              value={body}
              maxLength={MAX_NOTE_BODY_LENGTH}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              placeholder="Write your note..."
              aria-label="Note body"
              className="w-full rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-3 text-sm leading-relaxed text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none resize-y"
            />
          </form>
        )}
      </div>
    </div>
  );
};
