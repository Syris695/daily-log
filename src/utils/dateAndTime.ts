import {
  DATE_PATTERN,
  ID_PATTERN,
  MAX_DESCRIPTION_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_ID_LENGTH,
  MAX_NOTE_BODY_LENGTH,
  MAX_NOTE_TITLE_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TEXT_LENGTH,
  PRIORITY_OPTIONS,
  TIME_PATTERN,
  type Blocker,
  type Motivation,
  type Note,
  type PriorityLevel,
  type PriorityOption,
  type SlipUp,
  type Task,
} from '../types';

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getRelativeDateLabel(
  dateStr: string,
  todayStr: string = getTodayDateStr()
): 'Today' | 'Yesterday' | 'Tomorrow' | null {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === shiftDateStr(todayStr, -1)) return 'Yesterday';
  if (dateStr === shiftDateStr(todayStr, 1)) return 'Tomorrow';
  return null;
}

export function getMsUntilNextLocalMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    500
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

export function formatDateHeaderLabel(
  dateStr: string,
  todayStr: string = getTodayDateStr()
): string {
  return getRelativeDateLabel(dateStr, todayStr) ?? formatDisplayDate(dateStr);
}

export function formatRelativeOrShortDate(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  if (dateStr === getTodayDateStr()) return 'Today';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function calculateDuration(startTime: string, endTime: string): string {
  if (!startTime || !endTime) return '';
  if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) return '';

  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);

  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  let diff = endMins - startMins;
  if (diff < 0) {
    diff += 24 * 60;
  }

  if (diff === 0) return '0m';

  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function generateEntityId(prefix = 't'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateTaskId(): string {
  return generateEntityId('t');
}

export function normalizePriority(value: unknown): PriorityLevel | null {
  if (value === 'high' || value === 'medium' || value === 'low' || value === 'someday') {
    return value;
  }
  return null;
}

export function getPriorityOption(priority: PriorityLevel | null | undefined): PriorityOption | null {
  if (!priority) return null;
  return PRIORITY_OPTIONS.find((opt) => opt.value === priority) ?? null;
}

export function sanitizeTask(raw: Partial<Task> & { text: string }): Task {
  const rawId = typeof raw.id === 'string' ? raw.id : '';
  const safeId =
    ID_PATTERN.test(rawId) && rawId.length <= MAX_ID_LENGTH
      ? rawId
      : generateTaskId();
  const safeDate = typeof raw.date === 'string' && DATE_PATTERN.test(raw.date) ? raw.date : getTodayDateStr();
  const safeText = raw.text.trim().slice(0, MAX_TEXT_LENGTH) || 'Untitled task';
  const safeDescription =
    typeof raw.description === 'string'
      ? raw.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
      : '';
  const safePriority = normalizePriority(raw.priority);
  const safeTag = typeof raw.tag === 'string' ? raw.tag.trim().slice(0, MAX_TAG_LENGTH) : '';
  const safeStart = typeof raw.startTime === 'string' && TIME_PATTERN.test(raw.startTime) ? raw.startTime : '';
  const safeEnd = typeof raw.endTime === 'string' && TIME_PATTERN.test(raw.endTime) ? raw.endTime : '';
  const safeDuration =
    typeof raw.duration === 'string' ? raw.duration.trim().slice(0, MAX_DURATION_LENGTH) : '';

  return {
    id: safeId,
    date: safeDate,
    text: safeText,
    description: safeDescription,
    priority: safePriority,
    tag: safeTag,
    startTime: safeStart,
    endTime: safeEnd,
    duration: safeDuration,
    completed: Boolean(raw.completed),
    archived: Boolean(raw.archived),
    sortOrder: typeof raw.sortOrder === 'number' && raw.sortOrder >= 0 ? raw.sortOrder : Date.now(),
    clientUpdatedAt:
      typeof raw.clientUpdatedAt === 'number' && raw.clientUpdatedAt >= 0
        ? raw.clientUpdatedAt
        : Date.now(),
  };
}

export function sanitizeNote(raw: Partial<Note> & { title: string }): Note {
  const rawId = typeof raw.id === 'string' ? raw.id : '';
  const safeId =
    ID_PATTERN.test(rawId) && rawId.length <= MAX_ID_LENGTH
      ? rawId
      : generateEntityId('n');
  const safeDate = typeof raw.date === 'string' && DATE_PATTERN.test(raw.date) ? raw.date : getTodayDateStr();
  const safeTitle = raw.title.trim().slice(0, MAX_NOTE_TITLE_LENGTH) || 'Untitled note';
  const safeBody = typeof raw.body === 'string' ? raw.body.trim().slice(0, MAX_NOTE_BODY_LENGTH) : '';

  return {
    id: safeId,
    date: safeDate,
    title: safeTitle,
    body: safeBody,
    archived: Boolean(raw.archived),
    sortOrder: typeof raw.sortOrder === 'number' && raw.sortOrder >= 0 ? raw.sortOrder : Date.now(),
    clientUpdatedAt:
      typeof raw.clientUpdatedAt === 'number' && raw.clientUpdatedAt >= 0
        ? raw.clientUpdatedAt
        : Date.now(),
  };
}

export function sanitizeMotivation(raw: Partial<Motivation> & { date: string }): Motivation {
  const safeDate = DATE_PATTERN.test(raw.date) ? raw.date : getTodayDateStr();
  const safeText = typeof raw.text === 'string' ? raw.text.trim().slice(0, MAX_TEXT_LENGTH) : '';
  return {
    id: safeDate,
    date: safeDate,
    text: safeText,
    clientUpdatedAt:
      typeof raw.clientUpdatedAt === 'number' && raw.clientUpdatedAt >= 0
        ? raw.clientUpdatedAt
        : Date.now(),
  };
}

export function sanitizeDailyLogItem<T extends SlipUp | Blocker>(
  raw: Partial<T> & { text: string },
  prefix: 's' | 'b'
): T {
  const rawId = typeof raw.id === 'string' ? raw.id : '';
  const safeId =
    ID_PATTERN.test(rawId) && rawId.length <= MAX_ID_LENGTH
      ? rawId
      : generateEntityId(prefix);
  const safeDate = typeof raw.date === 'string' && DATE_PATTERN.test(raw.date) ? raw.date : getTodayDateStr();
  const safeText = raw.text.trim().slice(0, MAX_TEXT_LENGTH) || 'Untitled entry';

  return {
    id: safeId,
    date: safeDate,
    text: safeText,
    sortOrder: typeof raw.sortOrder === 'number' && raw.sortOrder >= 0 ? raw.sortOrder : Date.now(),
    clientUpdatedAt:
      typeof raw.clientUpdatedAt === 'number' && raw.clientUpdatedAt >= 0
        ? raw.clientUpdatedAt
        : Date.now(),
  } as T;
}

export function formatTaskTimeDisplay(task: Task): string {
  const hasRange = task.startTime && task.endTime;
  const timePart = hasRange
    ? `${task.startTime}–${task.endTime}`
    : task.startTime || (task.endTime ? `until ${task.endTime}` : '');

  if (timePart && task.duration) {
    return `${timePart} · ${task.duration}`;
  }
  return timePart || task.duration || '';
}
