import { useMemo } from 'react';
import { useExercises } from '../../db/exerciseStore.ts';
import { rollingCns, sessionTotals, type RollingCns } from '../../engine/workoutMath.ts';
import { addDays } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { useWorkouts } from '../workout/workoutStore.ts';

export interface WeekLoad extends Pick<RollingCns, 'score' | 'tier'> {
  workingSets: number;
}

/**
 * Load of the last seven days. `undefined` until a workout is finished. Kept apart from the full
 * engine, which only loads with its screen.
 */
export function useWeekLoad(): WeekLoad | undefined {
  const today = useToday();
  const logs = useWorkouts((state) => state.logs);
  const exercises = useExercises((state) => state.exercises);
  return useMemo(() => {
    const finished = logs.filter(({ endedAt, date }) => endedAt !== undefined && date <= today);
    if (finished.length === 0) return undefined;
    const { score, tier } = rollingCns(finished, new Map(exercises.map((exercise) => [exercise.id, exercise])), today);
    const week = finished.filter(({ date }) => date > addDays(today, -7));
    return { score, tier, workingSets: sessionTotals(week.flatMap((log) => log.exercises)).workingSets };
  }, [today, logs, exercises]);
}
