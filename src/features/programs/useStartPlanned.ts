import { useNavigate } from 'react-router-dom';
import { ACTIVE_WORKOUT_PATH } from '../../app/navigation.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { ProgramDay, TrainingProgram } from '../../db/types.ts';
import { startPlannedWorkout } from '../workout/workoutStore.ts';

/** Starts a day of a program and opens the session. A failure shows as the workout screens' notice. */
export function useStartPlanned() {
  const navigate = useNavigate();
  return async (program: TrainingProgram, day: ProgramDay, isCondensed: boolean): Promise<void> => {
    const exerciseMap = new Map(useExercises.getState().exercises.map((exercise) => [exercise.id, exercise]));
    const { profile } = useProfile.getState();
    if (await startPlannedWorkout(program, day, isCondensed, exerciseMap, profile?.estimated1RM, profile?.unit ?? 'kg')) {
      void navigate(ACTIVE_WORKOUT_PATH);
    }
  };
}
