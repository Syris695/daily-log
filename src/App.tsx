import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, FileText, Settings } from 'lucide-react';
import { AddFabMenu, type AddMenuOption } from './components/AddFabMenu';
import { AddHabitSheet } from './components/AddHabitSheet';
import { ArchivePanel } from './components/ArchivePanel';
import { DailyLogSection } from './components/DailyLogSection';
import { HabitDetailSheet } from './components/HabitDetailSheet';
import { HabitsView } from './components/HabitsView';
import { MotivationBanner } from './components/MotivationBanner';
import { NoteSheet } from './components/NoteSheet';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickEntrySheet, type QuickEntryKind } from './components/QuickEntrySheet';
import { SettingsSheet } from './components/SettingsSheet';
import { SwipeDeleteRow } from './components/SwipeDeleteRow';
import { TaskRow } from './components/TaskRow';
import { TaskSheet, type TaskSheetPayload } from './components/TaskSheet';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useSoundPreference } from './hooks/useSoundPreference';
import { useTheme } from './hooks/useTheme';
import {
  loadLocalHabits,
  mergeImportedHabits,
  sanitizeHabit,
  saveLocalHabits,
  toggleHabitForToday,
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
  collectAllTags,
  loadLocalTags,
  loadLocalTasks,
  mergeImportedTasks,
  saveLocalTags,
  saveLocalTasks,
} from './services/taskStorage';
import { type Blocker, type Habit, type Motivation, type Note, type SlipUp, type SuggestedHabit, type Task } from './types';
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

type AppTab = 'today' | 'habits';

type PendingDelete =
  | { kind: 'task'; item: Task; secondsLeft: number }
  | { kind: 'note'; item: Note; secondsLeft: number }
  | { kind: 'slipUp'; item: SlipUp; secondsLeft: number }
  | { kind: 'blocker'; item: Blocker; secondsLeft: number }
  | { kind: 'habit'; item: Habit; secondsLeft: number };

