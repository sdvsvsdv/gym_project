import type { FoodRule, ISODate, ISOTimestamp, SupplementItem, SupplementLog, SupplementSlot } from '../db/types.ts';
import { addDays, toISODate } from '../utils/dates.ts';
import {
  CAFFEINE_CUTOFF_HOURS,
  clockOf,
  DEFAULT_WEEKLY_SERVINGS,
  evaluateCaffeineTiming,
  isLateForCaffeine,
  LATE_CAFFEINE_MIN_MG,
} from './nutritionEngine.ts';

/** When to take what: parts of the day, what is due now, spacing cautions and the calendar file. */

const DAY_MINUTES = 1440;

/** In the order of a usual day. */
export const SUPPLEMENT_SLOTS: readonly SupplementSlot[] = [
  'morning_fasted', 'with_breakfast', 'midday', 'pre_workout', 'post_workout', 'before_bed',
];

export const SLOT_LABELS: Record<SupplementSlot, string> = {
  morning_fasted: 'الصبح على الريق',
  with_breakfast: 'مع الفطار',
  midday: 'الضهر',
  pre_workout: 'قبل التمرين',
  post_workout: 'بعد التمرين أو مع الغدا',
  before_bed: 'قبل النوم',
};

// --- Clock ---

export type SlotTimes = Record<SupplementSlot, string>;

const DEFAULT_TIMES: Record<Exclude<SupplementSlot, 'before_bed'>, string> = {
  morning_fasted: '07:30',
  with_breakfast: '09:00',
  midday: '13:30',
  pre_workout: '17:00',
  post_workout: '19:00',
};
export const BEFORE_BED_MINUTES = 45;

export const isClock = (time: string | undefined): time is string =>
  time !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

const wrap = (minutes: number) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return wrap(hours * 60 + minutes);
}

