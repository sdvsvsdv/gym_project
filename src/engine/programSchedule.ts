import type {
  AttendanceEntry,
  Exercise,
  ISODate,
  ProgramDay,
  ProgramExerciseSlot,
  TrainingProgram,
  WorkoutLog,
} from '../db/types.ts';
import { addDays, toISODate, weekdayOf } from '../utils/dates.ts';

// Which day of the active program is due, and what a missed day does to the rest
// (TRAINING_RULES.md section 2). Kept apart from the generator, because the first screens need it.

type ExerciseMap = ReadonlyMap<string, Pick<Exercise, 'isCompound' | 'big3Family' | 'cnsCost'>>;

// --- Targets of a slot ---

const MAX_SETS = 20;

/** Rows a slot asks for: its sets, plus the back-offs after a top set. */
export function plannedSets({ targetSets, backoffSets = 0 }: ProgramExerciseSlot): number {
  const sets = Math.floor(targetSets + backoffSets);
  return Number.isFinite(sets) ? Math.min(MAX_SETS, Math.max(0, sets)) : 0;
}

/** Numbers of a range such as `6-8`. `undefined` for `AMRAP` and the like. */
export function repBounds(repRange: string): { low: number; high: number } | undefined {
  const [low, high = low] = (repRange.match(/\d+/g) ?? []).map(Number);
  return low === undefined || high === undefined || low < 1 ? undefined : { low, high: Math.max(low, high) };
}

// --- Condensed session ---

const CONDENSED_LIFTS = 3;
const CONDENSED_SETS = { main: 3, other: 2 };

/** Sets that are left of a slot in a short session: three of a main lift, two of anything else. */
export function condensedSets(slot: ProgramExerciseSlot, exercise: { big3Family?: unknown } | undefined): number {
  return Math.min(plannedSets(slot), exercise?.big3Family ? CONDENSED_SETS.main : CONDENSED_SETS.other);
}

export interface TrimmedSlot {
  exerciseId: string;
  /** Sets left out. */
  sets: number;
  /** The whole exercise is left out. */
  dropped: boolean;
}

/** The two or three lifts that matter most, in their usual order, with fewer sets. */
export function condenseDay(day: ProgramDay, exerciseMap: ExerciseMap): { day: ProgramDay; trimmed: TrimmedSlot[] } {
  const weight = ({ exerciseId, isTopSet }: ProgramExerciseSlot) => {
    const exercise = exerciseMap.get(exerciseId);
    if (!exercise) return 0;
    return (exercise.big3Family ? 20 : 0) + (exercise.isCompound ? 10 : 0) + (isTopSet ? 5 : 0) + exercise.cnsCost;
  };
  const kept = new Set([...day.slots].sort((a, b) => weight(b) - weight(a)).slice(0, CONDENSED_LIFTS));
  const trimmed: TrimmedSlot[] = [];
  const slots = day.slots.flatMap((slot) => {
    const before = plannedSets(slot);
    const after = kept.has(slot) ? condensedSets(slot, exerciseMap.get(slot.exerciseId)) : 0;
    if (after < before) trimmed.push({ exerciseId: slot.exerciseId, sets: before - after, dropped: after === 0 });
    if (after === 0) return [];
    const targetSets = Math.min(slot.targetSets, after);
    return [{ ...slot, targetSets, ...(slot.backoffSets !== undefined && { backoffSets: after - targetSets }) }];
  });
  return { day: { ...day, slots }, trimmed };
}

// --- Weekdays ---

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/**
 * Weekday of each day that has exercises. A day without one takes the next free weekday after the day
 * before it. `undefined` when no day has a weekday: the days are then simply done in order.
 */
export function scheduledWeekdays({ days }: Pick<TrainingProgram, 'days'>): Map<ProgramDay, number> | undefined {
  const filled = days.filter(({ slots }) => slots.length > 0);
  if (filled.length > WEEK.length || filled.every(({ weekday }) => weekday === undefined)) return undefined;
  const result = new Map<ProgramDay, number>();
  const taken = new Set<number>();
  for (const day of filled) {
    if (day.weekday === undefined || !WEEK.includes(day.weekday) || taken.has(day.weekday)) continue;
    taken.add(day.weekday);
    result.set(day, day.weekday);
  }
  let previous = 6;
  for (const day of filled) {
    if (!result.has(day)) {
      const free = WEEK.map((offset) => (previous + 1 + offset) % 7).find((weekday) => !taken.has(weekday))!;
      taken.add(free);
      result.set(day, free);
    }
    previous = result.get(day)!;
  }
  return result;
}

// --- Today ---

export type MissedOutcome = 'shift' | 'skip' | 'condense';

export interface UpcomingDay {
  day: ProgramDay;
  /** Missing for a program without weekdays. */
  date?: ISODate;
  isCondensed: boolean;
}

