import { liveQuery } from 'dexie';
import { useMemo } from 'react';
import { create } from 'zustand';
import { db } from '../../db/database.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { TrainingProgram } from '../../db/types.ts';
import { resolveTodaySchedule, trainingWeekdays, type TodaySchedule } from '../../engine/programSchedule.ts';
import { programOnDate } from '../../engine/slotLoads.ts';
import { useToday } from '../../utils/useToday.ts';
import { useAttendance } from '../dashboard/attendanceStore.ts';
import { useWorkouts } from '../workout/workoutStore.ts';

// Reading side of the programs, small enough for the first screens. Editing is in `programStore.ts`.

interface ProgramState {
  /** `unavailable`: storage is blocked or silent, so nothing can be saved. */
  status: 'loading' | 'ready' | 'unavailable';
  /** Newest first. */
  programs: readonly TrainingProgram[];
}

/** Live copy of the `programs` table. Dexie stays the source of truth. */
export const usePrograms = create<ProgramState>(() => ({ status: 'loading', programs: [] }));

const OPEN_TIMEOUT_MS = 3000;

export function watchPrograms(databaseReady: Promise<void>): void {
  const giveUp = () => usePrograms.setState({ status: 'unavailable' });
  const timer = setTimeout(giveUp, OPEN_TIMEOUT_MS);
  databaseReady.then(
    () => {
      liveQuery(() => db.programs.toArray()).subscribe({
        next: (programs) => {
          clearTimeout(timer);
          programs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          usePrograms.setState({ status: 'ready', programs });
        },
        error: giveUp,
      });
    },
    () => {
      clearTimeout(timer);
      giveUp();
    },
  );
}

export const useActiveProgram = () => usePrograms(({ programs }) => programs.find(({ isActive }) => isActive));

/** What the active program asks for today. `undefined` without one. */
export function useTodaySchedule(): TodaySchedule | undefined {
  const todayDate = useToday();
  const program = useActiveProgram();
  const attendance = useAttendance((state) => state.entries);
  const logs = useWorkouts((state) => state.logs);
  const exercises = useExercises((state) => state.exercises);
  return useMemo(() => {
    if (!program) return undefined;
    const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    return resolveTodaySchedule({ program: programOnDate(program, todayDate), attendance, logs, todayDate, exerciseMap });
  }, [program, attendance, logs, todayDate, exercises]);
}

const NO_DAYS: readonly number[] = [];

/** Weekdays of the active program, or the preferred ones without it. */
export function useTrainingWeekdays(): readonly number[] {
  const program = useActiveProgram();
  const preferredDays = useProfile((state) => state.profile?.preferredDays) ?? NO_DAYS;
  return useMemo(() => trainingWeekdays(program, preferredDays), [program, preferredDays]);
}