function toClock(minutes: number): string {
  const value = wrap(minutes);
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

const bedMinute = (bedtimeHour: number) => wrap((Number.isFinite(bedtimeHour) ? Math.floor(bedtimeHour) : 23) * 60);

/** The user's times over the defaults. `before_bed` follows bedtime. A broken time counts as missing. */
export function resolveSlotTimes(bedtimeHour: number, custom: Partial<SlotTimes> = {}): SlotTimes {
  const defaults: SlotTimes = {
    ...DEFAULT_TIMES,
    before_bed: toClock(bedMinute(bedtimeHour) - BEFORE_BED_MINUTES),
  };
  return Object.fromEntries(
    SUPPLEMENT_SLOTS.map((slot) => [slot, isClock(custom[slot]) ? custom[slot] : defaults[slot]]),
  ) as SlotTimes;
}

/**
 * The minute one day's list ends and the next begins. It sits after bedtime, not at midnight, so a dose
 * at 00:15 still closes the day before. 4 hours after bedtime, or halfway to an earlier morning.
 */
export function dayStartMinute(bedtimeHour: number, times: SlotTimes): number {
  const bed = bedMinute(bedtimeHour);
  const untilMorning = Math.min(
    ...[times.morning_fasted, times.with_breakfast].map((time) => wrap(toMinutes(time) - bed) || DAY_MINUTES),
  );
  return wrap(bed + Math.min(240, Math.floor(untilMorning / 2)));
}

/** The day a dose taken now belongs to. Yesterday, for someone still up after midnight. */
export function scheduleDate(now: Date, bedtimeHour: number, custom?: Partial<SlotTimes>): ISODate {
  const start = dayStartMinute(bedtimeHour, resolveSlotTimes(bedtimeHour, custom));
  const date = toISODate(now);
  // A day that starts before midnight (bedtime 18:00) would need the opposite shift. Midnight is close enough.
  return start < DAY_MINUTES / 2 && now.getHours() * 60 + now.getMinutes() < start ? addDays(date, -1) : date;
}

/** Calendar date of a clock time inside the list of `date`. */
export function calendarDateOf(date: ISODate, time: string, bedtimeHour: number, custom?: Partial<SlotTimes>): ISODate {
  const start = dayStartMinute(bedtimeHour, resolveSlotTimes(bedtimeHour, custom));
  return start < DAY_MINUTES / 2 && toMinutes(time) < start ? addDays(date, 1) : date;
}

// --- Timing of each supplement ---

export interface SupplementTiming {
  slot: SupplementSlot;
  foodRule: FoodRule;
  tipAr: string;
}

/** The 16 built-in supplements. Common practice, not prescriptions. */
export const BUILT_IN_TIMING: Readonly<Record<string, SupplementTiming>> = {
  creatine: { slot: 'midday', foodRule: 'any', tipAr: 'الميعاد مش فارق. ثبّته في وقت مابتنساهوش كل يوم.' },
  whey: { slot: 'post_workout', foodRule: 'any', tipAr: 'مريح بعد التمرين، والأهم بروتين اليوم كله.' },
  caffeine: { slot: 'pre_workout', foodRule: 'any', tipAr: 'قبل التمرين بـ 45 دقيقة، وبعيد عن نومك بـ 8 ساعات.' },
  electrolytes: { slot: 'midday', foodRule: 'any', tipAr: 'في الحر أو التمرين الطويل، مع مية كفاية.' },
  omega_3: { slot: 'with_breakfast', foodRule: 'with_fat', tipAr: 'مع وجبة فيها دهون لامتصاص أحسن وتجشؤ أقل.' },
  vitamin_d3: { slot: 'with_breakfast', foodRule: 'with_fat', tipAr: 'مع وجبة فيها دهون لامتصاص أحسن.' },
  magnesium: { slot: 'before_bed', foodRule: 'any', tipAr: 'بالليل بعيد عن الزنك. لو بطنك بتتعب، خده مع لقمة.' },
  multivitamin: { slot: 'with_breakfast', foodRule: 'with_fat', tipAr: 'مع وجبة فيها دهون، لأن جزء من فيتاميناته بيدوب فيها.' },
  zinc: { slot: 'midday', foodRule: 'with_food', tipAr: 'مع الأكل عشان مايقلبش معدتك.' },
  pre_workout: { slot: 'pre_workout', foodRule: 'any', tipAr: 'قبل التمرين بـ 30 دقيقة، وبعيد عن نومك بـ 8 ساعات.' },
  citrulline: { slot: 'pre_workout', foodRule: 'any', tipAr: 'قبل التمرين بـ 45 دقيقة.' },
  beta_alanine: { slot: 'pre_workout', foodRule: 'any', tipAr: 'مفعوله من الانتظام. قسّمها على مرتين لو بتنمّل.' },
  bcaa_eaa: { slot: 'pre_workout', foodRule: 'any', tipAr: 'حوالين التمرين لو بروتين يومك ناقص.' },
  mass_gainer: { slot: 'post_workout', foodRule: 'any', tipAr: 'سعرات زيادة لو أكلك مش مكفي، مش بدل الوجبة.' },
  collagen: { slot: 'post_workout', foodRule: 'any', tipAr: 'مع حاجة فيها فيتامين سي. الميعاد نفسه مش محسوم.' },
  nac: { slot: 'morning_fasted', foodRule: 'any', tipAr: 'حسب كلام دكتورك أو الصيدلي. لو تعب معدتك، خده مع أكل.' },
};

const CATEGORY_TIMING: Record<SupplementItem['category'], Omit<SupplementTiming, 'tipAr'>> = {
  performance: { slot: 'pre_workout', foodRule: 'any' },
  health: { slot: 'with_breakfast', foodRule: 'with_food' },
  recovery: { slot: 'post_workout', foodRule: 'any' },
  hydration: { slot: 'midday', foodRule: 'any' },
  experimental: { slot: 'midday', foodRule: 'any' },
};

type TimedItem = Pick<
  SupplementItem,
  'id' | 'category' | 'scheduleSlot' | 'foodRule' | 'timingTipAr' | 'timingAr' | 'caffeineMg'
>;

const defaultTiming = (item: TimedItem): SupplementTiming => {
  if (Object.hasOwn(BUILT_IN_TIMING, item.id)) return BUILT_IN_TIMING[item.id]!;
  const base = CATEGORY_TIMING[item.category];
  return { ...base, slot: item.caffeineMg ? 'pre_workout' : base.slot, tipAr: item.timingAr };
};

/** What the row says, then the built-in default, then the category. Rows from before the schedule have no fields. */
export function timingOf(item: TimedItem): SupplementTiming {
  const fallback = defaultTiming(item);
  return {
    slot: item.scheduleSlot ?? fallback.slot,
    foodRule: item.foodRule ?? fallback.foodRule,
    tipAr: item.timingTipAr ?? fallback.tipAr,
  };
}

/** The item's own time, or `undefined` when it follows its slot. */
export function ownTimeOf(item: SupplementItem): string | undefined {
  return [item.customTime, item.reminderTime].find(isClock);
}

const timeOf = (item: SupplementItem, times: SlotTimes) => ownTimeOf(item) ?? times[timingOf(item).slot];
const hasCaffeine = (item: SupplementItem) => (item.caffeineMg ?? 0) >= LATE_CAFFEINE_MIN_MG;
const isLateAt = (time: string, bedtimeHour: number) => isLateForCaffeine(evaluateCaffeineTiming(time, bedtimeHour));
/** Taken on training days only, so skipping it is not a miss. */
export const isSomeDays = ({ weeklyServings }: SupplementItem) =>
  weeklyServings !== undefined && weeklyServings > 0 && weeklyServings < DEFAULT_WEEKLY_SERVINGS;

// --- The day ---

export const DUE_BEFORE_MINUTES = 15;
export const DUE_AFTER_MINUTES = 90;

export interface ScheduleSlot {
  /** `midday`, or `midday@15:00` for items with their own time. */
  key: string;
  slot: SupplementSlot;
  time: string;
  items: SupplementItem[];
  /** Not ticked yet. For an overdue slot, only what is still worth reminding about. */
  pending: SupplementItem[];
  /** `passed`: the time is gone and nothing in it needs a reminder. */
  state: 'done' | 'due' | 'overdue' | 'passed' | 'upcoming';
  /** Negative once the time has passed. */
  minutesUntil: number;
  /** Has caffeine inside the 8 hours before bedtime. */
  hasLateCaffeine: boolean;
}

export interface DailySchedule {
  /** Only slots with something in them, in the order of the user's day. */
  slots: ScheduleSlot[];
  /** Due from 15 minutes before its time to 90 after, with something left to take. */
  currentWindow?: ScheduleSlot;
  overdueSlots: ScheduleSlot[];
  nextSlot?: ScheduleSlot;
}

/** `todayLogs` are the logs of `scheduleDate(...)`. */
export function buildDailySupplementSchedule(
  stack: readonly SupplementItem[],
  todayLogs: readonly SupplementLog[],
  nowHHmm: string,
  bedtimeHour: number,
  slotTimes?: Partial<SlotTimes>,
): DailySchedule {
  const times = resolveSlotTimes(bedtimeHour, slotTimes);
  const start = dayStartMinute(bedtimeHour, times);
  /** Minutes since this person's day began, so 00:15 sorts after 23:00. */
  const position = (time: string) => wrap(toMinutes(time) - start);
  const now = position(nowHHmm);
  const taken = new Set(todayLogs.filter((log) => log.taken).map((log) => log.supplementId));

  const groups = new Map<string, { slot: SupplementSlot; time: string; items: SupplementItem[] }>();
  for (const item of stack) {
    const { slot } = timingOf(item);
    const time = timeOf(item, times);
    const key = time === times[slot] ? slot : `${slot}@${time}`;
    const group = groups.get(key) ?? { slot, time, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }

  const isLateNow = isLateAt(nowHHmm, bedtimeHour);
  const slots = [...groups]
    .map(([key, { slot, time, items }]): ScheduleSlot => {
      const left = items.filter(({ id }) => !taken.has(id));
      const minutesUntil = position(time) - now;
      // Never chase a missed training-day dose, or caffeine once it would cost sleep.
      const worthChasing = left.filter((item) => !isSomeDays(item) && !(hasCaffeine(item) && isLateNow));
      const isOver = minutesUntil < -DUE_AFTER_MINUTES;
      return {
        key,
        slot,
        time,
        items,
        pending: isOver ? worthChasing : left,
        state:
          left.length === 0
            ? 'done'
            : minutesUntil > DUE_BEFORE_MINUTES
              ? 'upcoming'
              : !isOver
                ? 'due'
                : worthChasing.length > 0
                  ? 'overdue'
                  : 'passed',
        minutesUntil,
        hasLateCaffeine: items.some(hasCaffeine) && isLateAt(time, bedtimeHour),
      };
    })
    .sort(
      (a, b) =>
        a.minutesUntil - b.minutesUntil || SUPPLEMENT_SLOTS.indexOf(a.slot) - SUPPLEMENT_SLOTS.indexOf(b.slot),
    );

  // Two windows can overlap: the closest one is "now", an earlier one is already running late.
  const due = slots.filter(({ state }) => state === 'due');
  const currentWindow = [...due].sort((a, b) => Math.abs(a.minutesUntil) - Math.abs(b.minutesUntil))[0];
  return {
    slots,
    currentWindow,
    overdueSlots: slots.filter(
      (entry) =>
        entry.state === 'overdue' || (entry.state === 'due' && entry !== currentWindow && entry.minutesUntil <= 0),
    ),
    nextSlot: slots.find(
      (entry) =>
        entry.state === 'upcoming' || (entry.state === 'due' && entry !== currentWindow && entry.minutesUntil > 0),
    ),
  };
}

// --- Reminders ---

export const SNOOZE_MINUTES = 30;
export const reminderKey = (date: ISODate, slotKey: string) => `${date}_${slotKey}`;

export interface SupplementReminder {
  kind: 'due' | 'overdue';
  date: ISODate;
  /** One for `due`. */
  slots: ScheduleSlot[];
  items: SupplementItem[];
  hasLateCaffeine: boolean;
}

/** The one reminder worth showing now: what is due, else what was missed. Snoozed slots stay quiet. */
export function pickReminder(
  { currentWindow, overdueSlots }: DailySchedule,
  date: ISODate,
  now: Date,
  snoozedUntil: Record<string, ISOTimestamp> = {},
): SupplementReminder | undefined {
  const isAwake = ({ key }: ScheduleSlot) => !(Date.parse(snoozedUntil[reminderKey(date, key)] ?? '') > now.getTime());
  const isDue = currentWindow !== undefined && isAwake(currentWindow);
  const slots = isDue ? [currentWindow] : overdueSlots.filter(isAwake);
  if (slots.length === 0) return undefined;
  return {
    kind: isDue ? 'due' : 'overdue',
    date,
    slots,
    items: slots.flatMap(({ pending }) => pending),
    hasLateCaffeine: slots.some((slot) => slot.hasLateCaffeine && slot.pending.some(hasCaffeine)),
  };
}

/** Once per slot and day, and once more after a snooze runs out. */
export function shouldNotify(
  key: string,
  notifiedAt: Record<string, ISOTimestamp> = {},
  snoozedUntil: Record<string, ISOTimestamp> = {},
): boolean {
  const last = Date.parse(notifiedAt[key] ?? '');
  return Number.isNaN(last) || last < Date.parse(snoozedUntil[key] ?? '');
}

/** Keeps the entries of the last two days, so the record never grows. */
export const pruneByDate = (entries: Record<string, ISOTimestamp> = {}, today: ISODate) =>
  Object.fromEntries(Object.entries(entries).filter(([key]) => key.slice(0, 10) >= addDays(today, -1)));

// --- Spacing cautions ---

export type TimingConflict =
  | { kind: 'late_caffeine'; itemIds: string[]; cutoff: string }
  | { kind: 'mineral_overlap'; itemIds: string[] }
  | { kind: 'needs_fat'; itemIds: string[] }
  | { kind: 'zinc_empty_stomach'; itemIds: string[] };

/** Minerals closer than this count as taken together. */
const MINERAL_GAP_MINUTES = 60;

/** Practical nudges, never a diagnosis. */
export function detectTimingConflicts(
  stack: readonly SupplementItem[],
  slotTimes: Partial<SlotTimes> | undefined,
  bedtimeHour: number,
): TimingConflict[] {
  const times = resolveSlotTimes(bedtimeHour, slotTimes);
  const conflicts: TimingConflict[] = [];
  const ids = (items: readonly SupplementItem[]) => items.map(({ id }) => id);

  const late = stack.filter((item) => hasCaffeine(item) && isLateAt(timeOf(item, times), bedtimeHour));
  if (late.length > 0) {
    const cutoff = toClock(bedMinute(bedtimeHour) - CAFFEINE_CUTOFF_HOURS * 60);
    conflicts.push({ kind: 'late_caffeine', itemIds: ids(late), cutoff });
  }

  const zinc = stack.find(({ id }) => id === 'zinc');
  if (zinc) {
    const zincAt = toMinutes(timeOf(zinc, times));
    const near = stack.filter((item) => {
      if (item.id !== 'magnesium' && item.id !== 'multivitamin') return false;
      const gap = wrap(toMinutes(timeOf(item, times)) - zincAt);
      return Math.min(gap, DAY_MINUTES - gap) < MINERAL_GAP_MINUTES;
    });
    if (near.length > 0) conflicts.push({ kind: 'mineral_overlap', itemIds: ['zinc', ...ids(near)] });
  }

  const onEmptyStomach = stack.filter((item) => {
    const { slot, foodRule } = timingOf(item);
    return slot === 'morning_fasted' || foodRule === 'empty_stomach';
  });
  const needsFat = onEmptyStomach.filter(
    (item) => defaultTiming(item).foodRule === 'with_fat' || item.foodRule === 'with_fat',
  );
  if (needsFat.length > 0) conflicts.push({ kind: 'needs_fat', itemIds: ids(needsFat) });
  if (onEmptyStomach.some(({ id }) => id === 'zinc')) conflicts.push({ kind: 'zinc_empty_stomach', itemIds: ['zinc'] });
  return conflicts;
}

// --- Calendar file ---

export const ICS_FILE_NAME = 'el-coach-supplements.ics';

const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

/** RFC 5545 lines hold 75 bytes at most. Cuts between characters, never inside one. */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  let folded = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      folded += '\r\n ';
      size = 1;
    }
    folded += char;
    size += bytes;
  }
  return folded;
}