export interface TodaySchedule {
  /**
   * `training`: `day` is waiting. `done`: a session was finished today. `missed`: today was marked as
   * missed. `rest`: nothing is planned, or the user chose to rest. `empty`: no day has exercises yet.
   */
  kind: 'training' | 'done' | 'missed' | 'rest' | 'empty';
  completedToday: boolean;
  /** Only when `kind` is `training`. Already shortened when `isCondensed`. */
  day?: ProgramDay;
  isCondensed: boolean;
  /** What a condensed session leaves out. */
  trimmed: TrimmedSlot[];
  /** How a missed day changed today. */
  outcome?: MissedOutcome;
  /** Day the outcome is about, and when it was missed. */
  missed?: { day?: ProgramDay; date: ISODate };
  /** After today's. `undefined` only when `kind` is `empty`. */
  next?: UpcomingDay;
}

export interface ScheduleInput {
  program: Pick<TrainingProgram, 'id' | 'days' | 'activatedAt' | 'createdAt'>;
  attendance: readonly AttendanceEntry[];
  logs: readonly WorkoutLog[];
  todayDate: ISODate;
  exerciseMap: ExerciseMap;
}

interface MissedDay {
  day?: ProgramDay;
  date: ISODate;
  outcome: MissedOutcome;
}

interface QueuedDay {
  day: ProgramDay;
  /** Date it was planned for. */
  since: ISODate;
  /** Moved past its own date, so it stays until it is done or skipped. */
  carried: boolean;
  condensed: boolean;
}

/** A plan from longer ago says nothing about today. More than the week a moved day may wait. */
const REPLAY_DAYS = 21;
/** A day that waited a whole week has come round again by itself. */
const MAX_WAIT_DAYS = 7;

/**
 * Replays the last weeks day by day. Each planned day joins a queue on its date, and the first in the
 * queue is what the user should do:
 * - finished: it leaves the queue, and an upcoming day done early is not asked for again.
 * - `shift_forward`: it waits, and pushes later days back until a rest day absorbs it.
 * - `shorten`: the same, but it comes back as a short session.
 * - `skip_day`, a rest day, or a day with nothing logged: it is dropped, unless it was moved here on purpose.
 */
