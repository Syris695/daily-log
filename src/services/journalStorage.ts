import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { type Blocker, type Motivation, type Note, type SlipUp } from '../types';
import { sanitizeDailyLogItem, sanitizeMotivation, sanitizeNote } from '../utils/dateAndTime';
import { ensureUserAnchor } from './taskStorage';

const NOTES_STORAGE_KEY = 'daylog_notes_v1';
const MOTIVATIONS_STORAGE_KEY = 'daylog_motivations_v1';
const SLIPUPS_STORAGE_KEY = 'daylog_slipups_v1';
const BLOCKERS_STORAGE_KEY = 'daylog_blockers_v1';

// ==================== LOCAL STORAGE HELPERS ====================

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

export function saveLocalNotes(notes: Note[]): void {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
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

export function saveLocalMotivations(motivations: Motivation[]): void {
  try {
    localStorage.setItem(MOTIVATIONS_STORAGE_KEY, JSON.stringify(motivations));
  } catch {
    // Ignore storage quota errors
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
): void {
  const storageKey = key === 'slipUps' ? SLIPUPS_STORAGE_KEY : BLOCKERS_STORAGE_KEY;
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

// ==================== NOTES FIRESTORE SYNC ====================

function toFirestoreNoteCreate(userId: string, raw: Note) {
  const note = sanitizeNote(raw);
  return {
    id: note.id,
    userId,
    date: note.date,
    title: note.title,
    body: note.body,
    sortOrder: note.sortOrder,
    clientUpdatedAt: note.clientUpdatedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function toFirestoreNoteUpdate(raw: Note) {
  const note = sanitizeNote(raw);
  return {
    date: note.date,
    title: note.title,
    body: note.body,
    clientUpdatedAt: note.clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };
}

function docToNote(data: Record<string, unknown>): Note {
  return sanitizeNote({
    id: String(data.id ?? ''),
    date: String(data.date ?? ''),
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : Date.now(),
    clientUpdatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : Date.now(),
  });
}

export async function mergeLocalAndRemoteNotes(userId: string, localNotes: Note[]): Promise<Note[]> {
  await ensureUserAnchor(userId);
  const path = `users/${userId}/notes`;
  const q = query(collection(db, 'users', userId, 'notes'), where('userId', '==', userId));

  let remoteSnap;
  try {
    remoteSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const remoteMap = new Map<string, Note>();
  remoteSnap.forEach((docSnap) => {
    const note = docToNote(docSnap.data());
    remoteMap.set(note.id, note);
  });

  const mergedMap = new Map<string, Note>(remoteMap);
  const toCreate: Note[] = [];
  const toUpdate: Note[] = [];

  for (const rawLocal of localNotes) {
    const localNote = sanitizeNote(rawLocal);
    const remoteNote = remoteMap.get(localNote.id);
    if (!remoteNote) {
      mergedMap.set(localNote.id, localNote);
      toCreate.push(localNote);
    } else if (localNote.clientUpdatedAt > remoteNote.clientUpdatedAt) {
      const reconciled = { ...localNote, sortOrder: remoteNote.sortOrder };
      mergedMap.set(localNote.id, reconciled);
      toUpdate.push(reconciled);
    }
  }

  const ops = [
    ...toCreate.map((note) => ({ type: 'create' as const, note })),
    ...toUpdate.map((note) => ({ type: 'update' as const, note })),
  ];

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db, 'users', userId, 'notes', op.note.id);
      if (op.type === 'create') {
        batch.set(ref, toFirestoreNoteCreate(userId, op.note));
      } else {
        batch.update(ref, toFirestoreNoteUpdate(op.note));
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const merged = Array.from(mergedMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalNotes(merged);
  return merged;
}

export function subscribeUserNotes(userId: string, onNotes: (notes: Note[]) => void): Unsubscribe {
  const path = `users/${userId}/notes`;
  const q = query(collection(db, 'users', userId, 'notes'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Note[] = [];
      snapshot.forEach((docSnap) => list.push(docToNote(docSnap.data())));
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      saveLocalNotes(list);
      onNotes(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createRemoteNote(userId: string, raw: Note): Promise<void> {
  const note = sanitizeNote(raw);
  const path = `users/${userId}/notes/${note.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'notes', note.id), toFirestoreNoteCreate(userId, note));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRemoteNote(userId: string, raw: Note): Promise<void> {
  const note = sanitizeNote(raw);
  const path = `users/${userId}/notes/${note.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', note.id), toFirestoreNoteUpdate(note));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRemoteNote(userId: string, noteId: string): Promise<void> {
  const path = `users/${userId}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== MOTIVATIONS FIRESTORE SYNC ====================

function docToMotivation(data: Record<string, unknown>): Motivation {
  return sanitizeMotivation({
    date: String(data.date ?? data.id ?? ''),
    text: String(data.text ?? ''),
    clientUpdatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : Date.now(),
  });
}

export async function mergeLocalAndRemoteMotivations(
  userId: string,
  localList: Motivation[]
): Promise<Motivation[]> {
  await ensureUserAnchor(userId);
  const path = `users/${userId}/motivations`;
  const q = query(collection(db, 'users', userId, 'motivations'), where('userId', '==', userId));

  let remoteSnap;
  try {
    remoteSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const remoteMap = new Map<string, Motivation>();
  remoteSnap.forEach((docSnap) => {
    const m = docToMotivation(docSnap.data());
    remoteMap.set(m.date, m);
  });

  const mergedMap = new Map<string, Motivation>(remoteMap);
  const toCreate: Motivation[] = [];
  const toUpdate: Motivation[] = [];

  for (const rawLocal of localList) {
    const localItem = sanitizeMotivation(rawLocal);
    const remoteItem = remoteMap.get(localItem.date);
    if (!remoteItem) {
      mergedMap.set(localItem.date, localItem);
      toCreate.push(localItem);
    } else if (localItem.clientUpdatedAt > remoteItem.clientUpdatedAt) {
      mergedMap.set(localItem.date, localItem);
      toUpdate.push(localItem);
    }
  }

  const ops = [
    ...toCreate.map((item) => ({ type: 'create' as const, item })),
    ...toUpdate.map((item) => ({ type: 'update' as const, item })),
  ];

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db, 'users', userId, 'motivations', op.item.date);
      if (op.type === 'create') {
        batch.set(ref, {
          id: op.item.date,
          userId,
          date: op.item.date,
          text: op.item.text,
          clientUpdatedAt: op.item.clientUpdatedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(ref, {
          text: op.item.text,
          clientUpdatedAt: op.item.clientUpdatedAt,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const merged = Array.from(mergedMap.values());
  saveLocalMotivations(merged);
  return merged;
}

export function subscribeUserMotivations(
  userId: string,
  onMotivations: (list: Motivation[]) => void
): Unsubscribe {
  const path = `users/${userId}/motivations`;
  const q = query(collection(db, 'users', userId, 'motivations'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Motivation[] = [];
      snapshot.forEach((docSnap) => list.push(docToMotivation(docSnap.data())));
      saveLocalMotivations(list);
      onMotivations(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertRemoteMotivation(userId: string, raw: Motivation): Promise<void> {
  const item = sanitizeMotivation(raw);
  const path = `users/${userId}/motivations/${item.date}`;
  const ref = doc(db, 'users', userId, 'motivations', item.date);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        text: item.text,
        clientUpdatedAt: item.clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: item.date,
        userId,
        date: item.date,
        text: item.text,
        clientUpdatedAt: item.clientUpdatedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== SLIP-UPS & BLOCKERS FIRESTORE SYNC ====================

function docToDailyLogItem<T extends SlipUp | Blocker>(
  data: Record<string, unknown>,
  prefix: 's' | 'b'
): T {
  return sanitizeDailyLogItem<T>(
    {
      id: String(data.id ?? ''),
      date: String(data.date ?? ''),
      text: String(data.text ?? ''),
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : Date.now(),
      clientUpdatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : Date.now(),
    } as Partial<T> & { text: string },
    prefix
  );
}

export async function mergeLocalAndRemoteDailyLog<T extends SlipUp | Blocker>(
  userId: string,
  collectionName: 'slipUps' | 'blockers',
  localItems: T[]
): Promise<T[]> {
  await ensureUserAnchor(userId);
  const prefix = collectionName === 'slipUps' ? 's' : 'b';
  const path = `users/${userId}/${collectionName}`;
  const q = query(collection(db, 'users', userId, collectionName), where('userId', '==', userId));

  let remoteSnap;
  try {
    remoteSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const remoteMap = new Map<string, T>();
  remoteSnap.forEach((docSnap) => {
    const item = docToDailyLogItem<T>(docSnap.data(), prefix);
    remoteMap.set(item.id, item);
  });

  const mergedMap = new Map<string, T>(remoteMap);
  const toCreate: T[] = [];
  const toUpdate: T[] = [];

  for (const rawLocal of localItems) {
    const localItem = sanitizeDailyLogItem<T>(rawLocal, prefix);
    const remoteItem = remoteMap.get(localItem.id);
    if (!remoteItem) {
      mergedMap.set(localItem.id, localItem);
      toCreate.push(localItem);
    } else if (localItem.clientUpdatedAt > remoteItem.clientUpdatedAt) {
      const reconciled = { ...localItem, sortOrder: remoteItem.sortOrder };
      mergedMap.set(localItem.id, reconciled);
      toUpdate.push(reconciled);
    }
  }

  const ops = [
    ...toCreate.map((item) => ({ type: 'create' as const, item })),
    ...toUpdate.map((item) => ({ type: 'update' as const, item })),
  ];

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db, 'users', userId, collectionName, op.item.id);
      if (op.type === 'create') {
        batch.set(ref, {
          id: op.item.id,
          userId,
          date: op.item.date,
          text: op.item.text,
          sortOrder: op.item.sortOrder,
          clientUpdatedAt: op.item.clientUpdatedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(ref, {
          date: op.item.date,
          text: op.item.text,
          clientUpdatedAt: op.item.clientUpdatedAt,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const merged = Array.from(mergedMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalDailyLogItems(collectionName, merged);
  return merged;
}

export function subscribeUserDailyLog<T extends SlipUp | Blocker>(
  userId: string,
  collectionName: 'slipUps' | 'blockers',
  onItems: (items: T[]) => void
): Unsubscribe {
  const prefix = collectionName === 'slipUps' ? 's' : 'b';
  const path = `users/${userId}/${collectionName}`;
  const q = query(collection(db, 'users', userId, collectionName), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: T[] = [];
      snapshot.forEach((docSnap) => list.push(docToDailyLogItem<T>(docSnap.data(), prefix)));
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      saveLocalDailyLogItems(collectionName, list);
      onItems(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createRemoteDailyLogItem<T extends SlipUp | Blocker>(
  userId: string,
  collectionName: 'slipUps' | 'blockers',
  raw: T
): Promise<void> {
  const prefix = collectionName === 'slipUps' ? 's' : 'b';
  const item = sanitizeDailyLogItem<T>(raw, prefix);
  const path = `users/${userId}/${collectionName}/${item.id}`;
  try {
    await setDoc(doc(db, 'users', userId, collectionName, item.id), {
      id: item.id,
      userId,
      date: item.date,
      text: item.text,
      sortOrder: item.sortOrder,
      clientUpdatedAt: item.clientUpdatedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRemoteDailyLogItem<T extends SlipUp | Blocker>(
  userId: string,
  collectionName: 'slipUps' | 'blockers',
  raw: T
): Promise<void> {
  const prefix = collectionName === 'slipUps' ? 's' : 'b';
  const item = sanitizeDailyLogItem<T>(raw, prefix);
  const path = `users/${userId}/${collectionName}/${item.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, collectionName, item.id), {
      date: item.date,
      text: item.text,
      clientUpdatedAt: item.clientUpdatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRemoteDailyLogItem(
  userId: string,
  collectionName: 'slipUps' | 'blockers',
  entryId: string
): Promise<void> {
  const path = `users/${userId}/${collectionName}/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, collectionName, entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== IMPORT HELPER FOR JOURNAL DATA ====================

export async function mergeImportedJournalData(
  userId: string | null,
  current: {
    notes: Note[];
    motivations: Motivation[];
    slipUps: SlipUp[];
    blockers: Blocker[];
  },
  importedRaw: unknown
): Promise<{
  notes: Note[];
  motivations: Motivation[];
  slipUps: SlipUp[];
  blockers: Blocker[];
}> {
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

  if (userId) {
    await Promise.all([
      mergeLocalAndRemoteNotes(userId, nextNotes),
      mergeLocalAndRemoteMotivations(userId, nextMotivations),
      mergeLocalAndRemoteDailyLog(userId, 'slipUps', nextSlipUps),
      mergeLocalAndRemoteDailyLog(userId, 'blockers', nextBlockers),
    ]);
  }

  return {
    notes: nextNotes,
    motivations: nextMotivations,
    slipUps: nextSlipUps,
    blockers: nextBlockers,
  };
}
