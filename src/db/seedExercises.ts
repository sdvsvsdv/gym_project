import { BUILT_IN_EXERCISE_IDS } from './builtInExerciseIds.ts';
import { ACCESSORIES } from './exercises/accessories.ts';
import { BIG3 } from './exercises/big3.ts';
import { COMPOUNDS } from './exercises/compounds.ts';
import { CORE } from './exercises/core.ts';
import type { Exercise } from './types.ts';

/**
 * The built-in library. Ids are permanent: programs and logs point at them.
 * Import it with `import()` from anything the app loads at startup.
 */
export const SEED_EXERCISES: readonly Exercise[] = [...BIG3, ...COMPOUNDS, ...CORE, ...ACCESSORIES];

if (import.meta.env?.DEV && SEED_EXERCISES.map(({ id }) => id).join() !== BUILT_IN_EXERCISE_IDS.join()) {
  throw new Error('builtInExerciseIds.ts does not match the built-in library');
}
