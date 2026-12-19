import {
  DATE_PATTERN,
  HABIT_ICON_OPTIONS,
  ID_PATTERN,
  MAX_HABIT_NAME_LENGTH,
  MAX_ID_LENGTH,
  type Habit,
  type HabitCategory,
  type SuggestedHabit,
} from '../types';
import { generateEntityId, getTodayDateStr, shiftDateStr } from '../utils/dateAndTime';

const HABITS_STORAGE_KEY = 'daylog_habits_v1';
const HABITS_UNSEEDED_MIGRATION_KEY = 'daylog_habits_unseeded_v1';

export const HABIT_CATEGORIES: readonly HabitCategory[] = [
  'Suggested',
  'Life',
  'Health',
  'Sports',
  'Mindset',
] as const;

export const SUGGESTED_HABITS: readonly SuggestedHabit[] = [
  // Suggested (original default set)
  {
    id: 'sug_meditate',
    category: 'Suggested',
    name: 'Meditate',
    subtitle: '10 minutes of quiet breathing',
    icon: '🧘',
    colorClass: 'bg-indigo-500/20',
  },
  {
    id: 'sug_exercise',
    category: 'Suggested',
    name: 'Exercise',
    subtitle: 'Move your body every day',
    icon: '💪',
    colorClass: 'bg-emerald-500/20',
  },
  {
    id: 'sug_screen_time',
    category: 'Suggested',
    name: 'Reduce screen time',
    subtitle: 'Less mindless scrolling',
    icon: '📵',
    colorClass: 'bg-amber-500/20',
  },
  {
    id: 'sug_no_fap',
    category: 'Suggested',
    name: 'No fap',
    subtitle: 'Stay disciplined and focused',
    icon: '🎯',
    colorClass: 'bg-rose-500/20',
  },
  {
    id: 'sug_early_bed',
    category: 'Suggested',
    name: 'Early bed',
    subtitle: 'Wind down and sleep on time',
    icon: '🌙',
    colorClass: 'bg-blue-500/20',
  },
  {
    id: 'sug_early_rise',
    category: 'Suggested',
    name: 'Early rise',
    subtitle: 'Wake up with the morning',
    icon: '☀️',
    colorClass: 'bg-yellow-500/25',
  },
  {
    id: 'sug_no_trash_talk',
    category: 'Suggested',
    name: 'No trash talk/negative talk',
    subtitle: 'Speak kindly and stay positive',
    icon: '🙏',
    colorClass: 'bg-teal-500/20',
  },

  // Life
  {
    id: 'life_read',
    category: 'Life',
    name: 'Read 10 pages',
    subtitle: 'Learn something new daily',
    icon: '📖',
    colorClass: 'bg-purple-500/20',
  },
  {
    id: 'life_tidy',
    category: 'Life',
    name: 'Tidy workspace',
    subtitle: 'Reset your desk before bed',
    icon: '🧹',
    colorClass: 'bg-slate-500/20',
  },
  {
    id: 'life_budget',
    category: 'Life',
    name: 'No impulse spending',
    subtitle: 'Pause before buying anything',
    icon: '💳',
    colorClass: 'bg-amber-500/20',
  },
  {
    id: 'life_plan',
    category: 'Life',
    name: 'Plan tomorrow',
    subtitle: 'Write top priorities tonight',
    icon: '📝',
    colorClass: 'bg-indigo-500/20',
  },

  // Health
  {
    id: 'health_water',
    category: 'Health',
    name: 'Drink water',
    subtitle: 'Stay hydrated all day',
    icon: '💧',
    colorClass: 'bg-sky-500/20',
  },
  {
    id: 'health_clean_food',
    category: 'Health',
    name: 'Eat clean meals',
    subtitle: 'Whole foods, less sugar',
    icon: '🥗',
    colorClass: 'bg-lime-500/25',
  },
  {
    id: 'health_no_nicotine',
    category: 'Health',
    name: 'No nicotine',
    subtitle: 'Keep your lungs clear',
    icon: '🚭',
    colorClass: 'bg-red-500/20',
  },
  {
    id: 'health_vitamins',
    category: 'Health',
    name: 'Take vitamins',
    subtitle: 'Daily essential nutrients',
    icon: '💊',
    colorClass: 'bg-emerald-500/20',
  },

  // Sports
  {
    id: 'sports_stretch',
    category: 'Sports',
    name: 'Stretch',
    subtitle: '10 minutes of mobility',
    icon: '🤸',
    colorClass: 'bg-teal-500/20',
  },
  {
    id: 'sports_run',
    category: 'Sports',
    name: 'Go for a run',
    subtitle: 'Cardio and fresh air',
    icon: '🏃',
    colorClass: 'bg-orange-500/20',
  },
  {
    id: 'sports_steps',
    category: 'Sports',
    name: '10,000 steps',
    subtitle: 'Keep moving through the day',
    icon: '👟',
    colorClass: 'bg-blue-500/20',
  },
  {
    id: 'sports_strength',
    category: 'Sports',
    name: 'Strength training',
    subtitle: 'Push, pull, and core work',
    icon: '🏋️',
    colorClass: 'bg-emerald-500/20',
  },

  // Mindset
  {
    id: 'mind_gratitude',
    category: 'Mindset',
    name: 'Gratitude note',
    subtitle: 'Write three good things',
    icon: '✍️',
    colorClass: 'bg-yellow-500/25',
  },
  {
    id: 'mind_deep_work',
    category: 'Mindset',
    name: 'Deep work block',
    subtitle: '60 minutes distraction-free',
    icon: '🎧',
    colorClass: 'bg-indigo-500/20',
  },
  {
    id: 'mind_journal',
    category: 'Mindset',
    name: 'Journal reflection',
    subtitle: 'Clear your head on paper',
    icon: '📓',
    colorClass: 'bg-purple-500/20',
  },
  {
    id: 'mind_breath',
    category: 'Mindset',
    name: 'Breathwork',
    subtitle: 'Reset stress in 5 minutes',
    icon: '🌬️',
    colorClass: 'bg-sky-500/20',
  },
] as const;

