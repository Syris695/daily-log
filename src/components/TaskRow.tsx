import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { MAX_TEXT_LENGTH, type Task } from '../types';
import { formatTaskTimeDisplay } from '../utils/dateAndTime';

interface TaskRowProps {
  task: Task;
  onToggle: (task: Task) => void;
  onUpdateText: (task: Task, newText: string) => void;
  onDelete: (taskId: string) => void;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  onToggle,
  onUpdateText,
  onDelete,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [draftText, setDraftText] = useState(task.text);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftText(task.text);
  }, [task.text]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (!isConfirmingDelete) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsConfirmingDelete(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmingDelete]);

  const commitEdit = () => {
    const trimmed = draftText.trim().slice(0, MAX_TEXT_LENGTH);
    setIsEditing(false);
    if (!trimmed) {
      setDraftText(task.text);
      return;
    }
    if (trimmed !== task.text) {
      onUpdateText(task, trimmed);
    }
  };

  const cancelEdit = () => {
    setDraftText(task.text);
    setIsEditing(false);
  };

  const timeDisplay = formatTaskTimeDisplay(task);

  return (
    <li className="group flex items-center gap-2 border-b border-[#000000] dark:border-[#333333] py-1.5 sm:py-2 hover:bg-[#F4F4F4] dark:hover:bg-[#161616] px-2 -mx-2 transition-colors duration-100">
      <button
        type="button"
        onClick={() => onToggle(task)}
        aria-label={task.completed ? `Mark "${task.text}" incomplete` : `Mark "${task.text}" complete`}
        aria-pressed={task.completed}
        className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center shrink-0 active:scale-[0.99] transition-transform duration-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
      >
        <span
          className={`w-[18px] h-[18px] border flex items-center justify-center transition-colors ${
            task.completed
              ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
              : 'border-[#000000] dark:border-[#999999] bg-[#FFFFFF] dark:bg-[#0A0A0A] group-hover:border-[#000000] dark:group-hover:border-[#FFFFFF]'
          }`}
        >
          {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
        </span>
      </button>

      {isConfirmingDelete ? (
        <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
            Delete <span className="text-[#666666] dark:text-[#999999]">“{task.text}”</span>?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="min-h-[36px] px-3 text-xs font-medium border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(false)}
              className="min-h-[36px] px-3 text-xs font-medium border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 min-w-0 py-2">
            {isEditing ? (
              <input
                ref={inputRef}
                type="text"
                value={draftText}
                maxLength={MAX_TEXT_LENGTH}
                onChange={(e) => setDraftText(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelEdit();
                  }
                }}
                aria-label="Edit task description"
                className="w-full border-b border-[#000000] dark:border-[#FFFFFF] bg-transparent pb-0.5 text-[15px] leading-snug text-[#000000] dark:text-[#F5F5F5] focus:outline-none"
              />
            ) : (
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  title="Tap to edit"
                  className={`text-left text-[15px] leading-snug break-words cursor-text active:scale-[0.99] transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] ${
                    task.completed
                      ? 'line-through text-[#666666] dark:text-[#999999]'
                      : 'text-[#000000] dark:text-[#F5F5F5]'
                  }`}
                >
                  {task.text}
                </button>

                {task.tag && (
                  <span
                    className={`text-xs whitespace-nowrap ${
                      task.completed
                        ? 'text-[#666666] dark:text-[#999999] opacity-60'
                        : 'text-[#666666] dark:text-[#999999]'
                    }`}
                  >
                    [{task.tag}]
                  </span>
                )}

                {timeDisplay && (
                  <span
                    className={`text-xs tabular-nums whitespace-nowrap ${
                      task.completed
                        ? 'text-[#666666] dark:text-[#999999] opacity-60'
                        : 'text-[#666666] dark:text-[#999999]'
                    }`}
                  >
                    {timeDisplay}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setIsConfirmingDelete(true);
            }}
            aria-label={`Delete "${task.text}"`}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center shrink-0 text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </>
      )}
    </li>
  );
};
