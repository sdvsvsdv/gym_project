import { DISCIPLINE_LABELS, WEEKDAYS } from '../../config/profileOptions.ts';
import type { EvidenceGrade, ISODate, SupplementItem, UserProfile } from '../../db/types.ts';
import type { CaffeineTiming, IntakeGroup, RoiVerdict, SupplementRoi } from '../../engine/nutritionEngine.ts';
import { addDays, weekdayOf } from '../../utils/dates.ts';

export const VERDICT_LABELS: Record<RoiVerdict, string> = {
  essential: 'أساسي ويستاهل',
  useful: 'مفيد لو الميزانية تسمح',
  situational: 'اختياري',
  skip: 'مش أولوية — الأكل أوفر',
};

export const VERDICT_STYLES: Record<RoiVerdict, string> = {
  essential: 'bg-accent/15 text-accent',
  useful: 'bg-guide/15 text-guide',
  situational: 'bg-surface-raised text-ink',
  skip: 'bg-caution/15 text-caution',
};

const EVIDENCE_LABELS: Record<EvidenceGrade, string> = {
  strong: 'الدليل قوي',
  moderate: 'الدليل متوسط',
  weak: 'الدليل ضعيف',
  myth: 'خرافة',
  safety_caution: 'محتاج حذر',
};

export function evidenceLabel({ isCustom, isNeedBased, evidenceGrade }: SupplementItem): string {
  if (isCustom) return 'من غير تقييم علمي';
  return isNeedBased ? 'حسب احتياجك' : EVIDENCE_LABELS[evidenceGrade];
}

export function goalNote({ goalMatch, mainGoal }: SupplementRoi): string {
  const goal = DISCIPLINE_LABELS[mainGoal].name;
  if (goalMatch >= 0.75) return `راكب على هدفك (${goal})`;
  return goalMatch >= 0.4 ? `بيفيد هدفك شوية (${goal})` : `بعيد عن هدفك (${goal})`;
}

export const GROUP_LABELS: Record<IntakeGroup, string> = {
  sweets: 'سكر وحلويات',
  sauces: 'صوصات وزيوت',
  cheese: 'أجبان ودهون',
  drinks: 'مشروبات وكافيين',
  snacks: 'سناكس',
};

type Currency = UserProfile['currency'];
export const CURRENCY_LABELS: Record<Currency, string> = { EGP: 'جنيه', USD: 'دولار' };

const number = (value: number, digits = 0) => value.toLocaleString('en-US', { maximumFractionDigits: digits });

export const money = (value: number, currency: Currency) =>
  `${number(value, currency === 'USD' ? 2 : 0)}\u00a0${CURRENCY_LABELS[currency]}`;

/** Number with a Latin unit, kept in reading order inside Arabic text: `65 mg`. */
export const amount = (value: number, unit: 'mg' | 'g' | 'kcal') =>
  `\u2066${number(value, unit === 'g' ? 1 : 0)}\u00a0${unit}\u2069`;

/** `3 أيام`, `يومين`, `11 يوم`. */
function counted(count: number, one: string, two: string, few: string): string {
  if (count === 1) return one;
  if (count === 2) return two;
  return `${count} ${count >= 3 && count <= 10 ? few : one}`;
}

export const daysLabel = (count: number) => counted(count, 'يوم', 'يومين', 'أيام');

/** To the nearest half hour, or in minutes when less than an hour is left. */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return counted(minutes, 'دقيقة', 'دقيقتين', 'دقايق');
  const halves = Math.round(minutes / 30);
  const hours = counted(Math.floor(halves / 2), 'ساعة', 'ساعتين', 'ساعات');
  return halves % 2 ? `${hours} ونص` : hours;
}

/** `HH:mm` as people say it: `6:30 م`. */
export function clockLabel(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}\u00a0${hours < 12 ? 'ص' : 'م'}`;
}

export function caffeineStatus(timing: CaffeineTiming): string {
  if (timing.isPastBedtime) return 'ده وقت نومك، فبلاش كافيين دلوقتي';
  if (timing.isAfterCutoff) return `وقت الكافيين خلص — نومك بعد ${durationLabel(timing.minutesUntilBedtime)}`;
  return `فاضل ${durationLabel(timing.minutesUntilCutoff)} على حد الكافيين (${clockLabel(`${timing.cutoffHour}:00`)})`;
}

export function dayLabel(date: ISODate, today: ISODate): string {
  if (date === today) return 'النهارده';
  return date === addDays(today, -1) ? 'امبارح' : WEEKDAYS[weekdayOf(date)]!;
}
