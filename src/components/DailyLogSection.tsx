import React, { useEffect, useRef, useState } from 'react';
import { MinusCircle, OctagonAlert } from 'lucide-react';
import { MAX_TEXT_LENGTH, type Blocker, type SlipUp } from '../types';
import { SwipeDeleteRow } from './SwipeDeleteRow';

interface DailyLogSectionProps {
  title: string;
  iconType: 'slipUp' | 'blocker';
  items: Array<SlipUp | Blocker>;
  onUpdate: (id: string, text: string) => void;
  onRequestDelete: (id: string) => void;
}

export const DailyLogSection: React.FC<DailyLogSectionProps> = ({
  title,
  iconType,
  items,
  onUpdate,
  onRequestDelete,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  if (items.length === 0) {
    return null;
  }

  const commitInlineEdit = (item: SlipUp | Blocker) => {
    const trimmed = editingDraft.trim().slice(0, MAX_TEXT_LENGTH);
    setEditingId(null);
    if (trimmed && trimmed !== item.text) {
      onUpdate(item.id, trimmed);
    }
  };

  const IconComponent = iconType === 'slipUp' ? MinusCircle : OctagonAlert;

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
        <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
          {title}
        </h2>
        <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
          {items.length}
        </span>
      </div>

      <ul className="pb-1.5">
        {items.map((item) => (
          <SwipeDeleteRow
            key={item.id}
            itemLabel={item.text}
            disabled={editingId === item.id}
            onConfirmDelete={() => onRequestDelete(item.id)}
            className="bg-[#F4F4F4] dark:bg-[#161616]"
          >
            <div className="px-4 py-2 flex items-center gap-2.5">
              <IconComponent
                className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                aria-hidden="true"
              />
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
                  className="flex-1 min-h-[32px] text-left text-sm text-[#000000] dark:text-[#F5F5F5] break-words cursor-text"
                >
                  {item.text}
                </button>
              )}
            </div>
          </SwipeDeleteRow>
        ))}
      </ul>
    </section>
  );
};
