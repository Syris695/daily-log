import React, { useEffect, useRef, useState } from 'react';
import { MAX_TEXT_LENGTH } from '../types';

interface MotivationBannerProps {
  text: string;
  onSave: (nextText: string) => void;
}

export const MotivationBanner: React.FC<MotivationBannerProps> = ({ text, onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(text);
    setIsEditing(false);
  }, [text]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commit = () => {
    const trimmed = draft.trim().slice(0, MAX_TEXT_LENGTH);
    setIsEditing(false);
    if (trimmed !== text) {
      onSave(trimmed);
    }
  };

  return (
    <section
      aria-label="Daily motivation"
      className="mb-6 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-4 py-3"
    >
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          maxLength={MAX_TEXT_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setDraft(text);
              setIsEditing(false);
            }
          }}
          placeholder="Add a motivation line for today"
          aria-label="Daily motivation line"
          className="w-full bg-transparent text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="w-full min-h-[28px] text-left text-sm cursor-text focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
        >
          {text ? (
            <span className="text-[#000000] dark:text-[#F5F5F5] break-words">
              {text}
            </span>
          ) : (
            <span className="text-[#666666] dark:text-[#999999]">
              Add a motivation line for today
            </span>
          )}
        </button>
      )}
    </section>
  );
};
