import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { MAX_TEXT_LENGTH, type Blocker, type SlipUp } from '../types';

interface DailyLogSectionProps {
  title: string;
  placeholder: string;
  emptyText: string;
  items: Array<SlipUp | Blocker>;
  onAdd: (text: string) => void;
  onUpdate: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export const DailyLogSection: React.FC<DailyLogSectionProps> = ({
  title,
  placeholder,
  emptyText,
  items,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim().slice(0, MAX_TEXT_LENGTH);
    if (!trimmed) return;
    onAdd(trimmed);
    setDraft('');
  };

  const commitInlineEdit = (item: SlipUp | Blocker) => {
    const trimmed = editingDraft.trim().slice(0, MAX_TEXT_LENGTH);
    setEditingId(null);
    if (trimmed && trimmed !== item.text) {
      onUpdate(item.id, trimmed);
    }
  };

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
          {title}
        </h2>
        <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
          {items.length}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          maxLength={MAX_TEXT_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          aria-label={title}
          className="flex-1 min-h-[42px] rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
        />
        <button
          type="submit"
          className="min-h-[42px] px-3.5 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Add
        </button>
      </form>

      {items.length === 0 ? (
        <p className="text-xs text-[#666666] dark:text-[#999999] px-1">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 py-1.5 flex items-center justify-between gap-2"
            >
              {editingId === item.id ? (
                <input
                  ref={editInputRef}
                  type="text"
                  value={editingDraft}
                  maxLength={MAX_TEXT_LENGTH}
                  onChange={(e) => setEditingDraft(e.target.value)}
                  onBlur={() => commitInlineEdit(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitInlineEdit(item);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setEditingId(null);
                    }
                  }}
                  aria-label={`Edit ${title} item`}
                  className="flex-1 border-b border-[#000000] dark:border-[#FFFFFF] bg-transparent py-1 text-sm text-[#000000] dark:text-[#F5F5F5] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(item.id);
                    setEditingDraft(item.text);
                  }}
                  title="Tap to edit"
                  className="flex-1 min-h-[36px] text-left text-sm text-[#000000] dark:text-[#F5F5F5] break-words cursor-text"
                >
                  {item.text}
                </button>
              )}

              <button
                type="button"
                onClick={() => onDelete(item.id)}
                aria-label={`Delete "${item.text}"`}
                className="min-h-[38px] min-w-[38px] -mr-1 rounded-lg flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
