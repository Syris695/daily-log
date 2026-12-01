/**
 * DayLog Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Verifies all 12 adversarial cases from security_spec.md against the exact
 * invariants enforced in firestore.rules and client payload sanitization.
 */

export interface AuthContext {
  uid: string;
  token: {
    email_verified: boolean;
  };
}

export interface TaskPayload {
  id: string;
  userId: string;
  date: string;
  text: string;
  description?: string;
  priority?: 'high' | 'medium' | 'low' | 'someday' | null;
  tag: string;
  startTime: string;
  endTime: string;
  duration: string;
  completed: boolean;
  archived?: boolean;
  sortOrder: number;
  clientUpdatedAt: number;
  createdAt: string;
  updatedAt: string;
  [extraKey: string]: unknown;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIME_RE = /^$|^([01]\d|2[0-3]):[0-5]\d$/;
const VALID_PRIORITIES = new Set(['high', 'medium', 'low', 'someday']);

const REQUIRED_TASK_KEYS = [
  'id',
  'userId',
  'date',
  'text',
  'tag',
  'startTime',
  'endTime',
  'duration',
  'completed',
  'sortOrder',
  'clientUpdatedAt',
  'createdAt',
  'updatedAt',
] as const;

const ALLOWED_TASK_KEYS = [...REQUIRED_TASK_KEYS, 'description', 'priority', 'archived'] as const;

export function simulateTaskCreateRule(params: {
  auth: AuthContext | null;
  pathUserId: string;
  pathTaskId: string;
  parentUserDocExists: boolean;
  requestTime: string;
  data: Record<string, unknown>;
}): 'ALLOW' | 'PERMISSION_DENIED' {
  const { auth, pathUserId, pathTaskId, parentUserDocExists, requestTime, data } = params;

  if (!auth || auth.token.email_verified !== true) return 'PERMISSION_DENIED';
  if (!VALID_ID_RE.test(pathUserId) || pathUserId.length > 128) return 'PERMISSION_DENIED';
  if (!VALID_ID_RE.test(pathTaskId) || pathTaskId.length > 128) return 'PERMISSION_DENIED';
  if (auth.uid !== pathUserId) return 'PERMISSION_DENIED';

  const keys = Object.keys(data);
  const hasAll = REQUIRED_TASK_KEYS.every((k) => keys.includes(k));
  const hasOnly = keys.every((k) => (ALLOWED_TASK_KEYS as readonly string[]).includes(k));
  if (!hasAll || !hasOnly) return 'PERMISSION_DENIED';

  if (data.id !== pathTaskId || typeof data.id !== 'string' || !VALID_ID_RE.test(data.id)) {
    return 'PERMISSION_DENIED';
  }
  if (data.userId !== pathUserId || data.userId !== auth.uid) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.date !== 'string' || data.date.length !== 10 || !VALID_DATE_RE.test(data.date)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.text !== 'string' || data.text.length < 1 || data.text.length > 500) {
    return 'PERMISSION_DENIED';
  }
  if ('description' in data && (typeof data.description !== 'string' || data.description.length > 2000)) {
    return 'PERMISSION_DENIED';
  }
  if (
    'priority' in data &&
    data.priority !== null &&
    (typeof data.priority !== 'string' || !VALID_PRIORITIES.has(data.priority))
  ) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.tag !== 'string' || data.tag.length > 40) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.startTime !== 'string' || !VALID_TIME_RE.test(data.startTime)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.endTime !== 'string' || !VALID_TIME_RE.test(data.endTime)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.duration !== 'string' || data.duration.length > 32) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.completed !== 'boolean') return 'PERMISSION_DENIED';
  if ('archived' in data && typeof data.archived !== 'boolean') return 'PERMISSION_DENIED';
  if (typeof data.sortOrder !== 'number' || data.sortOrder < 0) return 'PERMISSION_DENIED';
  if (typeof data.clientUpdatedAt !== 'number' || data.clientUpdatedAt < 0) return 'PERMISSION_DENIED';
  if (data.createdAt !== requestTime || data.updatedAt !== requestTime) return 'PERMISSION_DENIED';
  if (!parentUserDocExists) return 'PERMISSION_DENIED';

  return 'ALLOW';
}

export function runDirtyDozenAssertions(): { passed: number; failed: number } {
  const now = '2026-11-30T10:00:00Z';
  const validPayload: TaskPayload = {
    id: 'task_1',
    userId: 'u1',
    date: '2026-11-30',
    text: 'Write daily notes',
    description: 'Summarize focus blocks',
    priority: 'medium',
    tag: 'Writing',
    startTime: '09:00',
    endTime: '09:45',
    duration: '45m',
    completed: false,
    sortOrder: 1732960800000,
    clientUpdatedAt: 1732960800000,
    createdAt: now,
    updatedAt: now,
  };

  const cases: Array<{ name: string; result: 'ALLOW' | 'PERMISSION_DENIED'; expected: 'ALLOW' | 'PERMISSION_DENIED' }> = [
    {
      name: '01. Unauthenticated Task Create',
      result: simulateTaskCreateRule({ auth: null, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: validPayload }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '02. Unverified Email Spoof',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: false } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: validPayload }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '03. Cross-User Write Attempt',
      result: simulateTaskCreateRule({ auth: { uid: 'attacker', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: validPayload }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '04. Identity Spoofing on Create',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, userId: 'victim' } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '05. Path-ID Mismatch',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, id: 'task_2' } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '06. Orphaned Task Write (Missing Parent)',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: false, requestTime: now, data: validPayload }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '07. Shadow Field Injection',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, isAdmin: true } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '08. Path Variable Resource Poisoning',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'bad$id!', parentUserDocExists: true, requestTime: now, data: { ...validPayload, id: 'bad$id!' } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '09. Oversized Text Payload',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, text: 'x'.repeat(501) } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '10. Invalid Date Format Injection',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, date: '2026/11/30' } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '11. Client Timestamp Forgery',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: { ...validPayload, createdAt: '1999-01-01T00:00:00Z' } }),
      expected: 'PERMISSION_DENIED',
    },
    {
      name: '12. Valid Authenticated Create',
      result: simulateTaskCreateRule({ auth: { uid: 'u1', token: { email_verified: true } }, pathUserId: 'u1', pathTaskId: 'task_1', parentUserDocExists: true, requestTime: now, data: validPayload }),
      expected: 'ALLOW',
    },
  ];

  let passed = 0;
  let failed = 0;
  for (const c of cases) {
    if (c.result === c.expected) {
      passed += 1;
    } else {
      failed += 1;
      throw new Error(`Security assertion failed for ${c.name}: expected ${c.expected}, got ${c.result}`);
    }
  }
  return { passed, failed };
}
