import type { StretchRoutine } from '../db/types.ts';

// Turns the readable dose of a drill, such as "30 ثانية لكل جنب × 2", into something a timer can run.

export type Side = 'right' | 'left';

export interface DrillPhase {
  side?: Side;
  round: number;
  /** Missing for drills counted in reps. */
  seconds?: number;
}

export interface DrillPlan {
  /** Timed drills go through every phase. Rep drills are ticked off in one go. */
  timed: boolean;
  rounds: number;
  phases: DrillPhase[];
}

/** Time to get into position before a timed phase starts. */
export const SWITCH_SEC = 5;
const SETUP_SEC = 10;
const REP_SEC = 3;
const DEFAULT_REPS = 10;

function readSeconds(dose: string): number | undefined {
  const seconds = /(\d+)\s*(?:ثانية|ثواني)/.exec(dose);
  if (seconds) return Number(seconds[1]);
  if (dose.includes('دقيقتين')) return 120;
  const minutes = /(?:(\d+)\s*)?(?:دقيقة|دقايق)/.exec(dose);
  return minutes ? Number(minutes[1] ?? 1) * 60 : undefined;
}

/** Text without a duration counts as reps, so an unknown wording still gives a usable step. */
export function parseDose(durationOrReps: string): DrillPlan {
  const dose = durationOrReps.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const seconds = readSeconds(dose) || undefined;
  const rounds = Math.max(1, Number(/[×x]\s*(\d+)/.exec(dose)?.[1] ?? 1));
  const sides: (Side | undefined)[] = /لكل (?:جنب|ناحية)/.test(dose) ? ['right', 'left'] : [undefined];
  const phases = Array.from({ length: rounds }, (_, i) =>
    sides.map((side): DrillPhase => ({ round: i + 1, ...(side && { side }), ...(seconds && { seconds }) })),
  ).flat();
  return { timed: seconds !== undefined, rounds, phases };
}

/** Whole routine including changing sides and getting into position, to the nearest minute. */
export function estimateMinutes(drills: StretchRoutine['drills']): number {
  const total = drills.reduce((sum, { durationOrReps }) => {
    const { timed, phases } = parseDose(durationOrReps);
    const reps = Number(/\d+/.exec(durationOrReps)?.[0] ?? DEFAULT_REPS);
    const work = phases.reduce((time, { seconds }) => time + (seconds ?? reps * REP_SEC), 0);
    return sum + SETUP_SEC + work + (timed ? (phases.length - 1) * SWITCH_SEC : 0);
  }, 0);
  return Math.max(1, Math.round(total / 60));
}

export function minutesLabel(minutes: number): string {
  if (minutes === 1) return 'دقيقة';
  if (minutes === 2) return 'دقيقتين';
  return `${minutes} ${minutes <= 10 ? 'دقايق' : 'دقيقة'}`;
}
