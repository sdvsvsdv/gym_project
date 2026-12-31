import type { Discipline } from '../db/types.ts';

export type GoalMix = Record<Discipline, number>;

/** Fixed order. It also breaks rounding ties, so the same input always gives the same mix. */
export const DISCIPLINES: readonly Discipline[] = ['powerlifting', 'bodybuilding', 'crossfit', 'hybrid'];

/** The largest share. Ties keep the fixed order. */
export const mainDiscipline = (mix: GoalMix): Discipline =>
  DISCIPLINES.reduce((best, key) => (mix[key] > mix[best] ? key : best));

/** Slider step. Every share stays a multiple of it. */
export const MIX_STEP = 5;

/**
 * Splits `total` between `keys` in proportion to `weights`, in whole multiples of `step`
 * (largest remainder method). The parts always add up to exactly `total`, which must
 * itself be a multiple of `step`. Equal split when every weight is zero.
 */
function distribute(weights: GoalMix, keys: readonly Discipline[], total: number, step: number) {
  const weightOf = (key: Discipline) => Math.max(0, weights[key]);
  const sum = keys.reduce((acc, key) => acc + weightOf(key), 0);
  const units = total / step;
  const parts = keys.map((key) => {
    const exact = sum > 0 ? (units * weightOf(key)) / sum : units / keys.length;
    return { key, whole: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = units - parts.reduce((acc, part) => acc + part.whole, 0);
  // Array sort is stable, so ties keep the fixed order.
  for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    part.whole += 1;
    left -= 1;
  }
  return Object.fromEntries(parts.map(({ key, whole }) => [key, whole * step])) as Partial<GoalMix>;
}

/** Sets one share and lets the others absorb the difference, keeping their ratio in `mix`. */
export function setShare(mix: GoalMix, key: Discipline, value: number): GoalMix {
  const share = Math.min(100, Math.max(0, Math.round(value / MIX_STEP) * MIX_STEP));
  const others = DISCIPLINES.filter((discipline) => discipline !== key);
  return { ...mix, ...distribute(mix, others, 100 - share, MIX_STEP), [key]: share };
}

/** Repairs a stored mix that does not add up to 100, such as one from an edited backup. */
export function normalizeMix(mix: GoalMix): GoalMix {
  const valid =
    DISCIPLINES.every((key) => mix[key] >= 0) &&
    DISCIPLINES.reduce((acc, key) => acc + mix[key], 0) === 100;
  return valid ? mix : { ...mix, ...distribute(mix, DISCIPLINES, 100, 1) };
}