export function resolveTodaySchedule({ program, attendance, logs, todayDate, exerciseMap }: ScheduleInput): TodaySchedule {
  const days = program.days.filter(({ slots }) => slots.length > 0);
  if (days.length === 0) return { kind: 'empty', completedToday: false, isCondensed: false, trimmed: [] };

  const weekdays = scheduledWeekdays(program);
  const plannedOn = (date: ISODate) => days.find((day) => weekdays?.get(day) === weekdayOf(date));
  const entryByDate = new Map(attendance.map((entry) => [entry.date, entry]));
  const finished = logs
    .filter(({ endedAt, date }) => endedAt !== undefined && date <= todayDate)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const programDayOf = ({ programId, programDayId }: WorkoutLog) =>
    programId === program.id ? days.find(({ dayId }) => dayId === programDayId) : undefined;

  let queue: QueuedDay[] = [];
  const doneEarly = new Set<ProgramDay>();
  let shortNext = false;
  /** Set by the day that was just closed, so it only ever describes yesterday (or today, at the end). */
  const closed: { missed?: MissedDay | undefined } = {};

  const dayAfter = (day: ProgramDay) => days[(days.indexOf(day) + 1) % days.length]!;
  const enqueue = (day: ProgramDay, since: ISODate) => {
    if (!queue.some((item) => item.day === day)) queue.push({ day, since, carried: false, condensed: false });
  };
  /** First planned date after `date`, leaving out what was already done early. */
  const upcoming = (date: ISODate): { day: ProgramDay; date: ISODate } | undefined => {
    for (let offset = 1; offset <= 14; offset += 1) {
      const at = addDays(date, offset);
      const day = plannedOn(at);
      if (day && !(offset <= 7 && doneEarly.has(day))) return { day, date: at };
    }
    return undefined;
  };

  const complete = (day: ProgramDay, date: ISODate) => {
    const wasQueued = queue.some((item) => item.day === day);
    queue = queue.filter((item) => item.day !== day);
    if (!weekdays) queue = [{ day: dayAfter(day), since: date, carried: true, condensed: false }];
    else if (!wasQueued && upcoming(date)?.day === day) doneEarly.add(day);
  };

  /** What is left for the next day once `date` is over. */
  const closeDay = (date: ISODate) => {
    const entry = entryByDate.get(date);
    const sessions = finished.filter((log) => log.date === date);
    const programDays = sessions.flatMap((log) => programDayOf(log) ?? []);
    const [head] = queue;
    shortNext = false;
    closed.missed = undefined;

    if (programDays.length > 0) {
      for (const day of programDays) complete(day, date);
      queue = queue.map((item) => ({ ...item, carried: true }));
      return;
    }
    if (entry?.status === 'missed' && sessions.length === 0) {
      const { rescheduleChoice: choice } = entry;
      if (choice === 'shift_forward' || choice === 'shorten') {
        queue = queue.map((item, index) => ({
          ...item,
          carried: true,
          condensed: item.condensed || (index === 0 && choice === 'shorten'),
        }));
        shortNext = choice === 'shorten' && !head;
        // Nothing was planned that day, so there is nothing to move.
        if (head || shortNext) {
          closed.missed = { ...(head && { day: head.day }), date, outcome: choice === 'shorten' ? 'condense' : 'shift' };
        }
        return;
      }
      if (choice === 'skip_day') {
        queue = queue.slice(1).map((item) => ({ ...item, carried: true }));
        if (head && !weekdays) queue = [{ day: dayAfter(head.day), since: date, carried: true, condensed: false }];
        if (head) closed.missed = { day: head.day, date, outcome: 'skip' };
        return;
      }
    }
    // Checked in as trained without logging any set: the planned day is taken as done.
    if (entry?.status === 'trained' && sessions.length === 0 && head) {
      complete(head.day, date);
      queue = queue.map((item) => ({ ...item, carried: true }));
      return;
    }
    // The first in line was today's chance. Whatever stood behind it never got one, so it waits.
    queue = queue.flatMap((item, index) => (index === 0 && !item.carried ? [] : [{ ...item, carried: true }]));
  };

  // The day before activation counts too: someone who missed yesterday may start a program today.
  const activated = addDays(toISODate(new Date(program.activatedAt ?? program.createdAt)), -1);
  const earliest = addDays(todayDate, -REPLAY_DAYS);
  let start = activated > earliest ? activated : earliest;
  if (!weekdays) {
    // In order means after the last one finished, however long ago.
    const lastLog = finished.filter((log) => programDayOf(log) && log.date < start).at(-1);
    const first = lastLog ? dayAfter(programDayOf(lastLog)!) : days[0]!;
    queue = [{ day: first, since: start, carried: true, condensed: false }];
  }
  if (start > todayDate) start = todayDate;

  for (let date = start; ; date = addDays(date, 1)) {
    if (weekdays) {
      queue = queue.filter(({ since }) => addDays(since, MAX_WAIT_DAYS) >= date);
      const planned = plannedOn(date);
      if (planned && !doneEarly.delete(planned)) enqueue(planned, date);
    }
    if (shortNext && queue[0]) queue = [{ ...queue[0], condensed: true }, ...queue.slice(1)];
    if (date === todayDate) break;
    closeDay(date);
  }

  const before = { queue, missed: closed.missed };
  const entry = entryByDate.get(todayDate);
  const sessionToday = finished.some(({ date }) => date === todayDate);
  const completedToday = sessionToday || entry?.status === 'trained';

  // From here on, `queue` is what tomorrow starts with.
  const [head] = before.queue;
  closeDay(todayDate);
  if (head && !completedToday && entry === undefined) queue = before.queue.slice(1);

  const afterToday = (): UpcomingDay | undefined => {
    const [waiting] = queue;
    const tomorrow = addDays(todayDate, 1);
    if (!weekdays) {
      const day = head && !completedToday && entry === undefined ? dayAfter(head.day) : (waiting?.day ?? days[0]!);
      return { day, isCondensed: waiting?.condensed ?? false };
    }
    if (waiting) return { day: waiting.day, date: tomorrow, isCondensed: waiting.condensed };
    const planned = upcoming(todayDate);
    return planned && { ...planned, isCondensed: shortNext && planned.date === tomorrow };
  };
  const next = afterToday();
  const base = { completedToday, isCondensed: false, trimmed: [], ...(next && { next }) };

  if (completedToday) return { ...base, kind: 'done' };
  if (entry?.status === 'missed') {
    const today = closed.missed;
    return {
      ...base,
      kind: 'missed',
      ...(today && { outcome: today.outcome, missed: today }),
    };
  }
  if (entry || !head) {
    return {
      ...base,
      kind: 'rest',
      ...(before.missed && { outcome: before.missed.outcome, missed: before.missed }),
    };
  }
  const { day, trimmed } = head.condensed ? condenseDay(head.day, exerciseMap) : { day: head.day, trimmed: [] };
  // A day moved more than once still says where it came from.
  const moved = weekdays && head.since < todayDate;
  const outcome = before.missed?.outcome ?? (head.condensed ? 'condense' : moved ? 'shift' : undefined);
  const source = before.missed ?? (moved || head.condensed ? { day: head.day, date: head.since } : undefined);
  return {
    ...base,
    kind: 'training',
    day,
    isCondensed: head.condensed,
    trimmed,
    ...(outcome && { outcome }),
    ...(source && { missed: source }),
  };
}

/** Weekdays the user trains on: those of the active program, or the preferred ones without it. */
export function trainingWeekdays(
  program: Pick<TrainingProgram, 'days'> | undefined,
  preferredDays: readonly number[],
): readonly number[] {
  const weekdays = program && scheduledWeekdays(program);
  return weekdays ? [...weekdays.values()] : preferredDays;
}
