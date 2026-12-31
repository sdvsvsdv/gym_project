import type {
  Discipline,
  HiddenIntakeLog,
  ISODate,
  SupplementItem,
  SupplementLog,
  UserProfile,
} from '../db/types.ts';
import { addDays, toISODate } from '../utils/dates.ts';
import { DISCIPLINES, mainDiscipline } from './goalMix.ts';

/** Supplement value for money, caffeine timing, hidden intake and adherence. Rules: TRAINING_RULES.md section 10. */

const positive = (value: number | undefined): number =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : 0;

// --- Supplement ROI ---

export type RoiVerdict = SupplementItem['roiVerdict'];
export type NutritionProfile = Pick<UserProfile, 'goalMix' | 'monthlySuppBudget' | 'currency'>;

/** `none`: no budget set. `unknown`: no price in the user's currency. */
export type BudgetFit = 'light' | 'fair' | 'heavy' | 'none' | 'unknown';

export interface SupplementRoi {
  score: number; // 0..100
  verdict: RoiVerdict;
  /** `undefined` when there is no usable price. */
  monthlyCost?: number;
  budgetFit: BudgetFit;
  /** 0..1, weighted by the goal mix. */
  goalMatch: number;
  /** Largest goal in the mix, for wording. */
  mainGoal: Discipline;
}

const EVIDENCE_POINTS = { strong: 50, moderate: 30, weak: 10, myth: -20, safety_caution: 10 } as const;
const GOAL_POINTS = 25;
const BUDGET_POINTS = { light: 25, fair: 15, heavy: -10, none: 0, unknown: 0 } as const;
const SAFETY_CAP = 25;
/** The app cannot know what someone is short of, so vitamins and minerals stay optional. */
const NEED_CAP = 49;
/** Only strong evidence can be called essential. */
const MODERATE_CAP = 74;
const DEFAULT_GOAL_FIT = 0.5;
const ANCHOR_MATCH = 0.95;
export const DEFAULT_WEEKLY_SERVINGS = 7;

/** Cost of 30 days in the user's own currency. Never converts: a price in another currency is unknown. */
export function monthlyCost(item: SupplementItem, currency: UserProfile['currency']): number | undefined {
  if (item.priceCurrency !== undefined && item.priceCurrency !== currency) return undefined;
  const price = positive(item.packPrice);
  const servings = positive(item.packServings);
  const cost =
    price && servings
      ? (price / servings) * (positive(item.weeklyServings) || DEFAULT_WEEKLY_SERVINGS) * (30 / 7)
      : positive(item.monthlyCostEst);
  return cost > 0 && Number.isFinite(cost) ? Math.round(cost * 100) / 100 : undefined;
}

function goalMatch(item: SupplementItem, mix: UserProfile['goalMix']): number {
  const total = DISCIPLINES.reduce((sum, key) => sum + positive(mix[key]), 0);
  const fit = (key: Discipline) => Math.min(1, Math.max(0, item.goalFit?.[key] ?? DEFAULT_GOAL_FIT));
  const weighted = DISCIPLINES.reduce(
    (sum, key) => sum + fit(key) * (total > 0 ? positive(mix[key]) / total : 1 / DISCIPLINES.length),
    0,
  );
  return Math.round(weighted * 1000) / 1000;
}

function budgetFit(cost: number | undefined, budget: number): BudgetFit {
  if (budget <= 0) return 'none';
  if (cost === undefined) return 'unknown';
  const share = cost / budget;
  return share <= 0.25 ? 'light' : share <= 0.5 ? 'fair' : 'heavy';
}

export function verdictOf(score: number): RoiVerdict {
  return score >= 75 ? 'essential' : score >= 50 ? 'useful' : score >= 30 ? 'situational' : 'skip';
}

export function evaluateSupplementROI(item: SupplementItem, profile: NutritionProfile): SupplementRoi {
  const cost = monthlyCost(item, profile.currency);
  const match = goalMatch(item, profile.goalMix);
  const fit = budgetFit(cost, positive(profile.monthlySuppBudget));
  // Strong evidence for every goal in the mix: a small budget makes it the first buy, not a worse one.
  const isAnchor = item.evidenceGrade === 'strong' && match >= ANCHOR_MATCH;
  // Being cheap only counts as far as the thing is relevant, or a cheap useless pill would look good.
  const points = BUDGET_POINTS[fit];
  const budgetPoints = isAnchor ? BUDGET_POINTS.light : points > 0 ? points * match : points;
  const cap =
    item.evidenceGrade === 'safety_caution'
      ? SAFETY_CAP
      : item.isNeedBased
        ? NEED_CAP
        : item.evidenceGrade === 'strong'
          ? 100
          : MODERATE_CAP;
  const raw = EVIDENCE_POINTS[item.evidenceGrade] + GOAL_POINTS * match + budgetPoints;
  const score = Math.round(Math.min(cap, Math.max(0, raw)));
  return {
    score,
    verdict: verdictOf(score),
    monthlyCost: cost,
    budgetFit: fit,
    goalMatch: match,
    mainGoal: mainDiscipline(profile.goalMix),
  };
}

