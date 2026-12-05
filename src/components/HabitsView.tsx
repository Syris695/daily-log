import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  HABIT_CATEGORIES,
  isHabitCompletedOnDate,
  SUGGESTED_HABITS,
} from '../services/habitStorage';
import { type Habit, type HabitCategory, type SuggestedHabit } from '../types';
import { getTodayDateStr } from '../utils/dateAndTime';
import { HabitRow } from './HabitRow';

interface HabitsViewProps {
  habits: Habit[];
  onToggleToday: (habit: Habit) => void;
  onOpenDetail: (habit: Habit) => void;
  onDeletePermanent: (habitId: string) => void;
  onAddSuggestedHabit: (suggestion: SuggestedHabit) => void;
  onOpenAddHabit: () => void;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  onToggleToday,
  onOpenDetail,
  onDeletePermanent,
  onAddSuggestedHabit,
  onOpenAddHabit,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<HabitCategory>('Suggested');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const todayStr = getTodayDateStr();
  const completedTodayCount = habits.filter((h) => isHabitCompletedOnDate(h, todayStr)).length;
  const isPickerVisible = habits.length === 0 || showSuggestions;

  const addedSuggestionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const h of habits) {
      if (h.suggestionId) ids.add(h.suggestionId);
    }
    return ids;
  }, [habits]);

  const addedNormalizedNames = useMemo(() => {
    const names = new Set<string>();
    for (const h of habits) {
      names.add(h.name.trim().toLowerCase());
    }
    return names;
  }, [habits]);

  const visibleSuggestions = useMemo(
    () =>
      SUGGESTED_HABITS.filter(
        (s) =>
          s.category === selectedCategory &&
          !addedSuggestionIds.has(s.id) &&
          !addedNormalizedNames.has(s.name.trim().toLowerCase())
      ),
    [selectedCategory, addedSuggestionIds, addedNormalizedNames]
  );

  return (
    <div className="space-y-6">
      {/* 1. My Habits (hidden completely if empty) */}
      {habits.length > 0 && (
        <section
          aria-label="My Habits"
          className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
                My Habits
              </h2>
              <span className="text-xs text-[#666666] dark:text-[#999999] tabular-nums">
                {completedTodayCount} of {habits.length} done today
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowSuggestions((prev) => !prev)}
              aria-expanded={isPickerVisible}
              aria-label={showSuggestions ? 'Hide suggested habits' : 'Browse suggested habits'}
              title={showSuggestions ? 'Hide suggested habits' : 'Browse suggested habits'}
              className={`min-h-[34px] min-w-[34px] rounded-xl border flex items-center justify-center active:scale-[0.96] transition-all duration-100 shrink-0 cursor-pointer ${
                showSuggestions
                  ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                  : 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF]'
              }`}
            >
              {showSuggestions ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <ul className="pb-1.5">
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                completed={isHabitCompletedOnDate(habit, todayStr)}
                variant="manage"
                onToggle={onToggleToday}
                onOpenDetail={onOpenDetail}
                onDeletePermanent={onDeletePermanent}
              />
            ))}
          </ul>
        </section>
      )}

      {/* 2. Suggested Habits (shown when empty or toggled via "+" button) */}
      {isPickerVisible && (
        <section aria-label="Suggested habits" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
              Suggested Habits
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Habit categories"
            className="flex flex-wrap items-center gap-1.5"
          >
            {HABIT_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border transition-all duration-100 whitespace-nowrap shrink-0 active:scale-[0.99] cursor-pointer ${
                    isSelected
                      ? 'border-[#000000] bg-[#000000] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]'
                      : 'border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden">
            {visibleSuggestions.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-xs text-[#666666] dark:text-[#999999]">
                  All habits in {selectedCategory} have been added to My Habits.
                </p>
              </div>
            ) : (
              <ul className="py-1.5">
                {visibleSuggestions.map((suggestion) => (
                  <li
                    key={suggestion.id}
                    className="px-4 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${suggestion.colorClass}`}
                        aria-hidden="true"
                      >
                        {suggestion.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#000000] dark:text-[#F5F5F5] truncate">
                          {suggestion.name}
                        </p>
                        <p className="text-xs text-[#666666] dark:text-[#999999] truncate">
                          {suggestion.subtitle}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddSuggestedHabit(suggestion)}
                      aria-label={`Add "${suggestion.name}" to My Habits`}
                      className="min-h-[36px] min-w-[36px] rounded-xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#000000] dark:text-[#F5F5F5] flex items-center justify-center hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.96] transition-all duration-100 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Custom habit button */}
      <button
        type="button"
        onClick={onOpenAddHabit}
        className="w-full min-h-[46px] rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] px-4 py-2.5 flex items-center justify-center gap-2 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span>Create a new habit</span>
      </button>
    </div>
  );
};
