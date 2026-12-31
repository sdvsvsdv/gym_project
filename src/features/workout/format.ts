import type { LoggedSet, WorkoutLog } from '../../db/types.ts';
import { calculateE1RM, isWorkingSet } from '../../engine/workoutMath.ts';
import { fromKg, type WeightUnit } from '../../utils/numbers.ts';

export const UNIT_LABELS: Record<WeightUnit, string> = { kg: 'كجم', lb: 'رطل' };

/** One decimal is enough on screen. The stored value keeps its precision. */
export const weightText = (kg: number, unit: WeightUnit) => String(Math.round(fromKg(kg, unit) * 10) / 10);

/** Left-to-right, such as `80×8`. Show it inside `<bdi dir="ltr">`. */
export const setText = ({ weight, reps }: Pick<LoggedSet, 'weight' | 'reps'>, unit: WeightUnit) =>
  `${weight > 0 ? weightText(weight, unit) : 'BW'}×${reps}`;

export function effortText({ rpe }: LoggedSet): string | undefined {
  return rpe === undefined ? undefined : `RPE ${rpe}`;
}

export function e1RMText({ weight, reps, isWarmup }: LoggedSet, unit: WeightUnit): string | undefined {
  const e1RM = isWarmup ? undefined : calculateE1RM(weight, reps);
  return e1RM === undefined ? undefined : weightText(e1RM, unit);
}

/** `1:04:09`, or `04:09` during the first hour. */
export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${hours}:` : ''}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

export function durationText({ startedAt, endedAt }: WorkoutLog): string | undefined {
  if (!endedAt) return undefined;
  const minutes = Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000));
  return minutes < 60 ? `${minutes} د` : `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
}

/** Number each set shows: warm-ups are `ت`, working sets count from 1. */
export function setLabels(sets: readonly LoggedSet[]): string[] {
  let working = 0;
  return sets.map(({ isWarmup }) => (isWarmup ? 'ت' : String(++working)));
}

export const workingSetsOf = (sets: readonly LoggedSet[]) => sets.filter(isWorkingSet);
