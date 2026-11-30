export interface Task {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  tag: string;
  startTime: string; // HH:MM or ""
  endTime: string; // HH:MM or ""
  duration: string; // e.g. "45m", "2h", or ""
  completed: boolean;
  sortOrder: number;
  clientUpdatedAt: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const MAX_TEXT_LENGTH = 500;
export const MAX_TAG_LENGTH = 40;
export const MAX_DURATION_LENGTH = 32;
export const MAX_ID_LENGTH = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^$|^([01]\d|2[0-3]):[0-5]\d$/;