export interface RankedSupplement {
  item: SupplementItem;
  roi: SupplementRoi;
}

/** Best value first. Ties go to the closer goal match, then the cheaper one. */
export function rankSupplements(items: readonly SupplementItem[], profile: NutritionProfile): RankedSupplement[] {
  return items
    .map((item) => ({ item, roi: evaluateSupplementROI(item, profile) }))
    .sort(
      (a, b) =>
        b.roi.score - a.roi.score ||
        b.roi.goalMatch - a.roi.goalMatch ||
        (a.roi.monthlyCost ?? Number.MAX_VALUE) - (b.roi.monthlyCost ?? Number.MAX_VALUE),
    );
}

export interface StackBudget {
  ranked: RankedSupplement[];
  budget: number;
  stackMonthlyTotal: number;
  budgetRemaining: number; // Negative when over
  isOverBudget: boolean;
  /** In the stack without a price in the user's currency, so the total leaves them out. */
  unpricedIds: string[];
  /** What to drop first, lowest value first. The best one in the stack is never here. */
  suggestedTrimIds: string[];
  /** Essentials missing from the stack that fit what is left, best first. */
  startWithIds: string[];
}

export function evaluateStackBudget(items: readonly SupplementItem[], profile: NutritionProfile): StackBudget {
  const ranked = rankSupplements(items, profile);
  const budget = positive(profile.monthlySuppBudget);
  const stack = ranked.filter(({ item }) => item.isActiveInStack);
  const cost = ({ roi }: RankedSupplement) => roi.monthlyCost ?? 0;
  const stackMonthlyTotal = Math.round(stack.reduce((sum, entry) => sum + cost(entry), 0) * 100) / 100;
  const isOverBudget = stackMonthlyTotal > budget;

  const trimmed: RankedSupplement[] = [];
  if (isOverBudget) {
    let total = stackMonthlyTotal;
    for (const entry of stack.slice(1).reverse()) {
      if (total <= budget) break;
      if (cost(entry) === 0) continue; // Dropping it would save nothing we know of.
      trimmed.push(entry);
      total -= cost(entry);
    }
    // A big item may have freed more than was needed: the best of the small ones can stay.
    for (const entry of [...trimmed].reverse()) {
      if (entry.roi.verdict !== 'skip' && total + cost(entry) <= budget) {
        trimmed.splice(trimmed.indexOf(entry), 1);
        total += cost(entry);
      }
    }
  }

  const startWithIds: string[] = [];
  let left = budget - stackMonthlyTotal;
  for (const [index, entry] of ranked.entries()) {
    if (entry.item.isActiveInStack || entry.roi.verdict !== 'essential') continue;
    // The very best is worth naming even when money is tight. Anything after it has to fit.
    if (index > 0 && (entry.roi.monthlyCost === undefined || cost(entry) > left)) continue;
    startWithIds.push(entry.item.id);
    left -= cost(entry);
  }

  return {
    ranked,
    budget,
    stackMonthlyTotal,
    budgetRemaining: Math.round((budget - stackMonthlyTotal) * 100) / 100,
    isOverBudget,
    unpricedIds: stack.filter(({ roi }) => roi.monthlyCost === undefined).map(({ item }) => item.id),
    suggestedTrimIds: trimmed.map(({ item }) => item.id),
    startWithIds,
  };
}

// --- Caffeine ---

export const CAFFEINE_CUTOFF_HOURS = 8;
/** General caution line for healthy adults. Sensitivity varies, so it is never a medical rule. */
export const DAILY_CAFFEINE_CAUTION_MG = 400;
/** Less than this in one go, such as a piece of chocolate, is not worth a warning. */
export const LATE_CAFFEINE_MIN_MG = 30;

const DAY_MINUTES = 1440;
/** Still counts as the same night, for someone up later than usual. */
const NIGHT_MINUTES = 5 * 60;

export interface CaffeineTiming {
  cutoffHour: number; // 0..23
  /** Inside the 8 hours before bedtime. The cutoff minute itself counts, bedtime does not. */
  isAfterCutoff: boolean;
  /** Bedtime has come, up to 5 hours ago. */
  isPastBedtime: boolean;
  minutesUntilBedtime: number; // 0 once it has passed
  hoursUntilBedtime: number; // To the nearest half hour
  minutesUntilCutoff: number; // 0 from the cutoff until the night is over
}

