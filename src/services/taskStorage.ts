import { type Task } from '../types';
import { getTodayDateStr, sanitizeTask } from '../utils/dateAndTime';

const TASKS_STORAGE_KEY = 'daylog_tasks_v1';
const TAGS_STORAGE_KEY = 'daylog_tags_v1';
const LAST_ROLLOVER_KEY = 'traker_last_rollover_date_v1';

export function loadLocalTasks(): Task[] {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Task => Boolean(item && typeof item === 'object' && typeof item.text === 'string'))
      .map((item) => sanitizeTask(item));
  } catch {
    return [];
  }
}

export function saveLocalTasks(tasks: Task[]): boolean {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalTags(): string[] {
  try {
    const raw = localStorage.getItem(TAGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
  } catch {
    return [];
  }
}

export function saveLocalTags(tags: string[]): boolean {
  try {
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tags));
    return true;
  } catch {
    return false;
  }
}

export function collectAllTags(tasks: Task[], savedTags: string[]): string[] {
  const seen = new Map<string, string>();
  for (const t of savedTags) {
    const trimmed = t.trim();
    if (trimmed) {
      seen.set(trimmed.toLowerCase(), trimmed);
    }
  }
  for (const task of tasks) {
    const trimmed = task.tag.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.set(trimmed.toLowerCase(), trimmed);
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

export function mergeImportedTasks(
  currentTasks: Task[],
  importedRaw: unknown
): { merged: Task[]; addedOrUpdated: number } {
  const candidateList: unknown[] = Array.isArray(importedRaw)
    ? importedRaw
    : importedRaw && typeof importedRaw === 'object' && Array.isArray((importedRaw as { tasks?: unknown[] }).tasks)
      ? (importedRaw as { tasks: unknown[] }).tasks
      : [];

  const validImported = candidateList
    .filter((item): item is Task => Boolean(item && typeof item === 'object' && typeof (item as Task).text === 'string'))
    .map((item) => sanitizeTask(item));

  if (validImported.length === 0 && candidateList.length === 0) {
    if (!Array.isArray(importedRaw) && !(importedRaw && typeof importedRaw === 'object' && Array.isArray((importedRaw as { tasks?: unknown[] }).tasks))) {
      throw new Error('Invalid backup format.');
    }
  }

  const map = new Map<string, Task>();
  for (const t of currentTasks) {
    map.set(t.id, t);
  }

  let addedOrUpdated = 0;

  for (const item of validImported) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      addedOrUpdated += 1;
    } else if (item.clientUpdatedAt > existing.clientUpdatedAt) {
      map.set(item.id, { ...item, sortOrder: existing.sortOrder });
      addedOrUpdated += 1;
    }
  }

  const merged = Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalTasks(merged);

  return { merged, addedOrUpdated };
}

export function rolloverIncompleteTasks(
  tasks: Task[],
  todayStr: string = getTodayDateStr()
): { tasks: Task[]; rolledOver: boolean } {
  let lastRollover: string | null = null;
  try {
    lastRollover = localStorage.getItem(LAST_ROLLOVER_KEY);
  } catch {
    // Ignore storage read errors
  }

  if (lastRollover && lastRollover >= todayStr) {
    return { tasks, rolledOver: false };
  }

  const now = Date.now();
  let changed = false;

  const nextTasks = tasks.map((task) => {
    if (!task.completed && !task.archived && task.date < todayStr) {
      changed = true;
      return {
        ...task,
        date: todayStr,
        clientUpdatedAt: now,
      };
    }
    return task;
  });

  if (changed) {
    saveLocalTasks(nextTasks);
  }

  try {
    localStorage.setItem(LAST_ROLLOVER_KEY, todayStr);
  } catch {
    // Ignore storage write errors
  }

  return { tasks: changed ? nextTasks : tasks, rolledOver: changed };
}

export interface DeleteDataSelection {
  tasks: boolean;
  notes: boolean;
  slipUps: boolean;
  blockers: boolean;
}

export function clearSelectedAppDataStorage(selection: DeleteDataSelection): boolean {
  const keys: string[] = [];
  if (selection.tasks) {
    keys.push(TASKS_STORAGE_KEY, LAST_ROLLOVER_KEY);
  }
  if (selection.notes) {
    keys.push('daylog_notes_v1');
  }
  if (selection.slipUps) {
    keys.push('daylog_slipups_v1');
  }
  if (selection.blockers) {
    keys.push('daylog_blockers_v1');
  }

  let ok = true;
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      ok = false;
    }
  }
  return ok;
}

export function clearAllAppDataStorage(): boolean {
  const keys = [
    TASKS_STORAGE_KEY,
    'daylog_notes_v1',
    'daylog_motivations_v1',
    'daylog_slipups_v1',
    'daylog_blockers_v1',
    'daylog_habits_v1',
    LAST_ROLLOVER_KEY,
  ];
  let ok = true;
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      ok = false;
    }
  }
  return ok;
}
