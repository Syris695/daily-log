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
import { type Task } from '../types';
import { normalizePriority, sanitizeTask } from '../utils/dateAndTime';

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

export function toFirestoreTaskCreatePayload(userId: string, rawTask: Task) {
  const task = sanitizeTask(rawTask);
  return {
    id: task.id,
    userId,
    date: task.date,
    text: task.text,
    description: task.description,
    priority: task.priority,
    tag: task.tag,
    startTime: task.startTime,
    endTime: task.endTime,
    duration: task.duration,
    completed: task.completed,
    archived: task.archived,
    sortOrder: task.sortOrder,
    clientUpdatedAt: task.clientUpdatedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function toFirestoreTaskUpdatePayload(rawTask: Task) {
  const task = sanitizeTask(rawTask);
  return {
    date: task.date,
    text: task.text,
    description: task.description,
    priority: task.priority,
    tag: task.tag,
    startTime: task.startTime,
    endTime: task.endTime,
    duration: task.duration,
    completed: task.completed,
    archived: task.archived,
    clientUpdatedAt: task.clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };
}

function docToTask(data: Record<string, unknown>): Task {
  return sanitizeTask({
    id: String(data.id ?? ''),
    date: String(data.date ?? ''),
    text: String(data.text ?? ''),
    description: typeof data.description === 'string' ? data.description : '',
    priority: normalizePriority(data.priority),
    tag: String(data.tag ?? ''),
    startTime: String(data.startTime ?? ''),
    endTime: String(data.endTime ?? ''),
    duration: String(data.duration ?? ''),
    completed: Boolean(data.completed),
    archived: Boolean(data.archived),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : Date.now(),
    clientUpdatedAt: typeof data.clientUpdatedAt === 'number' ? data.clientUpdatedAt : Date.now(),
  });
}

export async function ensureUserAnchor(userId: string): Promise<void> {
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function mergeLocalAndRemoteTasks(userId: string, localTasks: Task[]): Promise<Task[]> {
  await ensureUserAnchor(userId);

  const tasksPath = `users/${userId}/tasks`;
  const tasksQuery = query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId));

  let remoteSnap;
  try {
    remoteSnap = await getDocs(tasksQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, tasksPath);
  }

  const remoteMap = new Map<string, Task>();
  remoteSnap.forEach((docSnap) => {
    const task = docToTask(docSnap.data());
    remoteMap.set(task.id, task);
  });

  const mergedMap = new Map<string, Task>(remoteMap);
  const toCreate: Task[] = [];
  const toUpdate: Task[] = [];

  for (const rawLocal of localTasks) {
    const localTask = sanitizeTask(rawLocal);
    const remoteTask = remoteMap.get(localTask.id);
    if (!remoteTask) {
      mergedMap.set(localTask.id, localTask);
      toCreate.push(localTask);
    } else if (localTask.clientUpdatedAt > remoteTask.clientUpdatedAt) {
      const reconciled: Task = { ...localTask, sortOrder: remoteTask.sortOrder };
      mergedMap.set(localTask.id, reconciled);
      toUpdate.push(reconciled);
    }
  }

  const operations: Array<{ type: 'create' | 'update'; task: Task }> = [
    ...toCreate.map((task) => ({ type: 'create' as const, task })),
    ...toUpdate.map((task) => ({ type: 'update' as const, task })),
  ];

  for (let i = 0; i < operations.length; i += 400) {
    const slice = operations.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of slice) {
      const ref = doc(db, 'users', userId, 'tasks', op.task.id);
      if (op.type === 'create') {
        batch.set(ref, toFirestoreTaskCreatePayload(userId, op.task));
      } else {
        batch.update(ref, toFirestoreTaskUpdatePayload(op.task));
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, tasksPath);
    }
  }

  const merged = Array.from(mergedMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalTasks(merged);
  return merged;
}

export function subscribeUserTasks(
  userId: string,
  onTasks: (tasks: Task[]) => void
): Unsubscribe {
  const tasksPath = `users/${userId}/tasks`;
  const tasksQuery = query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId));

  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      const tasks: Task[] = [];
      snapshot.forEach((docSnap) => {
        tasks.push(docToTask(docSnap.data()));
      });
      tasks.sort((a, b) => a.sortOrder - b.sortOrder);
      saveLocalTasks(tasks);
      onTasks(tasks);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, tasksPath);
    }
  );
}

export async function createRemoteTask(userId: string, rawTask: Task): Promise<void> {
  const task = sanitizeTask(rawTask);
  const path = `users/${userId}/tasks/${task.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'tasks', task.id), toFirestoreTaskCreatePayload(userId, task));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleRemoteTask(
  userId: string,
  taskId: string,
  completed: boolean,
  clientUpdatedAt: number
): Promise<void> {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
      completed,
      clientUpdatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveRemoteTask(
  userId: string,
  taskId: string,
  archived: boolean,
  clientUpdatedAt: number
): Promise<void> {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
      archived,
      clientUpdatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRemoteTask(userId: string, rawTask: Task): Promise<void> {
  const task = sanitizeTask(rawTask);
  const path = `users/${userId}/tasks/${task.id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', task.id), toFirestoreTaskUpdatePayload(task));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRemoteTask(userId: string, taskId: string): Promise<void> {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function mergeImportedTasks(
  userId: string | null,
  currentTasks: Task[],
  importedRaw: unknown
): Promise<{ merged: Task[]; addedOrUpdated: number }> {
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

  const toCreate: Task[] = [];
  const toUpdate: Task[] = [];

  for (const item of validImported) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      toCreate.push(item);
    } else if (item.clientUpdatedAt > existing.clientUpdatedAt) {
      const reconciled: Task = { ...item, sortOrder: existing.sortOrder };
      map.set(item.id, reconciled);
      toUpdate.push(reconciled);
    }
  }

  const merged = Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  saveLocalTasks(merged);

  if (userId && (toCreate.length > 0 || toUpdate.length > 0)) {
    await ensureUserAnchor(userId);
    const tasksPath = `users/${userId}/tasks`;
    const operations: Array<{ type: 'create' | 'update'; task: Task }> = [
      ...toCreate.map((task) => ({ type: 'create' as const, task })),
      ...toUpdate.map((task) => ({ type: 'update' as const, task })),
    ];

    for (let i = 0; i < operations.length; i += 400) {
      const slice = operations.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of slice) {
        const ref = doc(db, 'users', userId, 'tasks', op.task.id);
        if (op.type === 'create') {
          batch.set(ref, toFirestoreTaskCreatePayload(userId, op.task));
        } else {
          batch.update(ref, toFirestoreTaskUpdatePayload(op.task));
        }
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, tasksPath);
      }
    }
  }

  return { merged, addedOrUpdated: toCreate.length + toUpdate.length };
}
