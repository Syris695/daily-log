import React, { useEffect, useRef, useState } from 'react';
import { Flag, MoreHorizontal, Tag } from 'lucide-react';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_TEXT_LENGTH,
  PRIORITY_OPTIONS,
  type PriorityLevel,
  type Task,
} from '../types';
import { calculateDuration, getPriorityOption } from '../utils/dateAndTime';
import { SECONDARY_ADD_MENU_ITEMS, type AddMenuOption } from './AddFabMenu';
import { TagInput } from './TagInput';

export interface TaskSheetPayload {
  text: string;
  description: string;
  priority: PriorityLevel | null;
  tag: string;
  startTime: string;
  endTime: string;
  duration: string;
}

interface TaskSheetProps {
  isOpen: boolean;
  editingTask: Task | null;
  allTags: string[];
  onClose: () => void;
  onSubmit: (payload: TaskSheetPayload, editingTaskId: string | null) => void;
  onSelectOtherType?: (option: AddMenuOption) => void;
}

export const TaskSheet: React.FC<TaskSheetProps> = ({
  isOpen,
  editingTask,
  allTags,
  onClose,
  onSubmit,
  onSelectOtherType,
}) => {
  const [text, setText] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel | null>(null);
  const [tag, setTag] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [duration, setDuration] = useState('');

  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showTimeFields, setShowTimeFields] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTask) {
      setText(editingTask.text);
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority ?? null);
      setTag(editingTask.tag || '');
      setStartTime(editingTask.startTime || '');
      setEndTime(editingTask.endTime || '');
      setDuration(editingTask.duration || '');
      setShowTimeFields(Boolean(editingTask.startTime || editingTask.endTime || editingTask.duration));
      setShowTagPicker(Boolean(editingTask.tag));
      setShowPriorityPicker(false);
      setShowMoreMenu(false);
    } else {
      setText('');
      setDescription('');
      setPriority(null);
      setTag('');
      setStartTime('');
      setEndTime('');
      setDuration('');
      setShowTimeFields(false);
      setShowTagPicker(false);
      setShowPriorityPicker(false);
      setShowMoreMenu(false);
    }

    const focusTimer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 30);

    return () => window.clearTimeout(focusTimer);
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showMoreMenu) {
          setShowMoreMenu(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showMoreMenu, onClose]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [showMoreMenu]);

  if (!isOpen) {
    return null;
  }

  const handleStartTimeChange = (value: string) => {
    setStartTime(value);
    if (value && endTime) {
      setDuration(calculateDuration(value, endTime));
    }
  };

  const handleEndTimeChange = (value: string) => {
    setEndTime(value);
    if (startTime && value) {
      setDuration(calculateDuration(startTime, value));
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedText = text.trim();
    if (!trimmedText) {
      titleInputRef.current?.focus();
      return;
    }

    const computedDuration =
      duration.trim() || (startTime && endTime ? calculateDuration(startTime, endTime) : '');

    onSubmit(
      {
        text: trimmedText,
        description: description.trim(),
        priority,
        tag: tag.trim(),
        startTime: showTimeFields ? startTime : '',
        endTime: showTimeFields ? endTime : '',
        duration: showTimeFields ? computedDuration : '',
      },
      editingTask?.id ?? null
    );
  };

  const selectedPriority = getPriorityOption(priority);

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
      aria-label={editingTask ? 'Edit task' : 'Add task'}
    >
      <div className="animate-sheet-up w-full max-w-2xl min-h-[52vh] max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-3.5 pb-8">
        <div className="flex items-center justify-between gap-4 pb-3">
          <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            {editingTask ? 'Edit task' : 'New task'}
          </span>

          <button
            type="button"
            onClick={() => handleSubmit()}
            className="min-h-[40px] px-4 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {editingTask ? 'Save' : 'Add'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <input
            ref={titleInputRef}
            type="text"
            value={text}
            maxLength={MAX_TEXT_LENGTH}
            onChange={(e) => setText(e.target.value)}
            placeholder="What would you like to do?"
            aria-label="Task title"
            className="w-full min-h-[46px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-2.5 text-base font-medium text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
          />

          <textarea
            value={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={3}
            placeholder="Description"
            aria-label="Task description"
            className="w-full rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3.5 py-2.5 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none resize-y transition-colors"
          />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPriorityPicker((prev) => !prev);
                  setShowTagPicker(false);
                  setShowMoreMenu(false);
                }}
                aria-expanded={showPriorityPicker}
                aria-label="Select priority"
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                  showPriorityPicker
                    ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616]'
                    : 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                }`}
              >
                <Flag
                  className={`w-4 h-4 ${
                    selectedPriority
                      ? `${selectedPriority.textClass} fill-current`
                      : 'text-[#000000] dark:text-[#F5F5F5]'
                  }`}
                  aria-hidden="true"
                />
                {selectedPriority && (
                  <span className="text-[#000000] dark:text-[#F5F5F5]">
                    {selectedPriority.label}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTagPicker((prev) => !prev);
                  setShowPriorityPicker(false);
                  setShowMoreMenu(false);
                }}
                aria-expanded={showTagPicker}
                aria-label="Add or pick tag"
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                  showTagPicker
                    ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616]'
                    : 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                }`}
              >
                <Tag className="w-4 h-4 text-[#000000] dark:text-[#F5F5F5]" aria-hidden="true" />
                {tag.trim() && (
                  <span className="text-[#000000] dark:text-[#F5F5F5]">
                    [{tag.trim()}]
                  </span>
                )}
              </button>

              {!editingTask && onSelectOtherType && (
                <div ref={moreMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu((prev) => !prev);
                      setShowPriorityPicker(false);
                      setShowTagPicker(false);
                    }}
                    aria-expanded={showMoreMenu}
                    aria-haspopup="menu"
                    aria-label="More entry types"
                    className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                      showMoreMenu
                        ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616]'
                        : 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                    }`}
                  >
                    <MoreHorizontal
                      className="w-4 h-4 text-[#000000] dark:text-[#F5F5F5]"
                      aria-hidden="true"
                    />
                  </button>

                  {showMoreMenu && (
                    <div
                      role="menu"
                      aria-label="Add item menu"
                      className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 bottom-full mb-2 z-50 w-52 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-1.5 shadow-sm space-y-0.5"
                    >
                      {SECONDARY_ADD_MENU_ITEMS.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowMoreMenu(false);
                            onSelectOtherType(id);
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
                        >
                          <Icon
                            className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                            aria-hidden={true}
                          />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {showPriorityPicker && (
              <div
                role="radiogroup"
                aria-label="Priority"
                className="rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-2 grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {PRIORITY_OPTIONS.map((option) => {
                  const isSelected = priority === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setPriority(isSelected ? null : option.value);
                        setShowPriorityPicker(false);
                      }}
                      className={`min-h-[44px] px-3 rounded-lg flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                        isSelected
                          ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5]'
                          : 'border-transparent bg-transparent text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000]/25 dark:hover:border-[#333333]'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${option.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {showTagPicker && (
              <div className="pt-1">
                <TagInput
                  value={tag}
                  onChange={setTag}
                  suggestions={allTags}
                  placeholder="Type or select tag"
                />
              </div>
            )}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowTimeFields((prev) => !prev)}
              aria-expanded={showTimeFields}
              className="py-1 text-xs text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
            >
              {showTimeFields ? '− hide time' : '+ add time'}
            </button>

            {showTimeFields && (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-[#666666] dark:text-[#999999]">Start time</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs text-[#666666] dark:text-[#999999]">End time</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs text-[#666666] dark:text-[#999999]">Duration</span>
                  <input
                    type="text"
                    value={duration}
                    maxLength={MAX_DURATION_LENGTH}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 45m or 2h"
                    className="min-h-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