export function computeStreakMetrics(
  completedDates: string[],
  today: string = getTodayDateStr(),
  historicalLongest = 0
): { currentStreak: number; longestStreak: number; lastCompletedDate: string | null } {
  const uniqueSorted = Array.from(
    new Set(completedDates.filter((d) => DATE_PATTERN.test(d)))
  ).sort();

  if (uniqueSorted.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: Math.max(0, historicalLongest),
      lastCompletedDate: null,
    };
  }

  const dateSet = new Set(uniqueSorted);
  const yesterday = shiftDateStr(today, -1);

  let currentStreak = 0;
  let cursor: string | null = dateSet.has(today)
    ? today
    : dateSet.has(yesterday)
      ? yesterday
      : null;

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateStr(cursor, -1);
  }

  let maxRun = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (shiftDateStr(uniqueSorted[i - 1], 1) === uniqueSorted[i]) {
      run += 1;
      if (run > maxRun) maxRun = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(maxRun, currentStreak, historicalLongest),
    lastCompletedDate: uniqueSorted[uniqueSorted.length - 1],
  };
}

export function sanitizeHabit(raw: Partial<Habit> & { name: string }): Habit {
  const rawId = typeof raw.id === 'string' ? raw.id : '';
  const safeId =
    ID_PATTERN.test(rawId) && rawId.length <= MAX_ID_LENGTH
      ? rawId
      : generateEntityId('h');

  const safeName = raw.name.trim().slice(0, MAX_HABIT_NAME_LENGTH) || 'Untitled habit';
  const matchedOption = HABIT_ICON_OPTIONS.find((opt) => opt.emoji === raw.icon);
  const safeIcon = typeof raw.icon === 'string' && raw.icon.trim()
    ? raw.icon.trim()
    : (matchedOption?.emoji ?? HABIT_ICON_OPTIONS[0].emoji);
  const safeColorClass = typeof raw.colorClass === 'string' && raw.colorClass.trim()
    ? raw.colorClass.trim()
    : (matchedOption?.colorClass ?? HABIT_ICON_OPTIONS[0].colorClass);

  const safeLastCompleted =
    typeof raw.lastCompletedDate === 'string' && DATE_PATTERN.test(raw.lastCompletedDate)
      ? raw.lastCompletedDate
      : null;

  const rawCurrent =
    typeof raw.currentStreak === 'number' && Number.isFinite(raw.currentStreak) && raw.currentStreak >= 0
      ? Math.floor(raw.currentStreak)
      : 0;
  const rawLongest =
    typeof raw.longestStreak === 'number' && Number.isFinite(raw.longestStreak) && raw.longestStreak >= 0
      ? Math.floor(raw.longestStreak)
      : 0;

  let completedDates: string[] = Array.isArray(raw.completedDates)
    ? raw.completedDates.filter((d): d is string => typeof d === 'string' && DATE_PATTERN.test(d))
    : [];

  // Migrate legacy habits that only stored lastCompletedDate + currentStreak
  if (completedDates.length === 0 && safeLastCompleted) {
    const count = Math.max(1, rawCurrent);
    for (let i = 0; i < count; i++) {
      completedDates.push(shiftDateStr(safeLastCompleted, -i));
    }
  }

  const historicalLongest =
    typeof raw.historicalLongestStreak === 'number' && raw.historicalLongestStreak >= 0
      ? Math.floor(raw.historicalLongestStreak)
      : !Array.isArray(raw.completedDates) && rawLongest > rawCurrent
        ? rawLongest
        : 0;

  const metrics = computeStreakMetrics(completedDates, getTodayDateStr(), historicalLongest);

  return {
    id: safeId,
    ...(typeof raw.suggestionId === 'string' && raw.suggestionId ? { suggestionId: raw.suggestionId } : {}),
    name: safeName,
    icon: safeIcon,
    colorClass: safeColorClass,
    completedDates: Array.from(new Set(completedDates)).sort(),
    currentStreak: metrics.currentStreak,
    longestStreak: metrics.longestStreak,
    ...(historicalLongest > 0 ? { historicalLongestStreak: historicalLongest } : {}),
    lastCompletedDate: metrics.lastCompletedDate,
    prevSnapshot: raw.prevSnapshot ?? null,
    sortOrder: typeof raw.sortOrder === 'number' && raw.sortOrder >= 0 ? raw.sortOrder : Date.now(),
    clientUpdatedAt:
      typeof raw.clientUpdatedAt === 'number' && raw.clientUpdatedAt >= 0
        ? raw.clientUpdatedAt
        : Date.now(),
  };
}