/** Minutes since midnight on the user's clock. */
function minuteOfDay(at: Date | string): number {
  if (at instanceof Date) return at.getHours() * 60 + at.getMinutes();
  const [hours = 0, minutes = 0] = at.split(':').map(Number);
  return (((hours * 60 + minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES || 0;
}

/** `at` is `HH:mm` or a date, read in local time. Works for bedtimes on either side of midnight. */
export function evaluateCaffeineTiming(at: Date | string, bedtimeHour: number): CaffeineTiming {
  const bedtime = Number.isFinite(bedtimeHour) ? ((Math.floor(bedtimeHour) % 24) + 24) % 24 : 23;
  const cutoffHour = (bedtime - CAFFEINE_CUTOFF_HOURS + 24) % 24;
  const now = minuteOfDay(at);
  const untilBedtime = (bedtime * 60 - now + DAY_MINUTES) % DAY_MINUTES;
  const sinceBedtime = (now - bedtime * 60 + DAY_MINUTES) % DAY_MINUTES;
  const isAfterCutoff = untilBedtime > 0 && untilBedtime <= CAFFEINE_CUTOFF_HOURS * 60;
  const isPastBedtime = sinceBedtime < NIGHT_MINUTES;
  const minutesUntilBedtime = isPastBedtime ? 0 : untilBedtime;
  return {
    cutoffHour,
    isAfterCutoff,
    isPastBedtime,
    minutesUntilBedtime,
    hoursUntilBedtime: Math.round(minutesUntilBedtime / 30) / 2,
    minutesUntilCutoff: isAfterCutoff || isPastBedtime ? 0 : untilBedtime - CAFFEINE_CUTOFF_HOURS * 60,
  };
}

/** Too close to sleep, or already past it. */
export const isLateForCaffeine = (timing: CaffeineTiming) => timing.isAfterCutoff || timing.isPastBedtime;

export interface CaffeineEntry {
  date: ISODate;
  mg: number;
  /** Missing for a dose ticked on a later day. */
  timestamp?: string;
}

const servingsOf = ({ servings }: HiddenIntakeLog) => positive(servings);

/** Drinks, snacks and caffeinated supplements in one list. */
export function caffeineEntries(
  hiddenLogs: readonly HiddenIntakeLog[],
  supplementLogs: readonly SupplementLog[],
): CaffeineEntry[] {
  return [
    ...hiddenLogs.map((log) => ({
      date: log.date,
      mg: positive(log.estCaffeineMg) * servingsOf(log),
      timestamp: log.timestamp,
    })),
    ...supplementLogs
      .filter(({ taken }) => taken)
      .map((log) => ({ date: log.date, mg: positive(log.caffeineMg), timestamp: log.takenAt })),
  ].filter(({ mg }) => mg > 0);
}

export interface CaffeineDay {
  totalMg: number;
  isOverDaily: boolean;
  /** Taken that day inside the 8 hour window, or after bedtime. */
  lateMg: number;
}

export function summarizeCaffeineDay(
  entries: readonly CaffeineEntry[],
  date: ISODate,
  bedtimeHour: number,
): CaffeineDay {
  const today = entries.filter((entry) => entry.date === date);
  const sum = (list: readonly CaffeineEntry[]) => Math.round(list.reduce((total, { mg }) => total + mg, 0));
  const totalMg = sum(today);
  return {
    totalMg,
    isOverDaily: totalMg > DAILY_CAFFEINE_CAUTION_MG,
    lateMg: sum(
      today.filter(
        ({ mg, timestamp }) =>
          mg >= LATE_CAFFEINE_MIN_MG &&
          timestamp !== undefined &&
          isLateForCaffeine(evaluateCaffeineTiming(new Date(timestamp), bedtimeHour)),
      ),
    ),
  };
}

/** Caffeine taken since tonight's cutoff, which may have been before midnight. 0 while the window is closed. */
export function caffeineSinceCutoff(entries: readonly CaffeineEntry[], now: Date, bedtimeHour: number): number {
  const timing = evaluateCaffeineTiming(now, bedtimeHour);
  if (!isLateForCaffeine(timing)) return 0;
  const sinceCutoff = (minuteOfDay(now) - timing.cutoffHour * 60 + DAY_MINUTES) % DAY_MINUTES;
  const start = now.getTime() - (sinceCutoff + 1) * 60_000;
  return Math.round(
    entries
      .filter(({ mg, timestamp }) => {
        const time = timestamp === undefined ? NaN : Date.parse(timestamp);
        return mg >= LATE_CAFFEINE_MIN_MG && time > start && time <= now.getTime();
      })
      .reduce((total, { mg }) => total + mg, 0),
  );
}

// --- Hidden intake ---

export type IntakeGroup = 'sauces' | 'cheese' | 'sweets' | 'drinks' | 'snacks';

export const INTAKE_GROUPS: readonly IntakeGroup[] = ['sweets', 'sauces', 'cheese', 'drinks', 'snacks'];

export const GROUP_OF_CATEGORY: Record<HiddenIntakeLog['category'], IntakeGroup> = {
  sauce: 'sauces',
  cheese: 'cheese',
  sweets: 'sweets',
  energy_drink: 'drinks',
  sugar_drink: 'drinks',
  coffee_addon: 'drinks',
  snack: 'snacks',
};

export interface IntakeTotals {
  kcal: number;
  sugarG: number;
  caffeineMg: number;
}

export interface HiddenIntakeSummary {
  today: IntakeTotals;
  week: IntakeTotals;
  weekByGroup: Record<IntakeGroup, IntakeTotals>;
  /** Oldest first, always 7 entries. */
  days: { date: ISODate; totals: IntakeTotals }[];
  /** Days from the first entry of the window to today. 0 when it is empty. */
  coveredDays: number;
  /** The same pace over a full week. */
  projectedWeeklyKcal: number;
}

/** One decimal: enough for half servings, and free of floating point dust. */
const tidy = (value: number) => Math.round(value * 10) / 10;

export function intakeTotals(logs: readonly HiddenIntakeLog[]): IntakeTotals {
  const sum = (pick: (log: HiddenIntakeLog) => number) =>
    tidy(logs.reduce((total, log) => total + positive(pick(log)) * servingsOf(log), 0));
  return {
    kcal: sum((log) => log.estKcal),
    sugarG: sum((log) => log.estSugarG),
    caffeineMg: sum((log) => log.estCaffeineMg),
  };
}

export const SUMMARY_DAYS = 7;

/** Today and the 7 days ending today. */
export function summarizeHiddenIntake(logs: readonly HiddenIntakeLog[], today: ISODate): HiddenIntakeSummary {
  const dates = Array.from({ length: SUMMARY_DAYS }, (_, index) => addDays(today, index - SUMMARY_DAYS + 1));
  const inWindow = logs.filter(({ date }) => dates.includes(date));
  const week = intakeTotals(inWindow);
  const first = dates.findIndex((date) => inWindow.some((log) => log.date === date));
  const coveredDays = first < 0 ? 0 : SUMMARY_DAYS - first;
  return {
    today: intakeTotals(inWindow.filter(({ date }) => date === today)),
    week,
    weekByGroup: Object.fromEntries(
      INTAKE_GROUPS.map((group) => [
        group,
        intakeTotals(inWindow.filter(({ category }) => GROUP_OF_CATEGORY[category] === group)),
      ]),
    ) as Record<IntakeGroup, IntakeTotals>,
    days: dates.map((date) => ({ date, totals: intakeTotals(inWindow.filter((log) => log.date === date)) })),
    coveredDays,
    projectedWeeklyKcal: coveredDays === 0 ? 0 : Math.round((week.kcal / coveredDays) * SUMMARY_DAYS),
  };
}

// --- Adherence ---

export interface SupplementAdherence {
  takenCount: number; // Out of the 7 days ending today
  targetCount: number; // Fewer than 7 for training-day supplements
  /** Days in a row up to today, or up to yesterday while today is still open. */
  streak: number;
}

export function computeSupplementAdherence(
  logs: readonly SupplementLog[],
  stack: readonly SupplementItem[],
  today: ISODate,
): Record<string, SupplementAdherence> {
  return Object.fromEntries(
    stack.map(({ id, weeklyServings }) => {
      const taken = new Set(logs.filter((log) => log.supplementId === id && log.taken).map(({ date }) => date));
      let takenCount = 0;
      for (let ago = 0; ago < SUMMARY_DAYS; ago += 1) if (taken.has(addDays(today, -ago))) takenCount += 1;
      let streak = 0;
      let day = taken.has(today) ? today : addDays(today, -1);
      while (taken.has(day)) {
        streak += 1;
        day = addDays(day, -1);
      }
      const target = Math.round(positive(weeklyServings) || DEFAULT_WEEKLY_SERVINGS);
      return [id, { takenCount, targetCount: Math.min(SUMMARY_DAYS, Math.max(1, target)), streak }];
    }),
  );
}

/** Local date and `HH:mm` to a stored timestamp. */
export const toTimestamp = (date: ISODate, time: string) => new Date(`${date}T${time}:00`).toISOString();

export function clockOf(at: Date | string): { date: ISODate; time: string } {
  const value = typeof at === 'string' ? new Date(at) : at;
  const pad = (part: number) => String(part).padStart(2, '0');
  return { date: toISODate(value), time: `${pad(value.getHours())}:${pad(value.getMinutes())}` };
}
