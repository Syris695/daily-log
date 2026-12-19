import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CheckCheck, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { AddFabMenu, type AddMenuOption } from './components/AddFabMenu';
import { AddHabitSheet } from './components/AddHabitSheet';
import { ArchivePanel } from './components/ArchivePanel';
import { BottomTabBar, type BottomTab } from './components/BottomTabBar';
import { CompletedView } from './components/CompletedView';
import { DailyLogSection } from './components/DailyLogSection';
import { HabitDetailSheet } from './components/HabitDetailSheet';
import { HabitRow } from './components/HabitRow';
import { HabitsView } from './components/HabitsView';
import { MotivationBanner } from './components/MotivationBanner';
import { NoteSheet } from './components/NoteSheet';
import { ProfileAvatar } from './components/ProfileAvatar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickEntrySheet, type QuickEntryKind } from './components/QuickEntrySheet';
import { SettingsView, type SettingsSubView } from './components/SettingsView';
import { SwipeDeleteRow } from './components/SwipeDeleteRow';
import { TaskRow } from './components/TaskRow';
import { TaskSheet, type TaskSheetPayload } from './components/TaskSheet';
import { useAppIcon } from './hooks/useAppIcon';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useSoundPreference } from './hooks/useSoundPreference';
import { useTheme } from './hooks/useTheme';
import {
  isHabitCompletedOnDate,
  loadLocalHabits,
  mergeImportedHabits,
  sanitizeHabit,
  saveLocalHabits,
  toggleHabitForDate,
} from './services/habitStorage';
import {
  loadLocalDailyLogItems,
  loadLocalMotivations,
  loadLocalNotes,
  mergeImportedJournalData,
  saveLocalDailyLogItems,
  saveLocalMotivations,
  saveLocalNotes,
} from './services/journalStorage';
import {
  clearSelectedAppDataStorage,
  collectAllTags,
  loadLocalTags,
  loadLocalTasks,
  mergeImportedTasks,
  rolloverIncompleteTasks,
  saveLocalTags,
  saveLocalTasks,
  type DeleteDataSelection,
} from './services/taskStorage';
import {
  loadLocalProfile,
  saveLocalProfile,
  type LocalProfile,
} from './services/profileStorage';
import { type Blocker, type Habit, type Motivation, type Note, type SlipUp, type SuggestedHabit, type Task } from './types';
import {
  formatDisplayDate,
  formatRelativeOrShortDate,
  generateEntityId,
  generateTaskId,
  getMsUntilNextLocalMidnight,
  getRelativeDateLabel,
  getTodayDateStr,
  sanitizeDailyLogItem,
  sanitizeMotivation,
  sanitizeNote,
  sanitizeTask,
  shiftDateStr,
} from './utils/dateAndTime';
import { playCompletionTwinkle } from './utils/sound';

type PendingDelete =
  | { kind: 'task'; item: Task; secondsLeft: number }
  | { kind: 'note'; item: Note; secondsLeft: number }
  | { kind: 'slipUp'; item: SlipUp; secondsLeft: number }
  | { kind: 'blocker'; item: Blocker; secondsLeft: number }
  | { kind: 'batch'; taskIds: string[]; noteIds: string[]; secondsLeft: number };