export default function App() {
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound } = useSoundPreference();

  const [activeTab, setActiveTab] = useState<AppTab>('today');

  // Auto-detect device's current local date on initial load only
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());

  // Local-only state for Tasks, Tags, Notes, Motivations, Slip-ups, Blockers, and Habits
  const [tasks, setTasks] = useState<Task[]>(() => loadLocalTasks());
  const [savedTags, setSavedTags] = useState<string[]>(() => loadLocalTags());
  const [notes, setNotes] = useState<Note[]>(() => loadLocalNotes());
  const [motivations, setMotivations] = useState<Motivation[]>(() => loadLocalMotivations());
  const [slipUps, setSlipUps] = useState<SlipUp[]>(() => loadLocalDailyLogItems<SlipUp>('slipUps'));
  const [blockers, setBlockers] = useState<Blocker[]>(() => loadLocalDailyLogItems<Blocker>('blockers'));
  const [habits, setHabits] = useState<Habit[]>(() => loadLocalHabits());

  // Floating + menu & sheets
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [quickEntryKind, setQuickEntryKind] = useState<QuickEntryKind | null>(null);
  const [isTaskSheetOpen, setIsTaskSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isNoteSheetOpen, setIsNoteSheetOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [isAddHabitOpen, setIsAddHabitOpen] = useState(false);
  const [activeHabit, setActiveHabit] = useState<Habit | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  // Toast & Unified 5-second Undo Delete state (single slot across Tasks, Notes, Slip-ups, Blockers, Habits)
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const pendingDeleteRef = useRef<PendingDelete | null>(null);
  pendingDeleteRef.current = pendingDelete;
  const deleteCommitTimerRef = useRef<number | null>(null);
  const deleteCountdownTimerRef = useRef<number | null>(null);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const todayStr = getTodayDateStr();
  const isToday = selectedDate === todayStr;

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
        saveLocalTasks(nextTasks);
      } else if (target.kind === 'note') {
        const nextNotes = notesRef.current.filter((item) => item.id !== target.item.id);
        setNotes(nextNotes);
        saveLocalNotes(nextNotes);
      } else if (target.kind === 'slipUp') {
        const nextSlipUps = slipUpsRef.current.filter((item) => item.id !== target.item.id);
        setSlipUps(nextSlipUps);
        saveLocalDailyLogItems('slipUps', nextSlipUps);
      } else if (target.kind === 'blocker') {
        const nextBlockers = blockersRef.current.filter((item) => item.id !== target.item.id);
        setBlockers(nextBlockers);
        saveLocalDailyLogItems('blockers', nextBlockers);
      } else if (target.kind === 'habit') {
        const nextHabits = habitsRef.current.filter((item) => item.id !== target.item.id);
        setHabits(nextHabits);
        saveLocalHabits(nextHabits);
      }
    },
    [clearDeleteTimers]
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
      } else if (pending.kind === 'habit') {
        saveLocalHabits(habitsRef.current.filter((item) => item.id !== pending.item.id));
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

  const allTags = useMemo(() => collectAllTags(tasks, savedTags), [tasks, savedTags]);

  // Active tasks for selected date (excludes archived tasks & currently pending-undo deleted task)
  const dayTasks = useMemo(() => {
    const hiddenId = pendingDelete?.kind === 'task' ? pendingDelete.item.id : null;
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

  const dayNotes = useMemo(() => {
    const hiddenId = pendingDelete?.kind === 'note' ? pendingDelete.item.id : null;
    return notes
      .filter((n) => n.date === selectedDate && n.id !== hiddenId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [notes, selectedDate, pendingDelete]);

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

  const visibleHabits = useMemo(() => {
    const hiddenId = pendingDelete?.kind === 'habit' ? pendingDelete.item.id : null;
    return habits
      .filter((h) => h.id !== hiddenId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [habits, pendingDelete]);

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
  };

  const handleArchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: true, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Archived');
  };

  const handleUnarchiveTask = (task: Task) => {
    const now = Date.now();
    const nextTasks = tasks.map((item) =>
      item.id === task.id ? { ...item, archived: false, clientUpdatedAt: now } : item
    );
    setTasks(nextTasks);
    saveLocalTasks(nextTasks);
    showToast('Restored');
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
    saveLocalMotivations(nextList);
    showToast('Saved');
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

  const handleToggleHabitToday = (habit: Habit) => {
    const currentToday = getTodayDateStr();
    const wasDoneToday = habit.lastCompletedDate === currentToday;
    const updated = toggleHabitForToday(habit, currentToday);
    const nextHabits = habits.map((h) => (h.id === habit.id ? updated : h));
    setHabits(nextHabits);
    saveLocalHabits(nextHabits);

    if (!wasDoneToday) {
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
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: null,
      sortOrder: now,
      clientUpdatedAt: now,
    });
    const nextHabits = [...habits, created];
    setHabits(nextHabits);
    saveLocalHabits(nextHabits);
    setIsAddHabitOpen(false);
    showToast('Added');
  };

  const handleAddSuggestedHabit = (suggestion: SuggestedHabit) => {
    handleAddHabit({
      suggestionId: suggestion.id,
      name: suggestion.name,
      icon: suggestion.icon,
      colorClass: suggestion.colorClass,
    });
  };

  const handleConfirmDeleteHabit = (habitId: string) => {
    const target = habitsRef.current.find((h) => h.id === habitId);
    if (!target) return;
    if (activeHabit?.id === habitId) {
      setActiveHabit(null);
    }
    schedulePendingDelete({ kind: 'habit', item: target, secondsLeft: 5 });
  };

  // ==================== FLOATING "+" MENU HANDLERS ====================

  const handleSelectAddOption = (option: AddMenuOption) => {
    setIsAddMenuOpen(false);
    if (option === 'task') {
      openNewTaskSheet();
    } else if (option === 'note') {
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
      saveLocalTags(nextTags);
      showToast('Imported');
    } catch {
      showToast('Invalid file');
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
              onClick={() => {
                setActiveTab('today');
                setShowArchive((prev) => !prev);
              }}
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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 sm:px-6 pt-5 sm:pt-8 pb-28 space-y-6">
        {/* Top Today / Habits switcher */}
        <div
          role="tablist"
          aria-label="View switcher"
          className="inline-flex rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'today'}
            onClick={() => setActiveTab('today')}
            className={`min-h-[36px] px-4 rounded-lg text-xs font-medium transition-all duration-100 active:scale-[0.99] cursor-pointer ${
              activeTab === 'today'
                ? 'bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                : 'text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5]'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'habits'}
            onClick={() => {
              setIsAddMenuOpen(false);
              setShowArchive(false);
              setActiveTab('habits');
            }}
            className={`min-h-[36px] px-4 rounded-lg text-xs font-medium transition-all duration-100 active:scale-[0.99] cursor-pointer ${
              activeTab === 'habits'
                ? 'bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                : 'text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5]'
            }`}
          >
            Habits
          </button>
        </div>

        {activeTab === 'habits' ? (
          <HabitsView
            habits={visibleHabits}
            onToggleToday={handleToggleHabitToday}
            onOpenDetail={(habit) => setActiveHabit(habit)}
            onAddSuggestedHabit={handleAddSuggestedHabit}
            onOpenAddHabit={() => setIsAddHabitOpen(true)}
          />
        ) : (
          <>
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

      {/* Single Floating circular + button with 5-option expanding mini-menu (Today view) */}
      {activeTab === 'today' && (
        <AddFabMenu
          isOpen={isAddMenuOpen}
          onToggle={() => setIsAddMenuOpen((prev) => !prev)}
          onClose={() => setIsAddMenuOpen(false)}
          onSelect={handleSelectAddOption}
        />
      )}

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

      {/* Habit detail sheet (longest streak + delete) */}
      <HabitDetailSheet
        habit={activeHabit}
        onClose={() => setActiveHabit(null)}
        onRequestDelete={handleConfirmDeleteHabit}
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

      {/* Unified Bottom Undo Snackbar (5s window) OR Minimal Status Toast */}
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
