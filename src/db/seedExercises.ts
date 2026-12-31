import { ACCESSORIES } from './exercises/accessories.ts';
import { BIG3 } from './exercises/big3.ts';
import { COMPOUNDS } from './exercises/compounds.ts';
import { CORE } from './exercises/core.ts';
import type { Exercise } from './types.ts';

/** The built-in library. Ids are permanent: programs and logs point at them. */
export const SEED_EXERCISES: readonly Exercise[] = [...BIG3, ...COMPOUNDS, ...CORE, ...ACCESSORIES];
