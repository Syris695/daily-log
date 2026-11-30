import React, { useEffect, useRef, useState } from 'react';
import { Flag, Tag } from 'lucide-react';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_TEXT_LENGTH,
  PRIORITY_OPTIONS,
  type PriorityLevel,
  type Task,
} from '../types';
import { calculateDuration, getPriorityOption } from '../utils/dateAndTime';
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
}

export const TaskSheet: React.FC<TaskSheetProps> = ({
  isOpen,
  editingTask,
  allTags,
  onClose,
  onSubmit,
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
  const [showTimeFields, setShowTimeFields] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);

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
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
      <div className="animate-sheet-up w-full max-w-2xl min-h-[52vh] max-h-[85vh] overflow-y-auto border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-3 pb-8">
        {/* Sheet top bar with subtle handle & Add/Save action at top-right */}
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#000000]/15 dark:border-[#333333]">
          <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            {editingTask ? 'Edit task' : 'New task'}
          </span>

          <button
            type="button"
            onClick={() => handleSubmit()}
            className="min-h-[40px] px-4 border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {editingTask ? 'Save' : 'Add'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Single-line task title */}
          <input
            ref={titleInputRef}
            type="text"
            value={text}
            maxLength={MAX_TEXT_LENGTH}
            onChange={(e) => setText(e.target.value)}
            placeholder="What would you like to do?"
            aria-label="Task title"
            className="w-full min-h-[44px] border-b border-[#000000] dark:border-[#333333] bg-transparent py-2 text-base font-medium text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
          />

          {/* Multi-line optional description */}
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
            className="w-full border border-[#000000] dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-3 py-2.5 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none resize-y transition-colors"
          />

          {/* Icon actions row: Priority Flag & Tag */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPriorityPicker((prev) => !prev);
                  setShowTagPicker(false);
                }}
                aria-expanded={showPriorityPicker}
                aria-label="Select priority"
                className={`min-h-[44px] px-3 flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                  showPriorityPicker
                    ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616]'
                    : 'border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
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
                }}
                aria-expanded={showTagPicker}
                aria-label="Add or pick tag"
                className={`min-h-[44px] px-3 flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                  showTagPicker
                    ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616]'
                    : 'border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                }`}
              >
                <Tag className="w-4 h-4 text-[#000000] dark:text-[#F5F5F5]" aria-hidden="true" />
                {tag.trim() && (
                  <span className="text-[#000000] dark:text-[#F5F5F5]">
                    [{tag.trim()}]
                  </span>
                )}
              </button>
            </div>

            {/* Priority picker (4 fixed options only) */}
            {showPriorityPicker && (
              <div
                role="radiogroup"
                aria-label="Priority"
                className="border border-[#000000] dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-2 grid grid-cols-2 sm:grid-cols-4 gap-2"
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
                      className={`min-h-[44px] px-3 flex items-center gap-2 border text-xs font-medium active:scale-[0.99] transition-all duration-100 cursor-pointer ${
                        isSelected
                          ? 'border-[#000000] dark:border-[#FFFFFF] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5]'
                          : 'border-transparent bg-transparent text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000]/30 dark:hover:border-[#333333]'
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

            {/* Tag picker (existing TagInput relocated inside sheet) */}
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

          {/* Collapsible + add time toggle inside sheet */}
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
                    className="min-h-[44px] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs text-[#666666] dark:text-[#999999]">End time</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                    className="min-h-[44px] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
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
                    className="min-h-[44px] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] tabular-nums focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none"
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