/** Name people see on the pack: the English one when there is one. */
const packName = ({ nameEn, nameAr }: SupplementItem) => nameEn || nameAr;
export const reminderTitle = (slots: readonly Pick<ScheduleSlot, 'slot'>[], items: readonly SupplementItem[]) =>
  `معاد مكملات ${slots.map(({ slot }) => SLOT_LABELS[slot]).join(' و')}: ${items.map(packName).join(' • ')}`;

/** One daily event with an alarm per slot. `undefined` when there is nothing to remind about. */
export function generateSupplementICS(
  slots: readonly Pick<ScheduleSlot, 'key' | 'slot' | 'time' | 'items' | 'hasLateCaffeine'>[],
  profileName?: string,
  now: Date = new Date(),
): string | undefined {
  const filled = slots.filter(({ items }) => items.length > 0);
  if (filled.length === 0) return undefined;
  const compact = (value: string) => value.replace(/[-:]/g, '');
  const stamp = `${compact(now.toISOString().slice(0, 19))}Z`;
  const current = clockOf(now);

  const events = filled.flatMap(({ key, slot, time, items, hasLateCaffeine }) => {
    const summary = escapeText(reminderTitle([{ slot }], items));
    const details = [
      ...items.map((item) => `${packName(item)}: ${item.doseText}${isSomeDays(item) ? ' (أيام التمرين بس)' : ''}`),
      ...(hasLateCaffeine ? ['خد بالك: الكافيين هنا قريب من نومك.'] : []),
      'معلومة عامة ومش نصيحة طبية.',
    ].join('\n');
    // The first alarm is the next time this hour comes. No zone: it follows the phone's own clock.
    const date = time >= current.time ? current.date : addDays(current.date, 1);
    return [
      'BEGIN:VEVENT',
      // Stable, so adding the file again updates the same events where the calendar supports it.
      `UID:${key.replace(/[^a-z0-9_]/g, '-')}@el-coach`,
      `DTSTAMP:${stamp}`,
      `SEQUENCE:${Math.floor(now.getTime() / 60_000)}`,
      `DTSTART:${compact(date)}T${compact(time)}00`,
      'DURATION:PT10M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${summary}`,
      `DESCRIPTION:${escapeText(details)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${summary}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ];
  });

  const calendarName = `مكملات الكوتش${profileName?.trim() ? ` - ${profileName.trim()}` : ''}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//El-Coach//Supplements//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    ...events,
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join('\r\n');
}
