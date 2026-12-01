import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileText, Plus, Settings } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArchivePanel } from './components/ArchivePanel';
import { DailyLogSection } from './components/DailyLogSection';
import { MotivationBanner } from './components/MotivationBanner';
import { NoteSheet } from './components/NoteSheet';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsSheet } from './components/SettingsSheet';
import { TaskRow } from './components/TaskRow';
import { TaskSheet, type TaskSheetPayload } from './components/TaskSheet';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useSoundPreference } from './hooks/useSoundPreference';
import { useTheme } from './hooks/useTheme';
import { auth, googleProvider } from './lib/firebase';
import {
  createRemoteDailyLogItem,
  createRemoteNote,
  deleteRemoteDailyLogItem,
  deleteRemoteNote,
  loadLocalDailyLogItems,
  loadLocalMotivations,
  loadLocalNotes,
  mergeImportedJournalData,
  mergeLocalAndRemoteDailyLog,
  mergeLocalAndRemoteMotivations,
  mergeLocalAndRemoteNotes,
  saveLocalDailyLogItems,
  saveLocalMotivations,
  saveLocalNotes,
  subscribeUserDailyLog,
  subscribeUserMotivations,
  subscribeUserNotes,
  updateRemoteDailyLogItem,
  updateRemoteNote,
  upsertRemoteMotivation,
} from './services/journalStorage';
import {
  archiveRemoteTask,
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
import { type Blocker, type Motivation, type Note, type SlipUp, type Task } from './types';
import {
  formatDisplayDate,
  formatRelativeOrShortDate,
  generateEntityId,
  generateTaskId,
  getTodayDateStr,
  sanitizeDailyLogItem,
  sanitizeMotivation,
  sanitizeNote,
  sanitizeTask,
  shiftDateStr,
} from './utils/dateAndTime';
import { playCompletionTwinkle } from './utils/sound';

interface PendingDelete {
  task: Task;
  secondsLeft: number;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound } = useSoundPreference();

  // Auto-detect device's current local date on initial load only
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());

  // Local-first state for Tasks, Tags, Notes, Motivations, Slip-ups, Blockers
  const [tasks, setTasks] = useState<Task[]>(() => loadLocalTasks());
  const [savedTags, setSavedTags] = useState<string[]>(() => loadLocalTags());
  const [notes, setNotes] = useState<Note[]>(() => loadLocalNotes());
  const [motivations, setMotivations] = useState<Motivation[]>(() => loadLocalMotivations());
  const [slipUps, setSlipUps] = useState<SlipUp[]>(() => loadLocalDailyLogItems<SlipUp>('slipUps'));
  const [blockers, setBlockers] = useState<Blocker[]>(() => loadLocalDailyLogItems<Blocker>('blockers'));

  // Sheets & panels
  const [isTaskSheetOpen, setIsTaskSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isNoteSheetOpen, setIsNoteSheetOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  // Toast & 5-second Undo Delete state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const pendingDeleteRef = useRef<PendingDelete | null>(null);
  pendingDeleteRef.current = pendingDelete;
  const deleteCommitTimerRef = useRef<number | null>(null);
  const deleteCountdownTimerRef = useRef<number | null>(null);

  // Auth & sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const todayStr = getTodayDateStr();
  const isToday = selectedDate === todayStr;

  // Refs for clean merge on sign-in & safe undo commits
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;
  const notesRef = useRef<Note[]>(notes);
  notesRef.current = notes;
  const motivationsRef = useRef<Motivation[]>(motivations);
  motivationsRef.current = motivations;
  const slipUpsRef = useRef<SlipUp[]>(slipUps);
  slipUpsRef.current = slipUps;
  const blockersRef = useRef<Blocker[]>(blockers);
  blockersRef.current = blockers;
  const userRef = useRef<User | null>(user);
  userRef.current = user;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  const clearDeleteTimers = useCallback(() => {
    if (deleteCommitTimerRef.current !== null) {
      window.clearTimeout(deleteCommitTimerRef.current);
      deleteCommitTimerRef.current = null;
    }
    if (deleteCountdownTimerRef.current !== null) {
      window.clearInterval(deleteCountdownTimerRef.current);
      deleteCountdownTimerRef.current = null;
    }
  }, []);

  const commitPendingDeleteNow = useCallback(
    (targetTask: Task) => {
      clearDeleteTimers();
      setPendingDelete(null);

      const nextTasks = tasksRef.current.filter((item) => item.id !== targetTask.id);
      setTasks(nextTasks);
      saveLocalTasks(nextTasks);

      const currentUser = userRef.current;
      if (currentUser) {
        void deleteRemoteTask(currentUser.uid, targetTask.id);
      }
    },
    [clearDeleteTimers]
  );

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (pendingDeleteRef.current) {
        const nextTasks = tasksRef.current.filter(
          (item) => item.id !== pendingDeleteRef.current!.task.id
        );
        saveLocalTasks(nextTasks);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      clearDeleteTimers();
    };
  }, [clearDeleteTimers]);

  // Firebase Auth & real-time Firestore sync across all entities
  useEffect(() => {
    let unsubs: Array<() => void> = [];
    let cancelled = false;

    const unsubscribeAuth = onAuthStateChanged(auth, async (nextUser) => {
      for (const unsub of unsubs) unsub();
      unsubs = [];

      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (nextUser) {
        setIsSyncing(true);
        try {
          const [mergedTasks, mergedNotes, mergedMotivations, mergedSlipUps, mergedBlockers] =
            await Promise.all([
              mergeLocalAndRemoteTasks(nextUser.uid, tasksRef.current),
              mergeLocalAndRemoteNotes(nextUser.uid, notesRef.current),
              mergeLocalAndRemoteMotivations(nextUser.uid, motivationsRef.current),
              mergeLocalAndRemoteDailyLog<SlipUp>(nextUser.uid, 'slipUps', slipUpsRef.current),
              mergeLocalAndRemoteDailyLog<Blocker>(nextUser.uid, 'blockers', blockersRef.current),
            ]);

          if (!cancelled) {
            setTasks(mergedTasks);
            setNotes(mergedNotes);
            setMotivations(mergedMotivations);
            setSlipUps(mergedSlipUps);
            setBlockers(mergedBlockers);

            unsubs = [
              subscribeUserTasks(nextUser.uid, (remote) => setTasks(remote)),
              subscribeUserNotes(nextUser.uid, (remote) => setNotes(remote)),
              subscribeUserMotivations(nextUser.uid, (remote) => setMotivations(remote)),
              subscribeUserDailyLog<SlipUp>(nextUser.uid, 'slipUps', (remote) =>
                setSlipUps(remote)
              ),
              subscribeUserDailyLog<Blocker>(nextUser.uid, 'blockers', (remote) =>
                setBlockers(remote)
              ),
            ];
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
      for (const unsub of unsubs) unsub();
    };
  }, []);

  const allTags = useMemo(() => collectAllTags(tasks, savedTags), [tasks, savedTags]);

  // Active tasks for selected date (excludes archived tasks & currently pending-undo deleted task)
  const dayTasks = useMemo(() => {
    const hiddenId = pendingDelete?.task.id ?? null;
    const filtered = tasks.filter(
      (t) => t.date === selectedDate && !t.archived && t.id !== hiddenId
    );
    return [...filtered].sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      return a.sortOrder - b.sortOrder;
    });
  }, [tasks, selectedDate, pendingDelete]);

  const completedCount = useMemo(
    () => dayTasks.filter((t) => t.completed).length,
    [dayTasks]
  );

  const dayMotivation = useMemo(
    () => motivations.find((m) => m.date === selectedDate)?.text ?? '',
    [motivations, selectedDate]
  );

  const dayNotes = useMemo(
    () =>
      notes
        .filter((n) => n.date === selectedDate)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [notes, selectedDate]
  );

  const daySlipUps = useMemo(
    () =>
      slipUps
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [slipUps, selectedDate]
  );

  const dayBlockers = useMemo(
    () =>
      blockers
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [blockers, selectedDate]
  );

  // ==================== TASK HANDLERS ====================

  const openNewTaskSheet = () => {
    setEditingTask(null);
    setIsTaskSheetOpen(true);
  };

  const openEditTaskSheet = (task: Task) => {
    setEditingTask(task);
    setIsTaskSheetOpen(true);
  };

  const closeTaskSheet = () => {
    setIsTaskSheetOpen(false);
    setEditingTask(null);
  };

  const handleTaskSheetSubmit = (payload: TaskSheetPayload, editingTaskId: string | null) => {
    const now = Date.now();

    if (editingTaskId) {
      const existing = tasks.find((t) => t.id === editingTaskId);
      if (!existing) {
        closeTaskSheet();
        return;
      }
      const updatedTask = sanitizeTask({
        ...existing,
        text: payload.text,
        description: payload.description,
        priority: payload.priority,
        tag: payload.tag,
        startTime: payload.startTime,
        endTime: payload.endTime,
        duration: payload.duration,
        clientUpdatedAt: now,
      });

      const nextTasks = tasks.map((item) => (item.id === editingTaskId ? updatedTask : item));
      setTasks(nextTasks);
      saveLocalTasks(nextTasks);

      if (payload.tag) {
        const nextTags = collectAllTags(nextTasks, [...savedTags, payload.tag]);
        setSavedTags(nextTags);
        saveLocalTags(nextTags);
      }

      closeTaskSheet();
      showToast('Saved');

      if (user) {
        void updateRemoteTask(user.uid, updatedTask);
      }
      return;
    }

    const newTask = sanitizeTask({
      id: generateTaskId(),
      date: selectedDate,
      text: payload.text,
      description: payload.description,
      priority: payload.priority,
      tag: payload.tag,
      startTime: payload.startTime,
      endTime: payload.endTime,
      duration: payload.duration,
      completed: false,
      archived: false,
      sortOrder: now,
      clientUpdatedAt: now,
    });

    const nextTasks = [...tasks, newTask];
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);

    if (payload.tag) {
      const nextTags = collectAllTags(nextTasks, [...savedTags, payload.tag]);
      setSavedTags(nextTags);
      saveLocalTags(nextTags);
    }

    closeTaskSheet();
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

    if (nextCompleted) {
      playCompletionTwinkle(soundEnabled);
    }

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

  const handleArchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: true, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Archived');

    if (user) {
      void archiveRemoteTask(user.uid, task.id, true, now);
    }
  };

  const handleUnarchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: false, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Restored');

    if (user) {
      void archiveRemoteTask(user.uid, task.id, false, now);
    }
  };

  const handleConfirmDeleteTask = (taskId: string) => {
    // If another undo window is active, commit it immediately first
    if (pendingDeleteRef.current) {
      commitPendingDeleteNow(pendingDeleteRef.current.task);
    }

    const target = tasksRef.current.find((t) => t.id === taskId);
    if (!target) return;

    // Clear any non-undo toast so only one bottom toast shows
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(null);

    setPendingDelete({ task: target, secondsLeft: 5 });

    deleteCountdownTimerRef.current = window.setInterval(() => {
      setPendingDelete((prev) =>
        prev ? { ...prev, secondsLeft: Math.max(1, prev.secondsLeft - 1) } : null
      );
    }, 1000);

    deleteCommitTimerRef.current = window.setTimeout(() => {
      commitPendingDeleteNow(target);
    }, 5000);
  };

  const handleUndoDelete = () => {
    clearDeleteTimers();
    setPendingDelete(null);
  };

  // ==================== MOTIVATION HANDLER ====================

  const handleSaveMotivation = (nextText: string) => {
    const now = Date.now();
    const entry = sanitizeMotivation({
      date: selectedDate,
      text: nextText,
      clientUpdatedAt: now,
    });

    const exists = motivations.some((m) => m.date === selectedDate);
    const nextList = exists
      ? motivations.map((m) => (m.date === selectedDate ? entry : m))
      : [...motivations, entry];
    setMotivations(nextList);
    saveLocalMotivations(nextList);
    showToast('Saved');

    if (user) {
      void upsertRemoteMotivation(user.uid, entry);
    }
  };

  // ==================== NOTE HANDLERS ====================

  const openNewNoteSheet = () => {
    setActiveNote(null);
    setIsNoteSheetOpen(true);
  };

  const openNoteDetail = (note: Note) => {
    setActiveNote(note);
    setIsNoteSheetOpen(true);
  };

  const handleSaveNote = (
    payload: { title: string; body: string },
    existingNoteId: string | null
  ) => {
    const now = Date.now();

    if (existingNoteId) {
      const existing = notes.find((n) => n.id === existingNoteId);
      if (!existing) {
        setIsNoteSheetOpen(false);
        return;
      }
      const updated = sanitizeNote({
        ...existing,
        title: payload.title,
        body: payload.body,
        clientUpdatedAt: now,
      });
      const next = notes.map((n) => (n.id === existingNoteId ? updated : n));
      setNotes(next);
      saveLocalNotes(next);
      setActiveNote(updated);
      setIsNoteSheetOpen(false);
      showToast('Saved');

      if (user) {
        void updateRemoteNote(user.uid, updated);
      }
      return;
    }

    const created = sanitizeNote({
      id: generateEntityId('n'),
      date: selectedDate,
      title: payload.title,
      body: payload.body,
      sortOrder: now,
      clientUpdatedAt: now,
    });
    const next = [...notes, created];
    setNotes(next);
    saveLocalNotes(next);
    setIsNoteSheetOpen(false);
    showToast('Saved');

    if (user) {
      void createRemoteNote(user.uid, created);
    }
  };

  const handleDeleteNote = (noteId: string) => {
    const next = notes.filter((n) => n.id !== noteId);
    setNotes(next);
    saveLocalNotes(next);
    setIsNoteSheetOpen(false);
    setActiveNote(null);
    showToast('Deleted');

    if (user) {
      void deleteRemoteNote(user.uid, noteId);
    }
  };

  // ==================== SLIP-UPS & BLOCKERS HANDLERS ====================

  const handleAddDailyLog = (type: 'slipUps' | 'blockers', text: string) => {
    const now = Date.now();
    const prefix = type === 'slipUps' ? 's' : 'b';
    const item = sanitizeDailyLogItem<SlipUp | Blocker>(
      {
        id: generateEntityId(prefix),
        date: selectedDate,
        text,
        sortOrder: now,
        clientUpdatedAt: now,
      },
      prefix
    );

    if (type === 'slipUps') {
      const next = [...slipUps, item];
      setSlipUps(next);
      saveLocalDailyLogItems('slipUps', next);
    } else {
      const next = [...blockers, item];
      setBlockers(next);
      saveLocalDailyLogItems('blockers', next);
    }

    showToast('Saved');
    if (user) {
      void createRemoteDailyLogItem(user.uid, type, item);
    }
  };

  const handleUpdateDailyLog = (type: 'slipUps' | 'blockers', id: string, text: string) => {
    const now = Date.now();
    const prefix = type === 'slipUps' ? 's' : 'b';
    const source = type === 'slipUps' ? slipUps : blockers;
    const existing = source.find((i) => i.id === id);
    if (!existing) return;

    const updated = sanitizeDailyLogItem<SlipUp | Blocker>(
      { ...existing, text, clientUpdatedAt: now },
      prefix
    );

    if (type === 'slipUps') {
      const next = slipUps.map((i) => (i.id === id ? updated : i));
      setSlipUps(next);
      saveLocalDailyLogItems('slipUps', next);
    } else {
      const next = blockers.map((i) => (i.id === id ? updated : i));
      setBlockers(next);
      saveLocalDailyLogItems('blockers', next);
    }

    showToast('Saved');
    if (user) {
      void updateRemoteDailyLogItem(user.uid, type, updated);
    }
  };

  const handleDeleteDailyLog = (type: 'slipUps' | 'blockers', id: string) => {
    if (type === 'slipUps') {
      const next = slipUps.filter((i) => i.id !== id);
      setSlipUps(next);
      saveLocalDailyLogItems('slipUps', next);
    } else {
      const next = blockers.filter((i) => i.id !== id);
      setBlockers(next);
      saveLocalDailyLogItems('blockers', next);
    }

    showToast('Deleted');
    if (user) {
      void deleteRemoteDailyLogItem(user.uid, type, id);
    }
  };

  // ==================== EXPORT / IMPORT / AUTH ====================

  const handleExport = () => {
    const payload = {
      app: 'Traker',
      version: 2,
      exportedAt: new Date().toISOString(),
      tasks,
      notes,
      motivations,
      slipUps,
      blockers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `traker-${todayStr}.json`;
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

      const journalMerged = await mergeImportedJournalData(
        user?.uid ?? null,
        { notes, motivations, slipUps, blockers },
        parsed
      );
      setNotes(journalMerged.notes);
      setMotivations(journalMerged.motivations);
      setSlipUps(journalMerged.slipUps);
      setBlockers(journalMerged.blockers);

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
    } catch {
      setAuthError('Could not sign out cleanly.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] flex flex-col">
      {/* Top utility header */}
      <header className="border-b border-[#000000]/15 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 sm:px-6 h-14">
          <span className="text-base font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5] whitespace-nowrap shrink-0">
            Traker
          </span>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowArchive((prev) => !prev)}
              aria-expanded={showArchive}
              className={`min-h-[40px] px-2.5 rounded-xl text-xs font-medium border transition-all duration-100 active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer ${
                showArchive
                  ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                  : 'border-transparent text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
              }`}
            >
              Archive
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
                    className="min-h-[40px] px-2.5 rounded-xl text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#000000] dark:text-[#F5F5F5] border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open settings"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-6">
        {showArchive && (
          <ArchivePanel
            tasks={tasks}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onUnarchiveTask={handleUnarchiveTask}
            onClose={() => setShowArchive(false)}
          />
        )}

        {/* Date navigation bar */}
        <section aria-label="Date navigation">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                aria-label="Previous day"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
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
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                disabled={isToday}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium border transition-all duration-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] ${
                  isToday
                    ? 'border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-[#666666] dark:text-[#999999] cursor-default'
                    : 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] cursor-pointer'
                }`}
              >
                Today
              </button>

              <div className="relative min-h-[44px] min-w-[44px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 flex items-center justify-center">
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

        {/* Daily Motivation Banner */}
        <MotivationBanner text={dayMotivation} onSave={handleSaveMotivation} />

        {/* Tasks Section (rounded cards, no divider lines) */}
        <section aria-label="Tasks" className="space-y-3">
          {dayTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] py-10 text-center">
              <p className="text-sm text-[#666666] dark:text-[#999999]">
                No tasks logged for this day.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {dayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={handleToggleTask}
                  onUpdateText={handleUpdateTaskText}
                  onEditDetails={openEditTaskSheet}
                  onArchive={handleArchiveTask}
                  onRequestDeleteConfirm={handleConfirmDeleteTask}
                />
              ))}
            </ul>
          )}

          {/* Summary footer line */}
          <div className="flex items-center justify-between gap-4 px-1 text-xs text-[#666666] dark:text-[#999999] tabular-nums">
            <span>
              {completedCount} of {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'} done
            </span>
            {!isOnline && <span>Offline · saved locally</span>}
          </div>
        </section>

        {/* Note Section */}
        <section
          aria-label="Notes"
          className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
              Note
            </h2>
            <button
              type="button"
              onClick={openNewNoteSheet}
              className="min-h-[36px] px-3 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              + Add note
            </button>
          </div>

          {dayNotes.length === 0 ? (
            <p className="text-xs text-[#666666] dark:text-[#999999] px-1">
              No notes for this day.
            </p>
          ) : (
            <ul className="space-y-2">
              {dayNotes.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => openNoteDetail(note)}
                    className="w-full min-h-[48px] rounded-xl bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FFFFFF]/80 dark:hover:bg-[#0A0A0A]/80 active:scale-[0.99] transition-all duration-100 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FileText
                        className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[#000000] dark:text-[#F5F5F5] truncate">
                        {note.title}
                      </span>
                    </span>
                    <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums whitespace-nowrap shrink-0">
                      {formatRelativeOrShortDate(note.date)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Slip-ups / Avoided & Blockers */}
        <div className="space-y-4">
          <DailyLogSection
            title="Slip-ups / Avoided"
            placeholder="Log a slip-up or avoided habit..."
            emptyText="Nothing logged for this day."
            items={daySlipUps}
            onAdd={(text) => handleAddDailyLog('slipUps', text)}
            onUpdate={(id, text) => handleUpdateDailyLog('slipUps', id, text)}
            onDelete={(id) => handleDeleteDailyLog('slipUps', id)}
          />

          <DailyLogSection
            title="Blockers"
            placeholder="Log an external blocker..."
            emptyText="No blockers logged for this day."
            items={dayBlockers}
            onAdd={(text) => handleAddDailyLog('blockers', text)}
            onUpdate={(id, text) => handleUpdateDailyLog('blockers', id, text)}
            onDelete={(id) => handleDeleteDailyLog('blockers', id)}
          />
        </div>
      </main>

      {/* Floating circular + button */}
      <button
        type="button"
        onClick={openNewTaskSheet}
        aria-label="Add task"
        className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-30 w-14 h-14 rounded-full border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center hover:opacity-90 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
      >
        <Plus className="w-6 h-6" aria-hidden="true" />
      </button>

      {/* Slide-up bottom sheet for adding & editing tasks */}
      <TaskSheet
        isOpen={isTaskSheetOpen}
        editingTask={editingTask}
        allTags={allTags}
        onClose={closeTaskSheet}
        onSubmit={handleTaskSheetSubmit}
      />

      {/* Full Note detail / edit sheet */}
      <NoteSheet
        isOpen={isNoteSheetOpen}
        note={activeNote}
        selectedDate={selectedDate}
        onClose={() => {
          setIsNoteSheetOpen(false);
          setActiveNote(null);
        }}
        onSave={handleSaveNote}
        onDelete={handleDeleteNote}
      />

      {/* Settings sheet (Theme, Completion Sound, Export, Import) */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        theme={theme}
        soundEnabled={soundEnabled}
        onToggleTheme={toggleTheme}
        onToggleSound={toggleSound}
        onExport={handleExport}
        onImportFile={(e) => void handleImportFile(e)}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Bottom Undo Snackbar (5s window) OR Minimal Status Toast */}
      {pendingDelete ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-6.5rem)] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 flex items-center gap-3 text-xs font-medium whitespace-nowrap"
        >
          <span className="tabular-nums">
            Deleted · {pendingDelete.secondsLeft}s
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] font-semibold hover:opacity-85 active:scale-[0.98] transition-all cursor-pointer"
          >
            Undo
          </button>
        </div>
      ) : toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-6.5rem)] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 text-xs font-medium tracking-wide"
        >
          {toastMessage}
        </div>
      ) : null}
    </div>
  );
}
