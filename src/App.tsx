import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArchivePanel } from './components/ArchivePanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TagInput } from './components/TagInput';
import { TaskRow } from './components/TaskRow';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTheme } from './hooks/useTheme';
import { auth, googleProvider } from './lib/firebase';
import {
  collectAllTags,
  createRemoteTask,
  deleteRemoteTask,
  loadLocalTags,
  loadLocalTasks,
  mergeImportedTasks,
  mergeLocalAndRemoteTasks,
  saveLocalTags,
  saveLocalTasks,
  subscribeUserTasks,
  toggleRemoteTask,
  updateRemoteTask,
} from './services/taskStorage';
import { MAX_DURATION_LENGTH, MAX_TEXT_LENGTH, type Task } from './types';
import {
  calculateDuration,
  formatDisplayDate,
  generateTaskId,
  getTodayDateStr,
  sanitizeTask,
  shiftDateStr,
} from './utils/dateAndTime';

export default function App() {
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());
  const [tasks, setTasks] = useState<Task[]>(() => loadLocalTasks());
  const [savedTags, setSavedTags] = useState<string[]>(() => loadLocalTags());

  // Add-task form state
  const [taskText, setTaskText] = useState('');
  const [taskTag, setTaskTag] = useState('');
  const [showTimeFields, setShowTimeFields] = useState(false);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [duration, setDuration] = useState('');

  // Archive & toast state
  const [showArchive, setShowArchive] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Auth & sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const taskInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const todayStr = getTodayDateStr();
  const isToday = selectedDate === todayStr;

  // Keep a ref of latest local tasks for clean non-destructive merge on sign-in
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;
    let cancelled = false;

    const unsubscribeAuth = onAuthStateChanged(auth, async (nextUser) => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (nextUser) {
        setIsSyncing(true);
        try {
          const merged = await mergeLocalAndRemoteTasks(nextUser.uid, tasksRef.current);
          if (!cancelled) {
            setTasks(merged);
            unsubscribeSnapshot = subscribeUserTasks(nextUser.uid, (remoteTasks) => {
              setTasks(remoteTasks);
            });
          }
        } catch (err) {
          console.error('Sync failed:', err);
          if (!cancelled) {
            setAuthError('Could not sync with cloud. Local changes remain saved.');
          }
        } finally {
          if (!cancelled) {
            setIsSyncing(false);
          }
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
      }
    };
  }, []);

  const allTags = useMemo(() => collectAllTags(tasks, savedTags), [tasks, savedTags]);

  const dayTasks = useMemo(() => {
    const filtered = tasks.filter((t) => t.date === selectedDate);
    return [...filtered].sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      return a.sortOrder - b.sortOrder;
    });
  }, [tasks, selectedDate]);

  const completedCount = useMemo(
    () => dayTasks.filter((t) => t.completed).length,
    [dayTasks]
  );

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

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedText = taskText.trim();
    if (!trimmedText) {
      taskInputRef.current?.focus();
      return;
    }

    const trimmedTag = taskTag.trim();
    const computedDuration =
      duration.trim() || (startTime && endTime ? calculateDuration(startTime, endTime) : '');

    const now = Date.now();
    const newTask = sanitizeTask({
      id: generateTaskId(),
      date: selectedDate,
      text: trimmedText,
      tag: trimmedTag,
      startTime: showTimeFields ? startTime : '',
      endTime: showTimeFields ? endTime : '',
      duration: showTimeFields ? computedDuration : '',
      completed: false,
      sortOrder: now,
      clientUpdatedAt: now,
    });

    const nextTasks = [...tasks, newTask];
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);

    if (trimmedTag) {
      const nextTags = collectAllTags(nextTasks, [...savedTags, trimmedTag]);
      setSavedTags(nextTags);
      saveLocalTags(nextTags);
    }

    setTaskText('');
    setTaskTag('');
    setStartTime('');
    setEndTime('');
    setDuration('');
    showToast('Saved');

    if (user) {
      void createRemoteTask(user.uid, newTask);
    }
  };

  const handleToggleTask = (task: Task) => {
    const nextCompleted = !task.completed;
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id
        ? { ...item, completed: nextCompleted, clientUpdatedAt: now }
        : item
    );
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);

    if (user) {
      void toggleRemoteTask(user.uid, task.id, nextCompleted, now);
    }
  };

  const handleUpdateTaskText = (task: Task, newText: string) => {
    const now = Date.now();
    const updatedTask = sanitizeTask({
      ...task,
      text: newText,
      clientUpdatedAt: now,
    });
    const nextTasks = tasks.map((item) => (item.id === task.id ? updatedTask : item));
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Saved');

    if (user) {
      void updateRemoteTask(user.uid, updatedTask);
    }
  };

  const handleDeleteTask = (taskId: string) => {
    const nextTasks = tasks.filter((item) => item.id !== taskId);
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Deleted');

    if (user) {
      void deleteRemoteTask(user.uid, taskId);
    }
  };

  const handleExport = () => {
    const payload = {
      app: 'DayLog',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daylog-${todayStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const content = await file.text();
      const parsed: unknown = JSON.parse(content);
      const { merged } = await mergeImportedTasks(user?.uid ?? null, tasks, parsed);
      setTasks(merged);
      const nextTags = collectAllTags(merged, savedTags);
      setSavedTags(nextTags);
      saveLocalTags(nextTags);
      showToast('Imported');
    } catch {
      showToast('Invalid file');
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in could not complete.');
      }
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      // Local tasks remain untouched in localStorage
    } catch {
      setAuthError('Could not sign out cleanly.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] flex flex-col">
      {/* Top utility header */}
      <header className="border-b border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A]">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 min-h-[56px]">
          <span className="text-base font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5] whitespace-nowrap shrink-0">
            DayLog
          </span>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowArchive((prev) => !prev)}
              aria-expanded={showArchive}
              className={`min-h-[40px] px-2.5 text-xs font-medium border transition-all duration-100 active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer ${
                showArchive
                  ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                  : 'border-transparent text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
              }`}
            >
              Archive
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="min-h-[40px] px-2.5 text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="min-h-[40px] px-2.5 text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Import
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="sr-only"
              aria-label="Import tasks JSON"
            />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] px-2.5 flex items-center gap-1.5 text-xs font-medium border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <PWAInstallButton />

            {authReady && (
              user ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="hidden md:inline text-xs text-[#666666] dark:text-[#999999] max-w-[130px] truncate">
                    {isSyncing ? 'Syncing…' : user.email || 'Synced'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="min-h-[40px] px-2.5 text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-[#000000] dark:text-[#F5F5F5] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 sm:px-6 py-6 sm:py-10">
        {showArchive && (
          <ArchivePanel
            tasks={tasks}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onClose={() => setShowArchive(false)}
          />
        )}

        {/* Date navigation bar */}
        <section aria-label="Date navigation" className="mb-6 sm:mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                aria-label="Previous day"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <h1 className="px-2 sm:px-3 text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5] tabular-nums whitespace-nowrap">
                {formatDisplayDate(selectedDate)}
              </h1>

              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                aria-label="Next day"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                disabled={isToday}
                className={`min-h-[44px] px-3.5 text-xs font-medium border transition-all duration-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] ${
                  isToday
                    ? 'border-[#000000]/25 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-[#666666] dark:text-[#999999] cursor-default'
                    : 'border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] cursor-pointer'
                }`}
              >
                Today
              </button>

              <div className="relative min-h-[44px] min-w-[44px] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-[#000000] dark:text-[#F5F5F5] pointer-events-none" aria-hidden="true" />
                <input
                  ref={dateInputRef}
                  type="date"
                  value={selectedDate}
                  aria-label="Jump to date"
                  onClick={() => {
                    try {
                      dateInputRef.current?.showPicker?.();
                    } catch {
                      // Fallback to native input behavior
                    }
                  }}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(e.target.value);
                    }
                  }}
                  className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {authError && (
            <p className="mt-3 text-xs text-[#666666] dark:text-[#999999]" role="alert">
              {authError}
            </p>
          )}
        </section>

        {/* Add-task inline form */}
        <section
          aria-label="Add task"
          className="mb-8 border border-[#000000] dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4"
        >
          <form onSubmit={handleAddTask} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                ref={taskInputRef}
                type="text"
                value={taskText}
                maxLength={MAX_TEXT_LENGTH}
                onChange={(e) => setTaskText(e.target.value)}
                placeholder="What did you do or plan to do?"
                aria-label="Task description"
                className="flex-1 min-h-[44px] border border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:border-[#000000] dark:focus:border-[#FFFFFF] focus:outline-none transition-colors"
              />

              <TagInput
                value={taskTag}
                onChange={setTaskTag}
                suggestions={allTags}
                placeholder="Tag (optional)"
              />

              <button
                type="submit"
                className="min-h-[44px] px-5 border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium hover:opacity-85 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowTimeFields((prev) => !prev)}
                aria-expanded={showTimeFields}
                className="py-1 text-xs text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                {showTimeFields ? '− hide time' : '+ add time'}
              </button>
            </div>

            {showTimeFields && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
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
          </form>
        </section>

        {/* Task list */}
        <section aria-label="Tasks">
          {dayTasks.length === 0 ? (
            <div className="border-t border-b border-[#000000] dark:border-[#333333] py-10 text-center">
              <p className="text-sm text-[#666666] dark:text-[#999999]">
                No tasks logged for this day.
              </p>
            </div>
          ) : (
            <ul className="border-t border-[#000000] dark:border-[#333333]">
              {dayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={handleToggleTask}
                  onUpdateText={handleUpdateTaskText}
                  onDelete={handleDeleteTask}
                />
              ))}
            </ul>
          )}

          {/* Summary footer line */}
          <div className="mt-4 flex items-center justify-between gap-4 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
            <span>
              {completedCount} of {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'} done
            </span>
            {!isOnline && <span>Offline · saved locally</span>}
          </div>
        </section>
      </main>

      {/* Minimal monochrome bottom toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 text-xs font-medium tracking-wide"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
