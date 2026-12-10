import type { HabitItem } from './vault';

export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

interface HabitDay {
  habits: HabitItem[];
  habitsDate: string;
}

/** Check marks belong to one local day; progress carries over. */
export function rollOverHabits(state: HabitDay, today: string): HabitDay {
  if (state.habitsDate === today) return { habits: state.habits, habitsDate: today };
  return {
    habits: state.habits.map((habit) => ({ ...habit, doneToday: false })),
    habitsDate: today,
  };
}

export function toggleHabit(habits: HabitItem[], id: string): HabitItem[] {
  return habits.map((habit) => {
    if (habit.id !== id) return habit;
    const doneToday = !habit.doneToday;
    return {
      ...habit,
      doneToday,
      progressDays: doneToday
        ? Math.min(habit.targetDays, habit.progressDays + 1)
        : Math.max(0, habit.progressDays - 1),
    };
  });
}
