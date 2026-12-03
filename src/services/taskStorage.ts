import { type Task } from '../types';
import { sanitizeTask } from '../utils/dateAndTime';

const TASKS_STORAGE_KEY = 'daylog_tasks_v1';
const TAGS_STORAGE_KEY = 'daylog_tags_v1';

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

export function saveLocalTasks(tasks: Task[]): void {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors gracefully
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

export function saveLocalTags(tags: string[]): void {
  try {
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tags));
  } catch {
    // Ignore storage quota errors gracefully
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