export function isHabitCompletedOnDate(habit: Habit, dateStr: string): boolean {
  if (Array.isArray(habit.completedDates)) {
    return habit.completedDates.includes(dateStr);
  }
  return habit.lastCompletedDate === dateStr;
}

export function getEffectiveHabitStreak(habit: Habit, today: string = getTodayDateStr()): number {
  if (Array.isArray(habit.completedDates) && habit.completedDates.length > 0) {
    return computeStreakMetrics(habit.completedDates, today, habit.historicalLongestStreak ?? 0).currentStreak;
  }
  const yesterday = shiftDateStr(today, -1);
  if (habit.lastCompletedDate === today || habit.lastCompletedDate === yesterday) {
    return habit.currentStreak;
  }
  return 0;
}

export function normalizeHabitStreaksForDate(habits: Habit[], today: string = getTodayDateStr()): Habit[] {
  let changed = false;
  const updated = habits.map((habit) => {
    const metrics = computeStreakMetrics(
      habit.completedDates ?? [],
      today,
      habit.historicalLongestStreak ?? 0
    );
    if (
      habit.currentStreak !== metrics.currentStreak ||
      habit.longestStreak !== metrics.longestStreak ||
      habit.lastCompletedDate !== metrics.lastCompletedDate
    ) {
      changed = true;
      return {
        ...habit,
        currentStreak: metrics.currentStreak,
        longestStreak: metrics.longestStreak,
        lastCompletedDate: metrics.lastCompletedDate,
      };
    }
    return habit;
  });
  return changed ? updated : habits;
}

export function toggleHabitForDate(
  habit: Habit,
  targetDate: string = getTodayDateStr()
): Habit {
  const today = getTodayDateStr();
  const now = Date.now();
  const currentDates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
  const exists = currentDates.includes(targetDate);

  const nextDates = exists
    ? currentDates.filter((d) => d !== targetDate)
    : Array.from(new Set([...currentDates, targetDate])).sort();

  const metrics = computeStreakMetrics(
    nextDates,
    today,
    habit.historicalLongestStreak ?? 0
  );

  return {
    ...habit,
    completedDates: nextDates,
    currentStreak: metrics.currentStreak,
    longestStreak: metrics.longestStreak,
    lastCompletedDate: metrics.lastCompletedDate,
    prevSnapshot: null,
    clientUpdatedAt: now,
  };
}

export function toggleHabitForToday(habit: Habit, today: string = getTodayDateStr()): Habit {
  return toggleHabitForDate(habit, today);
}

export function loadLocalHabits(): Habit[] {
  try {
    const raw = localStorage.getItem(HABITS_STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(HABITS_UNSEEDED_MIGRATION_KEY, '1');
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let loaded = parsed
      .filter((item): item is Habit => Boolean(item && typeof item === 'object' && typeof item.name === 'string'))
      .map((item) => sanitizeHabit(item));

    if (localStorage.getItem(HABITS_UNSEEDED_MIGRATION_KEY) !== '1') {
      loaded = loaded.filter(
        (h) =>
          !(
            h.id.startsWith('h_seed_') &&
            h.lastCompletedDate === null &&
            h.currentStreak === 0 &&
            h.longestStreak === 0
          )
      );
      localStorage.setItem(HABITS_UNSEEDED_MIGRATION_KEY, '1');
      saveLocalHabits(loaded);
    }

    const normalized = normalizeHabitStreaksForDate(loaded);
    if (normalized !== loaded) {
      saveLocalHabits(normalized);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveLocalHabits(habits: Habit[]): boolean {
  try {
    localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(habits));
    return true;
  } catch {
    return false;
  }
}

export function mergeImportedHabits(currentHabits: Habit[], importedRaw: unknown): Habit[] {
  if (!importedRaw || typeof importedRaw !== 'object' || Array.isArray(importedRaw)) {
    return currentHabits;
  }
  const obj = importedRaw as Record<string, unknown>;
  if (!Array.isArray(obj.habits)) {
    return currentHabits;
  }

  const map = new Map(currentHabits.map((h) => [h.id, h]));
  for (const raw of obj.habits) {
    if (raw && typeof raw === 'object' && typeof (raw as Habit).name === 'string') {
      const clean = sanitizeHabit(raw as Habit);
      const existing = map.get(clean.id);
      if (!existing || clean.clientUpdatedAt > existing.clientUpdatedAt) {
        map.set(clean.id, existing ? { ...clean, sortOrder: existing.sortOrder } : clean);
      }
    }
  }

  const merged = normalizeHabitStreaksForDate(
    Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder)
  );
  saveLocalHabits(merged);
  return merged;
}
