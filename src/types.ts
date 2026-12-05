export type PriorityLevel = 'high' | 'medium' | 'low' | 'someday';

export interface PriorityOption {
  value: PriorityLevel;
  label: string;
  dotClass: string;
  textClass: string;
}

export const PRIORITY_OPTIONS: readonly PriorityOption[] = [
  {
    value: 'high',
    label: 'High',
    dotClass: 'bg-red-600',
    textClass: 'text-red-600 dark:text-red-500',
  },
  {
    value: 'medium',
    label: 'Medium',
    dotClass: 'bg-yellow-500',
    textClass: 'text-yellow-500 dark:text-yellow-400',
  },
  {
    value: 'low',
    label: 'Low',
    dotClass: 'bg-blue-600',
    textClass: 'text-blue-600 dark:text-blue-500',
  },
  {
    value: 'someday',
    label: 'Someday',
    dotClass: 'bg-green-600',
    textClass: 'text-green-600 dark:text-green-500',
  },
] as const;

export interface Task {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  description: string; // optional notes, "" by default
  priority: PriorityLevel | null; // optional priority, null by default
  tag: string;
  startTime: string; // HH:MM or ""
  endTime: string; // HH:MM or ""
  duration: string; // e.g. "45m", "2h", or ""
  completed: boolean;
  archived: boolean;
  sortOrder: number;
  clientUpdatedAt: number;
}

export interface Note {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  body: string;
  archived?: boolean;
  sortOrder: number;
  clientUpdatedAt: number;
}

export interface Motivation {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  text: string;
  clientUpdatedAt: number;
}

export interface SlipUp {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  sortOrder: number;
  clientUpdatedAt: number;
}

export interface Blocker {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  sortOrder: number;
  clientUpdatedAt: number;
}

export interface HabitPrevSnapshot {
  date: string; // YYYY-MM-DD when toggled done
  lastCompletedDate: string | null;
  currentStreak: number;
  longestStreak: number;
}

export interface Habit {
  id: string;
  suggestionId?: string;
  name: string;
  icon: string;
  colorClass: string;
  completedDates: string[]; // sorted unique YYYY-MM-DD
  currentStreak: number;
  longestStreak: number;
  historicalLongestStreak?: number;
  lastCompletedDate: string | null;
  prevSnapshot?: HabitPrevSnapshot | null;
  sortOrder: number;
  clientUpdatedAt: number;
}

export type HabitCategory = 'Suggested' | 'Life' | 'Health' | 'Sports' | 'Mindset';

export interface SuggestedHabit {
  id: string;
  category: HabitCategory;
  name: string;
  subtitle: string;
  icon: string;
  colorClass: string;
}

export interface HabitIconOption {
  id: string;
  emoji: string;
  label: string;
  colorClass: string;
}

export const HABIT_ICON_OPTIONS: readonly HabitIconOption[] = [
  { id: 'meditate', emoji: '🧘', label: 'Meditate', colorClass: 'bg-indigo-500/20' },
  { id: 'exercise', emoji: '💪', label: 'Exercise', colorClass: 'bg-emerald-500/20' },
  { id: 'screen', emoji: '📵', label: 'No screen', colorClass: 'bg-amber-500/20' },
  { id: 'target', emoji: '🎯', label: 'Focus', colorClass: 'bg-rose-500/20' },
  { id: 'bed', emoji: '🌙', label: 'Sleep', colorClass: 'bg-blue-500/20' },
  { id: 'rise', emoji: '☀️', label: 'Morning', colorClass: 'bg-yellow-500/25' },
  { id: 'mindful', emoji: '🙏', label: 'Mindful', colorClass: 'bg-teal-500/20' },
  { id: 'water', emoji: '💧', label: 'Hydrate', colorClass: 'bg-sky-500/20' },
  { id: 'read', emoji: '📖', label: 'Read', colorClass: 'bg-purple-500/20' },
  { id: 'quit', emoji: '🚭', label: 'Abstain', colorClass: 'bg-red-500/20' },
  { id: 'run', emoji: '🏃', label: 'Run', colorClass: 'bg-orange-500/20' },
  { id: 'eat', emoji: '🥗', label: 'Nutrition', colorClass: 'bg-lime-500/25' },
] as const;

export const MAX_TEXT_LENGTH = 500;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_NOTE_TITLE_LENGTH = 200;
export const MAX_NOTE_BODY_LENGTH = 5000;
export const MAX_HABIT_NAME_LENGTH = 100;
export const MAX_TAG_LENGTH = 40;
export const MAX_DURATION_LENGTH = 32;
export const MAX_ID_LENGTH = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^$|^([01]\d|2[0-3]):[0-5]\d$/;
