import { type Blocker, type Motivation, type Note, type SlipUp } from '../types';
import { sanitizeDailyLogItem, sanitizeMotivation, sanitizeNote } from '../utils/dateAndTime';

const NOTES_STORAGE_KEY = 'daylog_notes_v1';
const MOTIVATIONS_STORAGE_KEY = 'daylog_motivations_v1';
const SLIPUPS_STORAGE_KEY = 'daylog_slipups_v1';
const BLOCKERS_STORAGE_KEY = 'daylog_blockers_v1';

export function loadLocalNotes(): Note[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Note => Boolean(item && typeof item === 'object' && typeof item.title === 'string'))
      .map((item) => sanitizeNote(item));
  } catch {
    return [];
  }
}

export function saveLocalNotes(notes: Note[]): boolean {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalMotivations(): Motivation[] {
  try {
    const raw = localStorage.getItem(MOTIVATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Motivation => Boolean(item && typeof item === 'object' && typeof item.date === 'string'))
      .map((item) => sanitizeMotivation(item));
  } catch {
    return [];
  }
}

export function saveLocalMotivations(motivations: Motivation[]): boolean {
  try {
    localStorage.setItem(MOTIVATIONS_STORAGE_KEY, JSON.stringify(motivations));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalDailyLogItems<T extends SlipUp | Blocker>(
  key: 'slipUps' | 'blockers'
): T[] {
  const storageKey = key === 'slipUps' ? SLIPUPS_STORAGE_KEY : BLOCKERS_STORAGE_KEY;
  const prefix = key === 'slipUps' ? 's' : 'b';
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is T => Boolean(item && typeof item === 'object' && typeof item.text === 'string'))
      .map((item) => sanitizeDailyLogItem<T>(item, prefix));
  } catch {
    return [];
  }
}

export function saveLocalDailyLogItems<T extends SlipUp | Blocker>(
  key: 'slipUps' | 'blockers',
  items: T[]
): boolean {
  const storageKey = key === 'slipUps' ? SLIPUPS_STORAGE_KEY : BLOCKERS_STORAGE_KEY;
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function mergeImportedJournalData(
  current: {
    notes: Note[];
    motivations: Motivation[];
    slipUps: SlipUp[];
    blockers: Blocker[];
  },
  importedRaw: unknown
): {
  notes: Note[];
  motivations: Motivation[];
  slipUps: SlipUp[];
  blockers: Blocker[];
} {
  if (!importedRaw || typeof importedRaw !== 'object' || Array.isArray(importedRaw)) {
    return current;
  }
  const obj = importedRaw as Record<string, unknown>;

  const nextNotesMap = new Map(current.notes.map((n) => [n.id, n]));
  if (Array.isArray(obj.notes)) {
    for (const raw of obj.notes) {
      if (raw && typeof raw === 'object' && typeof (raw as Note).title === 'string') {
        const clean = sanitizeNote(raw as Note);
        const existing = nextNotesMap.get(clean.id);
        if (!existing || clean.clientUpdatedAt > existing.clientUpdatedAt) {
          nextNotesMap.set(clean.id, existing ? { ...clean, sortOrder: existing.sortOrder } : clean);
        }
      }
    }
  }
  const nextNotes = Array.from(nextNotesMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalNotes(nextNotes);

  const nextMotivationsMap = new Map(current.motivations.map((m) => [m.date, m]));
  if (Array.isArray(obj.motivations)) {
    for (const raw of obj.motivations) {
      if (raw && typeof raw === 'object' && typeof (raw as Motivation).date === 'string') {
        const clean = sanitizeMotivation(raw as Motivation);
        const existing = nextMotivationsMap.get(clean.date);
        if (!existing || clean.clientUpdatedAt > existing.clientUpdatedAt) {
          nextMotivationsMap.set(clean.date, clean);
        }
      }
    }
  }
  const nextMotivations = Array.from(nextMotivationsMap.values());
  saveLocalMotivations(nextMotivations);

  const mergeList = <T extends SlipUp | Blocker>(
    existingList: T[],
    rawList: unknown,
    prefix: 's' | 'b',
    key: 'slipUps' | 'blockers'
  ): T[] => {
    const map = new Map(existingList.map((item) => [item.id, item]));
    if (Array.isArray(rawList)) {
      for (const raw of rawList) {
        if (raw && typeof raw === 'object' && typeof (raw as T).text === 'string') {
          const clean = sanitizeDailyLogItem<T>(raw as T, prefix);
          const existing = map.get(clean.id);
          if (!existing || clean.clientUpdatedAt > existing.clientUpdatedAt) {
            map.set(clean.id, existing ? { ...clean, sortOrder: existing.sortOrder } : clean);
          }
        }
      }
    }
    const merged = Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    saveLocalDailyLogItems(key, merged);
    return merged;
  };

  const nextSlipUps = mergeList<SlipUp>(current.slipUps, obj.slipUps, 's', 'slipUps');
  const nextBlockers = mergeList<Blocker>(current.blockers, obj.blockers, 'b', 'blockers');

  return {
    notes: nextNotes,
    motivations: nextMotivations,
    slipUps: nextSlipUps,
    blockers: nextBlockers,
  };
}