export default function App() {
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const { appIconId, selectAppIcon } = useAppIcon(theme);
  const { soundEnabled, toggleSound } = useSoundPreference();

  const [activeTab, setActiveTab] = useState<BottomTab>('main');
  const [settingsSubView, setSettingsSubView] = useState<SettingsSubView>('root');

  // Auto-detect device's current local date on initial load only, and keep live todayStr updated
  const [todayStr, setTodayStr] = useState<string>(() => getTodayDateStr());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());

  // Local-only state for Tasks, Tags, Notes, Motivations, Slip-ups, Blockers, Habits, and Profile
  const [tasks, setTasks] = useState<Task[]>(
    () => rolloverIncompleteTasks(loadLocalTasks(), getTodayDateStr()).tasks
  );
  const [savedTags, setSavedTags] = useState<string[]>(() => loadLocalTags());
  const [notes, setNotes] = useState<Note[]>(() => loadLocalNotes());
  const [motivations, setMotivations] = useState<Motivation[]>(() => loadLocalMotivations());
  const [slipUps, setSlipUps] = useState<SlipUp[]>(() => loadLocalDailyLogItems<SlipUp>('slipUps'));
  const [blockers, setBlockers] = useState<Blocker[]>(() => loadLocalDailyLogItems<Blocker>('blockers'));
  const [habits, setHabits] = useState<Habit[]>(() => loadLocalHabits());
  const [profile, setProfile] = useState<LocalProfile>(() => loadLocalProfile());

  // Quick-add sheets (Task opens directly from +)
  const [quickEntryKind, setQuickEntryKind] = useState<QuickEntryKind | null>(null);
  const [isTaskSheetOpen, setIsTaskSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isNoteSheetOpen, setIsNoteSheetOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [isAddHabitOpen, setIsAddHabitOpen] = useState(false);
  const [activeHabit, setActiveHabit] = useState<Habit | null>(null);
  const [showArchive, setShowArchive] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  // Toast & Unified 5-second Undo Delete state (single slot across Tasks, Notes, Slip-ups, Blockers)
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const pendingDeleteRef = useRef<PendingDelete | null>(null);
  pendingDeleteRef.current = pendingDelete;
  const deleteCommitTimerRef = useRef<number | null>(null);
  const deleteCountdownTimerRef = useRef<number | null>(null);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const relativeDateLabel = getRelativeDateLabel(selectedDate, todayStr);

  // Refs for safe undo commits
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;
  const notesRef = useRef<Note[]>(notes);
  notesRef.current = notes;
  const slipUpsRef = useRef<SlipUp[]>(slipUps);
  slipUpsRef.current = slipUps;
  const blockersRef = useRef<Blocker[]>(blockers);
  blockersRef.current = blockers;
  const habitsRef = useRef<Habit[]>(habits);
  habitsRef.current = habits;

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

  const notifyIfSaveFailed = useCallback(
    (ok: boolean) => {
      if (!ok) {
        showToast('Could not save locally');
      }
    },
    [showToast]
  );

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
    (target: PendingDelete) => {
      clearDeleteTimers();
      setPendingDelete(null);

      if (target.kind === 'task') {
        const nextTasks = tasksRef.current.filter((item) => item.id !== target.item.id);
        setTasks(nextTasks);
        notifyIfSaveFailed(saveLocalTasks(nextTasks));
      } else if (target.kind === 'note') {
        const nextNotes = notesRef.current.filter((item) => item.id !== target.item.id);
        setNotes(nextNotes);
        notifyIfSaveFailed(saveLocalNotes(nextNotes));
      } else if (target.kind === 'slipUp') {
        const nextSlipUps = slipUpsRef.current.filter((item) => item.id !== target.item.id);
        setSlipUps(nextSlipUps);
        notifyIfSaveFailed(saveLocalDailyLogItems('slipUps', nextSlipUps));
      } else if (target.kind === 'blocker') {
        const nextBlockers = blockersRef.current.filter((item) => item.id !== target.item.id);
        setBlockers(nextBlockers);
        notifyIfSaveFailed(saveLocalDailyLogItems('blockers', nextBlockers));
      } else if (target.kind === 'batch') {
        if (target.taskIds.length > 0) {
          const taskIdSet = new Set(target.taskIds);
          const nextTasks = tasksRef.current.filter((item) => !taskIdSet.has(item.id));
          setTasks(nextTasks);
          notifyIfSaveFailed(saveLocalTasks(nextTasks));
        }
        if (target.noteIds.length > 0) {
          const noteIdSet = new Set(target.noteIds);
          const nextNotes = notesRef.current.filter((item) => !noteIdSet.has(item.id));
          setNotes(nextNotes);
          notifyIfSaveFailed(saveLocalNotes(nextNotes));
        }
      }
    },
    [clearDeleteTimers, notifyIfSaveFailed]
  );

  const schedulePendingDelete = useCallback(
    (nextPending: PendingDelete) => {
      // If another undo window is active anywhere in the app, commit it immediately first
      if (pendingDeleteRef.current) {
        commitPendingDeleteNow(pendingDeleteRef.current);
      }

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setToastMessage(null);

      setPendingDelete(nextPending);

      deleteCountdownTimerRef.current = window.setInterval(() => {
        setPendingDelete((prev) =>
          prev ? { ...prev, secondsLeft: Math.max(1, prev.secondsLeft - 1) } : null
        );
      }, 1000);

      deleteCommitTimerRef.current = window.setTimeout(() => {
        commitPendingDeleteNow(nextPending);
      }, 5000);
    },
    [commitPendingDeleteNow]
  );

  useEffect(() => {
    const handleBeforeUnload = () => {
      const pending = pendingDeleteRef.current;
      if (!pending) return;
      if (pending.kind === 'task') {
        saveLocalTasks(tasksRef.current.filter((item) => item.id !== pending.item.id));
      } else if (pending.kind === 'note') {
        saveLocalNotes(notesRef.current.filter((item) => item.id !== pending.item.id));
      } else if (pending.kind === 'slipUp') {
        saveLocalDailyLogItems(
          'slipUps',
          slipUpsRef.current.filter((item) => item.id !== pending.item.id)
        );
      } else if (pending.kind === 'blocker') {
        saveLocalDailyLogItems(
          'blockers',
          blockersRef.current.filter((item) => item.id !== pending.item.id)
        );
      } else if (pending.kind === 'batch') {
        if (pending.taskIds.length > 0) {
          const taskIdSet = new Set(pending.taskIds);
          saveLocalTasks(tasksRef.current.filter((item) => !taskIdSet.has(item.id)));
        }
        if (pending.noteIds.length > 0) {
          const noteIdSet = new Set(pending.noteIds);
          saveLocalNotes(notesRef.current.filter((item) => !noteIdSet.has(item.id)));
        }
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

  // Keep live current device date updated across focus/visibility/midnight transitions
  useEffect(() => {
    let midnightTimerId: number | null = null;
    const syncToday = () => {
      const nextToday = getTodayDateStr();
      setTodayStr((prev) => (prev === nextToday ? prev : nextToday));
    };
    const scheduleMidnightSync = () => {
      if (midnightTimerId !== null) {
        window.clearTimeout(midnightTimerId);
      }
      midnightTimerId = window.setTimeout(() => {
        syncToday();
        scheduleMidnightSync();
      }, getMsUntilNextLocalMidnight());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
        scheduleMidnightSync();
      }
    };
    scheduleMidnightSync();
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(syncToday, 60_000);
    return () => {
      if (midnightTimerId !== null) {
        window.clearTimeout(midnightTimerId);
      }
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  // Roll incomplete tasks forward when the real-world date advances
  useEffect(() => {
    setTasks((prev) => {
      const { tasks: rolled, rolledOver } = rolloverIncompleteTasks(prev, todayStr);
      return rolledOver ? rolled : prev;
    });
  }, [todayStr]);

  const allTags = useMemo(() => collectAllTags(tasks, savedTags), [tasks, savedTags]);

  const visibleTasks = useMemo(() => {
    if (pendingDelete?.kind === 'task') {
      return tasks.filter((t) => t.id !== pendingDelete.item.id);
    }
    if (pendingDelete?.kind === 'batch' && pendingDelete.taskIds.length > 0) {
      const hiddenSet = new Set(pendingDelete.taskIds);
      return tasks.filter((t) => !hiddenSet.has(t.id));
    }
    return tasks;
  }, [tasks, pendingDelete]);

  const visibleNotes = useMemo(() => {
    if (pendingDelete?.kind === 'note') {
      return notes.filter((n) => n.id !== pendingDelete.item.id);
    }
    if (pendingDelete?.kind === 'batch' && pendingDelete.noteIds.length > 0) {
      const hiddenSet = new Set(pendingDelete.noteIds);
      return notes.filter((n) => !hiddenSet.has(n.id));
    }
    return notes;
  }, [notes, pendingDelete]);

  // Active tasks for selected date (excludes archived tasks & currently pending-undo deleted tasks)
  const dayTasks = useMemo(() => {
    const filtered = visibleTasks.filter(
      (t) => t.date === selectedDate && !t.archived
    );
    return [...filtered].sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      return a.sortOrder - b.sortOrder;
    });
  }, [visibleTasks, selectedDate]);

  const completedCount = useMemo(
    () => dayTasks.filter((t) => t.completed).length,
    [dayTasks]
  );

  const dayMotivation = useMemo(
    () => motivations.find((m) => m.date === selectedDate)?.text ?? '',
    [motivations, selectedDate]
  );

  const dayNotes = useMemo(() => {
    return visibleNotes
      .filter((n) => n.date === selectedDate && !n.archived)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [visibleNotes, selectedDate]);

  const daySlipUps = useMemo(() => {
    const hiddenId = pendingDelete?.kind === 'slipUp' ? pendingDelete.item.id : null;
    return slipUps
      .filter((s) => s.date === selectedDate && s.id !== hiddenId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [slipUps, selectedDate, pendingDelete]);

  const dayBlockers = useMemo(() => {
    const hiddenId = pendingDelete?.kind === 'blocker' ? pendingDelete.item.id : null;
    return blockers
      .filter((b) => b.date === selectedDate && b.id !== hiddenId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [blockers, selectedDate, pendingDelete]);

  const sortedHabits = useMemo(
    () => [...habits].sort((a, b) => a.sortOrder - b.sortOrder),
    [habits]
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
      const savedOk = saveLocalTasks(nextTasks);

      let tagsOk = true;
      if (payload.tag) {
        const nextTags = collectAllTags(nextTasks, [...savedTags, payload.tag]);
        setSavedTags(nextTags);
        tagsOk = saveLocalTags(nextTags);
      }

      closeTaskSheet();
      showToast(savedOk && tagsOk ? 'Saved' : 'Could not save locally');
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
    const savedOk = saveLocalTasks(nextTasks);

    let tagsOk = true;
    if (payload.tag) {
      const nextTags = collectAllTags(nextTasks, [...savedTags, payload.tag]);
      setSavedTags(nextTags);
      tagsOk = saveLocalTags(nextTags);
    }

    closeTaskSheet();
    showToast(savedOk && tagsOk ? 'Saved' : 'Could not save locally');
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
    notifyIfSaveFailed(saveLocalTasks(nextTasks));

    if (nextCompleted) {
      playCompletionTwinkle(soundEnabled);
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
    const savedOk = saveLocalTasks(nextTasks);
    showToast(savedOk ? 'Saved' : 'Could not save locally');
  };

  const handleArchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: true, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    showToast(saveLocalTasks(nextTasks) ? 'Archived' : 'Could not save locally');
  };

  const handleUnarchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: false, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    showToast(saveLocalTasks(nextTasks) ? 'Restored' : 'Could not save locally');
  };

  const handleUnarchiveNote = (note: Note) => {
    const now = Date.now();
    const nextNotes = notes.map((item) =>
      item.id === note.id ? { ...item, archived: false, clientUpdatedAt: now } : item
    );
    setNotes(nextNotes);
    showToast(saveLocalNotes(nextNotes) ? 'Restored' : 'Could not save locally');
  };

  const handleMarkTaskUndone = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, completed: false, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    showToast(saveLocalTasks(nextTasks) ? 'Marked undone' : 'Could not save locally');
  };

  const handleArchiveBatch = (taskIds: string[], noteIds: string[]) => {
    const now = Date.now();
    let ok = true;
    if (taskIds.length > 0) {
      const taskIdSet = new Set(taskIds);
      const nextTasks = tasks.map((item) =>
        taskIdSet.has(item.id) ? { ...item, archived: true, clientUpdatedAt: now } : item
      );
      setTasks(nextTasks);
      ok = saveLocalTasks(nextTasks) && ok;
    }
    if (noteIds.length > 0) {
      const noteIdSet = new Set(noteIds);
      const nextNotes = notes.map((item) =>
        noteIdSet.has(item.id) ? { ...item, archived: true, clientUpdatedAt: now } : item
      );
      setNotes(nextNotes);
      ok = saveLocalNotes(nextNotes) && ok;
    }
    showToast(ok ? 'Archived' : 'Could not save locally');
  };

  const handleDeleteBatch = (taskIds: string[], noteIds: string[]) => {
    if (taskIds.length === 0 && noteIds.length === 0) return;
    if (activeNote && noteIds.includes(activeNote.id)) {
      setIsNoteSheetOpen(false);
      setActiveNote(null);
    }
    schedulePendingDelete({ kind: 'batch', taskIds, noteIds, secondsLeft: 5 });
  };

  const handleConfirmDeleteTask = (taskId: string) => {
    const target = tasksRef.current.find((t) => t.id === taskId);
    if (!target) return;
    schedulePendingDelete({ kind: 'task', item: target, secondsLeft: 5 });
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
    const savedOk = saveLocalMotivations(nextList);
    showToast(savedOk ? 'Saved' : 'Could not save locally');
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
      const savedOk = saveLocalNotes(next);
      setActiveNote(updated);
      setIsNoteSheetOpen(false);
      showToast(savedOk ? 'Saved' : 'Could not save locally');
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
    const savedOk = saveLocalNotes(next);
    setIsNoteSheetOpen(false);
    showToast(savedOk ? 'Saved' : 'Could not save locally');
  };

  const handleConfirmDeleteNote = (noteId: string) => {
    const target = notesRef.current.find((n) => n.id === noteId);
    if (!target) return;
    if (activeNote?.id === noteId) {
      setIsNoteSheetOpen(false);
      setActiveNote(null);
    }
    schedulePendingDelete({ kind: 'note', item: target, secondsLeft: 5 });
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

    let savedOk = true;
    if (type === 'slipUps') {
      const next = [...slipUps, item];
      setSlipUps(next);
      savedOk = saveLocalDailyLogItems('slipUps', next);
    } else {
      const next = [...blockers, item];
      setBlockers(next);
      savedOk = saveLocalDailyLogItems('blockers', next);
    }

    showToast(savedOk ? 'Saved' : 'Could not save locally');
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

    let savedOk = true;
    if (type === 'slipUps') {
      const next = slipUps.map((i) => (i.id === id ? updated : i));
      setSlipUps(next);
      savedOk = saveLocalDailyLogItems('slipUps', next);
    } else {
      const next = blockers.map((i) => (i.id === id ? updated : i));
      setBlockers(next);
      savedOk = saveLocalDailyLogItems('blockers', next);
    }

    showToast(savedOk ? 'Saved' : 'Could not save locally');
  };

  const handleConfirmDeleteDailyLog = (type: 'slipUps' | 'blockers', id: string) => {
    if (type === 'slipUps') {
      const target = slipUpsRef.current.find((i) => i.id === id);
      if (!target) return;
      schedulePendingDelete({ kind: 'slipUp', item: target, secondsLeft: 5 });
    } else {
      const target = blockersRef.current.find((i) => i.id === id);
      if (!target) return;
      schedulePendingDelete({ kind: 'blocker', item: target, secondsLeft: 5 });
    }
  };

  // ==================== HABIT HANDLERS ====================

  const handleToggleHabitForDate = (habit: Habit, targetDate: string) => {
    const wasDoneOnDate = isHabitCompletedOnDate(habit, targetDate);
    const updated = toggleHabitForDate(habit, targetDate);
    const nextHabits = habits.map((h) => (h.id === habit.id ? updated : h));
    setHabits(nextHabits);
    notifyIfSaveFailed(saveLocalHabits(nextHabits));

    if (!wasDoneOnDate) {
      playCompletionTwinkle(soundEnabled);
    }
  };

  const handleAddHabit = (payload: {
    name: string;
    icon: string;
    colorClass: string;
    suggestionId?: string;
  }) => {
    const now = Date.now();
    const created = sanitizeHabit({
      id: generateEntityId('h'),
      ...(payload.suggestionId ? { suggestionId: payload.suggestionId } : {}),
      name: payload.name,
      icon: payload.icon,
      colorClass: payload.colorClass,
      completedDates: [],
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: null,
      sortOrder: now,
      clientUpdatedAt: now,
    });
    const nextHabits = [...habits, created];
    setHabits(nextHabits);
    const savedOk = saveLocalHabits(nextHabits);
    setIsAddHabitOpen(false);
    showToast(savedOk ? 'Added' : 'Could not save locally');
  };

  const handleAddSuggestedHabit = (suggestion: SuggestedHabit) => {
    handleAddHabit({
      suggestionId: suggestion.id,
      name: suggestion.name,
      icon: suggestion.icon,
      colorClass: suggestion.colorClass,
    });
  };

  const handleDeleteHabitPermanent = (habitId: string) => {
    const nextHabits = habitsRef.current.filter((h) => h.id !== habitId);
    setHabits(nextHabits);
    const savedOk = saveLocalHabits(nextHabits);
    if (activeHabit?.id === habitId) {
      setActiveHabit(null);
    }
    showToast(savedOk ? 'Deleted' : 'Could not save locally');
  };

  // ==================== SECONDARY ADD MENU HANDLERS (from TaskSheet ⋯) ====================

  const handleSelectAddOption = (option: AddMenuOption) => {
    closeTaskSheet();
    if (option === 'note') {
      openNewNoteSheet();
    } else if (option === 'slipUp') {
      setQuickEntryKind('slipUp');
    } else if (option === 'blocker') {
      setQuickEntryKind('blocker');
    } else if (option === 'motivation') {
      setQuickEntryKind('motivation');
    }
  };

  const handleQuickEntrySubmit = (kind: QuickEntryKind, text: string) => {
    setQuickEntryKind(null);
    if (kind === 'slipUp') {
      handleAddDailyLog('slipUps', text);
    } else if (kind === 'blocker') {
      handleAddDailyLog('blockers', text);
    } else if (kind === 'motivation') {
      handleSaveMotivation(text);
    }
  };

  // ==================== EXPORT / IMPORT ====================

  const handleExport = () => {
    const payload = {
      app: 'Traker',
      version: 3,
      exportedAt: new Date().toISOString(),
      tasks,
      notes,
      motivations,
      slipUps,
      blockers,
      habits,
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
      const { merged } = mergeImportedTasks(tasks, parsed);
      setTasks(merged);

      const journalMerged = mergeImportedJournalData(
        { notes, motivations, slipUps, blockers },
        parsed
      );
      setNotes(journalMerged.notes);
      setMotivations(journalMerged.motivations);
      setSlipUps(journalMerged.slipUps);
      setBlockers(journalMerged.blockers);

      const mergedHabits = mergeImportedHabits(habits, parsed);
      setHabits(mergedHabits);

      const nextTags = collectAllTags(merged, savedTags);
      setSavedTags(nextTags);
      const tagsSaved = saveLocalTags(nextTags);
      showToast(tagsSaved ? 'Imported' : 'Could not save locally');
    } catch {
      showToast('Invalid file');
    }
  };

  const handleDeleteSelectedData = (selection: DeleteDataSelection) => {
    const pending = pendingDeleteRef.current;
    if (pending) {
      const shouldCancel =
        (pending.kind === 'task' && selection.tasks) ||
        (pending.kind === 'note' && selection.notes) ||
        (pending.kind === 'slipUp' && selection.slipUps) ||
        (pending.kind === 'blocker' && selection.blockers) ||
        (pending.kind === 'batch' && (selection.tasks || selection.notes));
      if (shouldCancel) {
        clearDeleteTimers();
        setPendingDelete(null);
      }
    }

    const ok = clearSelectedAppDataStorage(selection);

    if (selection.tasks) {
      setTasks([]);
      setEditingTask(null);
      setIsTaskSheetOpen(false);
    }
    if (selection.notes) {
      setNotes([]);
      setActiveNote(null);
      setIsNoteSheetOpen(false);
    }
    if (selection.slipUps) {
      setSlipUps([]);
    }
    if (selection.blockers) {
      setBlockers([]);
    }
    if (selection.tasks || selection.notes) {
      setShowArchive(false);
      setShowCompleted(false);
    }

    showToast(ok ? 'Deleted' : 'Could not save locally');
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#000000] dark:bg-[#0A0A0A] dark:text-[#F5F5F5] flex flex-col">
      {/* Main-tab-only top header (Completed, Archive, Install, Profile avatar — no app title) */}
      {activeTab === 'main' && (
        <header className="border-b border-[#000000]/15 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A]">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 sm:px-6 h-14">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowArchive(false);
                  setShowCompleted((prev) => !prev);
                }}
                aria-expanded={showCompleted}
                className={`min-h-[44px] px-2.5 rounded-xl text-xs font-medium border transition-all duration-100 active:scale-[0.99] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  showCompleted
                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                    : 'border-transparent text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Completed</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCompleted(false);
                  setShowArchive((prev) => !prev);
                }}
                aria-expanded={showArchive}
                className={`min-h-[44px] px-2.5 rounded-xl text-xs font-medium border transition-all duration-100 active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer ${
                  showArchive
                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                    : 'border-transparent text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616]'
                }`}
              >
                Archive
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton />

              <button
                type="button"
                onClick={() => {
                  setShowArchive(false);
                  setShowCompleted(false);
                  setSettingsSubView('profile');
                  setActiveTab('settings');
                }}
                aria-label="Open profile"
                title={profile.name.trim() || 'Profile'}
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center hover:opacity-85 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 shrink-0 cursor-pointer"
              >
                <ProfileAvatar
                  name={profile.name}
                  photoDataUrl={profile.photoDataUrl}
                  size="sm"
                />
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={`mx-auto w-full max-w-2xl flex-1 px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 ${
          activeTab === 'main' && !showCompleted ? 'pb-36' : 'pb-28'
        }`}
      >
        {activeTab === 'settings' ? (
          <SettingsView
            theme={theme}
            soundEnabled={soundEnabled}
            appIconId={appIconId}
            profile={profile}
            subView={settingsSubView}
            deleteDataCounts={{
              tasks: tasks.length,
              notes: notes.length,
              slipUps: slipUps.length,
              blockers: blockers.length,
            }}
            onChangeSubView={setSettingsSubView}
            onUpdateProfile={(nextProfile) => {
              const saved = saveLocalProfile(nextProfile);
              if (saved) {
                setProfile(nextProfile);
              }
              return saved;
            }}
            onShowToast={showToast}
            onToggleTheme={toggleTheme}
            onToggleSound={toggleSound}
            onSelectAppIcon={(id) => {
              selectAppIcon(id);
              showToast('App icon updated');
            }}
            onDeleteSelectedData={handleDeleteSelectedData}
            onExport={handleExport}
            onImportFile={(e) => void handleImportFile(e)}
          />
        ) : activeTab === 'habits' ? (
          <HabitsView
            habits={sortedHabits}
            onToggleToday={(habit) => handleToggleHabitForDate(habit, todayStr)}
            onOpenDetail={(habit) => setActiveHabit(habit)}
            onDeletePermanent={handleDeleteHabitPermanent}
            onAddSuggestedHabit={handleAddSuggestedHabit}
            onOpenAddHabit={() => setIsAddHabitOpen(true)}
          />
        ) : showCompleted ? (
          <CompletedView
            tasks={visibleTasks}
            notes={visibleNotes}
            onMarkTaskUndone={handleMarkTaskUndone}
            onArchiveBatch={handleArchiveBatch}
            onDeleteBatch={handleDeleteBatch}
            onClose={() => setShowCompleted(false)}
          />
        ) : (
          <>
            {showArchive && (
              <ArchivePanel
                tasks={visibleTasks}
                notes={visibleNotes}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onUnarchiveTask={handleUnarchiveTask}
                onUnarchiveNote={handleUnarchiveNote}
                onClose={() => setShowArchive(false)}
              />
            )}

            {/* Date navigation bar */}
            <section aria-label="Date navigation">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                    aria-label="Previous day"
                    className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <h1 className="px-1 sm:px-2.5 text-sm sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5] tabular-nums whitespace-nowrap truncate">
                    {formatDisplayDate(selectedDate)}
                  </h1>

                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                    aria-label="Next day"
                    className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {relativeDateLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedDate !== todayStr) {
                          setSelectedDate(todayStr);
                        }
                      }}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-medium border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {relativeDateLabel}
                    </button>
                  )}

                  <div className="relative min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 flex items-center justify-center">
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
            </section>

            {/* Daily Motivation Banner (hidden automatically when empty) */}
            <MotivationBanner text={dayMotivation} onSave={handleSaveMotivation} />

            {/* Tasks Section (always visible; rounded cards, no divider lines) */}
            <section aria-label="Tasks" className="space-y-3">
              {dayTasks.length === 0 ? (
                <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] py-10 text-center">
                  <p className="text-sm text-[#666666] dark:text-[#999999]">
                    No tasks logged for this day.
                  </p>
                </div>
              ) : (
                <ul className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden">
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

            {/* Slim Habits Section (only tracked habits for selectedDate; hidden when empty) */}
            {sortedHabits.length > 0 && (
              <section
                aria-label="Habits"
                className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
                  <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
                    Habits
                  </h2>
                </div>

                <ul className="pb-1.5">
                  {sortedHabits.map((habit) => (
                    <HabitRow
                      key={habit.id}
                      habit={habit}
                      completed={isHabitCompletedOnDate(habit, selectedDate)}
                      variant="slim"
                      onToggle={(h) => handleToggleHabitForDate(h, selectedDate)}
                    />
                  ))}
                </ul>
              </section>
            )}

            {/* Note Section (single rounded card, plain rows, hidden when empty) */}
            {dayNotes.length > 0 && (
              <section
                aria-label="Notes"
                className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
                  <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
                    Note
                  </h2>
                  <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                    {dayNotes.length}
                  </span>
                </div>

                <ul className="pb-1.5">
                  {dayNotes.map((note) => (
                    <SwipeDeleteRow
                      key={note.id}
                      itemLabel={note.title}
                      onConfirmDelete={() => handleConfirmDeleteNote(note.id)}
                      className="bg-[#F4F4F4] dark:bg-[#161616]"
                    >
                      <button
                        type="button"
                        onClick={() => openNoteDetail(note)}
                        className="w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all duration-100 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <FileText
                            className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                            aria-hidden="true"
                          />
                          <span className="text-sm text-[#000000] dark:text-[#F5F5F5] truncate">
                            {note.title}
                          </span>
                        </span>
                        <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums whitespace-nowrap shrink-0">
                          {formatRelativeOrShortDate(note.date)}
                        </span>
                      </button>
                    </SwipeDeleteRow>
                  ))}
                </ul>
              </section>
            )}

            {/* Slip-ups / Avoided & Blockers (single rounded card each, plain rows, hidden when empty) */}
            {daySlipUps.length > 0 && (
              <DailyLogSection
                title="Slip-ups / Avoided"
                iconType="slipUp"
                items={daySlipUps}
                onUpdate={(id, text) => handleUpdateDailyLog('slipUps', id, text)}
                onRequestDelete={(id) => handleConfirmDeleteDailyLog('slipUps', id)}
              />
            )}

            {dayBlockers.length > 0 && (
              <DailyLogSection
                title="Blockers"
                iconType="blocker"
                items={dayBlockers}
                onUpdate={(id, text) => handleUpdateDailyLog('blockers', id, text)}
                onRequestDelete={(id) => handleConfirmDeleteDailyLog('blockers', id)}
              />
            )}
          </>
        )}
      </main>

      {/* Single Floating circular + button (opens Task sheet directly; Main day view only) */}
      {activeTab === 'main' && !showCompleted && (
        <AddFabMenu onAddTask={openNewTaskSheet} />
      )}

      {/* Slide-up bottom sheet for adding & editing tasks */}
      <TaskSheet
        isOpen={isTaskSheetOpen}
        editingTask={editingTask}
        allTags={allTags}
        onClose={closeTaskSheet}
        onSubmit={handleTaskSheetSubmit}
        onSelectOtherType={handleSelectAddOption}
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
        onDelete={handleConfirmDeleteNote}
      />

      {/* Quick-add bottom sheet for Slip-up, Blocker, and Motivation line */}
      <QuickEntrySheet
        kind={quickEntryKind}
        initialValue={quickEntryKind === 'motivation' ? dayMotivation : ''}
        onClose={() => setQuickEntryKind(null)}
        onSubmit={handleQuickEntrySubmit}
      />

      {/* Add Habit sheet */}
      <AddHabitSheet
        isOpen={isAddHabitOpen}
        onClose={() => setIsAddHabitOpen(false)}
        onAdd={handleAddHabit}
      />

      {/* Habit detail sheet (longest streak + permanent delete) */}
      <HabitDetailSheet
        habit={activeHabit}
        onClose={() => setActiveHabit(null)}
        onDeletePermanent={handleDeleteHabitPermanent}
      />

      {/* Persistent bottom navigation bar */}
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setShowArchive(false);
          setShowCompleted(false);
          setSettingsSubView('root');
          setActiveTab(tab);
        }}
      />

      {/* Unified Bottom Undo Snackbar (5s window) OR Minimal Status Toast */}
      {pendingDelete ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 z-50 max-w-[calc(100vw-6.5rem)] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 flex items-center gap-3 text-xs font-medium whitespace-nowrap ${
            activeTab === 'main' && !showCompleted
              ? 'left-4 sm:left-1/2 sm:-translate-x-1/2'
              : 'left-1/2 -translate-x-1/2'
          }`}
        >
          <span className="tabular-nums">
            {pendingDelete.kind === 'batch' &&
            pendingDelete.taskIds.length + pendingDelete.noteIds.length > 1
              ? `Deleted ${pendingDelete.taskIds.length + pendingDelete.noteIds.length} items · ${pendingDelete.secondsLeft}s`
              : `Deleted · ${pendingDelete.secondsLeft}s`}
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
          className={`fixed bottom-20 z-50 max-w-[calc(100vw-6.5rem)] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] px-4 py-2 text-xs font-medium tracking-wide ${
            activeTab === 'main' && !showCompleted
              ? 'left-4 sm:left-1/2 sm:-translate-x-1/2'
              : 'left-1/2 -translate-x-1/2'
          }`}
        >
          {toastMessage}
        </div>
      ) : null}
    </div>
  );
}
