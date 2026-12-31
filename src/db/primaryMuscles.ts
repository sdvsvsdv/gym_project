import type { MuscleGroup, MuscleWeight } from './types.ts';

/** Builds `Exercise.primaryMuscles`: every muscle trained at factor 0.5 or more. */
export function derivePrimaryMuscles(muscleWeights: readonly MuscleWeight[]): MuscleGroup[] {
  return muscleWeights.filter(({ factor }) => factor >= 0.5).map(({ muscle }) => muscle);
}
