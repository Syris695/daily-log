import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MAX_TAG_LENGTH } from '../types';

interface TagInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
}

export const TagInput: React.FC<TagInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder = 'Tag (optional)',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = value.trim().toLowerCase();
  const filteredSuggestions = suggestions.filter((tag) =>
    normalizedQuery ? tag.toLowerCase().includes(normalizedQuery) : true
  );

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full sm:w-40 shrink-0">
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          maxLength={MAX_TAG_LENGTH}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            } else if (e.key === 'Enter') {
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-label="Task tag"
          autoComplete="off"
          className="w-full min-h-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 pr-8 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
        />
        {suggestions.length > 0 && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Show saved tags"
            onClick={() => setIsOpen((prev) => !prev)}
            className="absolute right-0 top-0 bottom-0 w-9 flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && filteredSuggestions.length > 0 && (
        <div
          role="listbox"
          aria-label="Previously used tags"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-1"
        >
          {filteredSuggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              role="option"
              aria-selected={value.trim().toLowerCase() === tag.toLowerCase()}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(tag);
                setIsOpen(false);
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg text-left text-sm text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] focus:bg-[#F4F4F4] dark:focus:bg-[#161616] focus:outline-none active:scale-[0.99] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="truncate">{tag}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
