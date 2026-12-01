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

// Validation constants synchronized verbatim with firebase-blueprint.json
export const MAX_TEXT_LENGTH = 500;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_NOTE_TITLE_LENGTH = 200;
export const MAX_NOTE_BODY_LENGTH = 5000;
export const MAX_TAG_LENGTH = 40;
export const MAX_DURATION_LENGTH = 32;
export const MAX_ID_LENGTH = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^$|^([01]\d|2[0-3]):[0-5]\d$/;
