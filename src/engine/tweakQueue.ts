import type { Exercise, ISODate, LoggedExercise, LoggedSet, TweakExperiment, TweakPerfTag } from '../db/types.ts';
import { normalizeText } from '../utils/text.ts';
import { describeSetting, knobsOf, type TweakKnob, type TweakOption } from './tweakCatalog.ts';
import { isWorkingSet, topE1RM } from './workoutMath.ts';

// Guided test queue of the Technique Tweaks Lab (TRAINING_RULES.md section 6). Everything is derived
// from the saved experiments, so the queue picks up where it stopped in any later session.

export const testedValue = ({ knobs, changedVariable }: TweakExperiment): string => knobs[changedVariable] ?? '';

/** Newest first. Rows of one day are told apart by the time they were logged. */
export const newestFirst = (a: TweakExperiment, b: TweakExperiment): number =>
  b.date.localeCompare(a.date) || (b.loggedAt ?? '').localeCompare(a.loggedAt ?? '');

export interface TriedValue extends TweakOption {
  /** Every test of this value, newest first. Never empty. */
  experiments: readonly TweakExperiment[];
}

export interface LastTested {
  date: ISODate;
  /** What was tested that day, newest first, one entry per value. */
  entries: { labelAr: string; comfortScore: TweakExperiment['comfortScore'] }[];
}

export interface KnobState {
  knob: TweakKnob;
  /** `pending` still has something to test. The other three are passed over by the queue. */
  status: 'pending' | 'done' | 'locked' | 'skipped';
  /** Catalogue order, then the user's own values. */
  tried: readonly TriedValue[];
  remaining: readonly TweakOption[];
  /** `فاضل 2 من 5` */
  remainingSummary: string;
  lastTested?: LastTested;
  sweetSpot?: TweakExperiment;
  best?: BestTry;
}

export interface TweakQueue {
  knobs: readonly KnobState[];
  /** What to test now. `undefined` once every knob is finished, locked or skipped. */
  active?: KnobState;
  /** Tested most recently and complete, but nothing chosen from it yet. */
  awaitingChoice?: KnobState;
}

// --- Best try ---

const TAG_POINTS: Record<TweakPerfTag, number> = {
  more_stable: 0.5,
  stronger: 0.5,
  deeper: 0.5,
  less_strain: 0.5,
  uncomfortable: -1.5,
};

/** Each older test of the same value counts for this share of the one after it. */
const OLDER_WEIGHT = 0.6;
/** Below this comfort nothing is worth recommending. */
const MIN_COMFORT = 3;

const points = ({ comfortScore, perfTags }: TweakExperiment) =>
  comfortScore + (perfTags ?? []).reduce((sum, tag) => sum + TAG_POINTS[tag], 0);

/** Comfort plus what the user felt, averaged over repeated tests with recent ones counting more. */
export function scoreTried({ experiments }: Pick<TriedValue, 'experiments'>): number {
  let total = 0;
  let weights = 0;
  experiments.forEach((experiment, age) => {
    const weight = OLDER_WEIGHT ** age;
    total += points(experiment) * weight;
    weights += weight;
  });
  return total / weights;
}

export interface BestTry {
  value: string;
  labelAr: string;
  /** Comfortable in two tests or more, which is when locking it is suggested. */
  readyToLock: boolean;
}

/** A hint only: the user decides what to lock. Needs two values to compare. */
export function findBestTry(tried: readonly TriedValue[]): BestTry | undefined {
  if (tried.length < 2) return undefined;
  const [top] = tried
    .filter(({ experiments }) => experiments[0]!.comfortScore >= MIN_COMFORT)
    .map((entry) => ({ entry, score: scoreTried(entry) }))
    .sort((a, b) => b.score - a.score || newestFirst(a.entry.experiments[0]!, b.entry.experiments[0]!));
  if (!top) return undefined;
  const { value, labelAr, experiments } = top.entry;
  return {
    value,
    labelAr,
    readyToLock: experiments.length >= 2 && experiments.slice(0, 2).every(({ comfortScore }) => comfortScore >= 4),
  };
}

// --- Queue ---

function groupByValue(knob: TweakKnob, rows: readonly TweakExperiment[]): TriedValue[] {
  const groups = new Map<string, TweakExperiment[]>();
  for (const row of rows) {
    const value = testedValue(row);
    groups.set(value, [...(groups.get(value) ?? []), row]);
  }
  const known = knob.options.flatMap((option) => {
    const experiments = groups.get(option.value);
    return experiments ? [{ ...option, experiments }] : [];
  });
  const custom = [...groups]
    .filter(([value]) => !knob.options.some((option) => option.value === value))
    .map(([value, experiments]) => ({ value, labelAr: value, experiments }));
  return [...known, ...custom];
}

function lastTestedOf(tried: readonly TriedValue[]): LastTested | undefined {
  const latest = tried
    .map(({ labelAr, experiments }) => ({ labelAr, row: experiments[0]! }))
    .sort((a, b) => newestFirst(a.row, b.row));
  const date = latest[0]?.row.date;
  if (date === undefined) return undefined;
  return {
    date,
    entries: latest
      .filter(({ row }) => row.date === date)
      .map(({ labelAr, row }) => ({ labelAr, comfortScore: row.comfortScore })),
  };
}

function knobState(knob: TweakKnob, rows: readonly TweakExperiment[], isSkipped: boolean): KnobState {
  const tried = groupByValue(knob, rows);
  const remaining = knob.options.filter(({ value }) => !tried.some((entry) => entry.value === value));
  const sweetSpot = rows.find(({ isSweetSpot }) => isSweetSpot);
  const lastTested = lastTestedOf(tried);
  const best = findBestTry(tried);
  return {
    knob,
    status: sweetSpot ? 'locked' : remaining.length === 0 ? 'done' : isSkipped ? 'skipped' : 'pending',
    tried,
    remaining,
    remainingSummary: `فاضل ${remaining.length} من ${knob.options.length}`,
    ...(lastTested && { lastTested }),
    ...(sweetSpot && { sweetSpot }),
    ...(best && { best }),
  };
}

/** `experiments` may hold rows of other exercises: they are ignored. */
export function buildTweakQueue(
  exercise: Exercise,
  experiments: readonly TweakExperiment[],
  skippedKeys: readonly string[] = [],
): TweakQueue {
  const rows = experiments.filter(({ exerciseId }) => exerciseId === exercise.id).sort(newestFirst);
  const knobs = knobsOf(exercise).map((knob) =>
    knobState(knob, rows.filter(({ changedVariable }) => changedVariable === knob.key), skippedKeys.includes(knob.key)),
  );
  const active = knobs.find(({ status }) => status === 'pending');
  const latest = knobs.find(({ knob }) => knob.key === rows[0]?.changedVariable);
  return {
    knobs,
    ...(active && { active }),
    ...(latest?.status === 'done' && { awaitingChoice: latest }),
  };
}

/** What the queue moves on to after a knob: the next unfinished one, wrapping round to earlier ones. */
export function nextKnobAfter({ knobs }: TweakQueue, key: string): KnobState | undefined {
  const index = knobs.findIndex(({ knob }) => knob.key === key);
  return [...knobs.slice(index + 1), ...knobs.slice(0, Math.max(index, 0))].find(({ status }) => status === 'pending');
}

/** Knob left half tested if `key` is tested now. Changing two things at once hides which one helped. */
export function interruptedKnob({ active }: TweakQueue, key: string): KnobState | undefined {
  return active && active.knob.key !== key && active.tried.length > 0 ? active : undefined;
}

/** Typing the name of a listed option picks that option, so it is not left waiting in the queue. */
export function valueFromText(knob: TweakKnob, typed: string): string {
  const wanted = normalizeText(typed);
  return knob.options.find(({ labelAr }) => normalizeText(labelAr) === wanted)?.value ?? typed.trim();
}

// --- Sweet spots ---

/** Rows that must give up their star when `chosen` becomes the sweet spot. Same exercise and knob only. */
export function rowsToUnlock(
  rows: readonly TweakExperiment[],
  chosen: Pick<TweakExperiment, 'id' | 'exerciseId' | 'changedVariable'>,
): TweakExperiment[] {
  return rows
    .filter(
      ({ id, exerciseId, changedVariable, isSweetSpot }) =>
        isSweetSpot &&
        id !== chosen.id &&
        exerciseId === chosen.exerciseId &&
        changedVariable === chosen.changedVariable,
    )
    .map((row) => ({ ...row, isSweetSpot: false }));
}

/** Knob key → winning value, as stored on a logged exercise. Empty when nothing is locked. */
export function buildSweetSpotSnapshot(
  experiments: readonly TweakExperiment[],
  exerciseId: string,
): Record<string, string> {
  return Object.fromEntries(
    experiments
      .filter((row) => row.isSweetSpot && row.exerciseId === exerciseId && testedValue(row) !== '')
      .map((row) => [row.changedVariable, testedValue(row)]),
  );
}

/** Puts a snapshot on a logged exercise, replacing any earlier one. An empty snapshot leaves no field. */
export function withTweaksSnapshot(
  { activeTweaksSnapshot: _, ...logged }: LoggedExercise,
  snapshot: Record<string, string>,
): LoggedExercise {
  return Object.keys(snapshot).length > 0 ? { ...logged, activeTweaksSnapshot: snapshot } : logged;
}

/** Whether an exercise was set up differently from last time. A first session has nothing to differ from. */
export function changedSetup(logged: LoggedExercise, previous: LoggedExercise | undefined): boolean {
  if (!previous) return false;
  const now = logged.activeTweaksSnapshot ?? {};
  const before = previous.activeTweaksSnapshot ?? {};
  return [...new Set([...Object.keys(now), ...Object.keys(before)])].some((key) => now[key] !== before[key]);
}

/** Readable settings of a snapshot, in queue order. */
export function describeSnapshot(
  exercise: Exercise | undefined,
  snapshot: Readonly<Record<string, string>> | undefined,
): { key: string; knobAr: string; valueAr: string }[] {
  const order = exercise ? knobsOf(exercise).map(({ key }) => key) : [];
  const position = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return Object.entries(snapshot ?? {})
    .sort(([a], [b]) => position(a) - position(b))
    .map(([key, value]) => ({ key, ...describeSetting(exercise, key, value) }));
}

/** Numbers of the sets done since the previous test, so two tests in one session do not share sets. */
export function testedPerformance(
  sets: readonly LoggedSet[],
  since: string | undefined,
): Pick<TweakExperiment, 'bestE1RM' | 'avgRpe'> {
  const fresh = sets.filter((set) => isWorkingSet(set) && (since === undefined || set.completedAt! > since));
  const bestE1RM = topE1RM(fresh);
  const rpes = fresh.flatMap(({ rpe }) => rpe ?? []);
  return {
    ...(bestE1RM !== undefined && { bestE1RM }),
    ...(rpes.length > 0 && { avgRpe: Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 }),
  };
}
