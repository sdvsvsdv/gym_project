import type { JointLevel, Readiness, VolumeStatus, VolumeWindow } from '../../engine/volumeEngine.ts';
import type { PainReport } from '../../db/types.ts';

export const WINDOW_LABELS: Record<VolumeWindow, string> = {
  last7: 'آخر 7 أيام',
  prev7: 'الأسبوع اللي فات',
  last14: 'آخر 14 يوم',
};

export const STATUS_LABELS: Record<VolumeStatus, string> = {
  low: 'ناقص / قليل',
  ok: 'في المدى المناسب',
  high: 'عالي شوية',
};

/** Amber means fatigue. Red stays reserved for pain red flags. */
export const STATUS_COLORS: Record<VolumeStatus, string> = {
  low: 'text-ink-muted',
  ok: 'text-accent',
  high: 'text-caution',
};

export const READINESS_LABELS: Record<Readiness, string> = {
  ready: 'جاهز',
  recovering: 'بيستشفي',
  fatigued: 'مجهد محلياً',
};

export const JOINT_LEVEL_LABELS: Record<JointLevel, string> = { low: 'خفيف', moderate: 'متوسط', high: 'عالي' };

export const SYMPTOM_LABELS: Record<PainReport['symptomType'], string> = {
  tightness: 'شد',
  soreness: 'وجع عضلة',
  fatigue: 'إرهاق',
  sharp_pain: 'وجع حاد',
  numbness: 'تنميل أو كهربا',
  instability: 'إن المفصل بيخون',
  pop_swelling: 'طقّة أو ورم',
};

/** Shades of one colour, strongest for direct work. */
export const PART_COLORS = { direct: 'bg-accent', synergist: 'bg-accent/65', stabilizer: 'bg-accent/35' };

/** Factors make quarters at the smallest: `6.25`, `6.5`, `6`. */
export const formatSets = (sets: number) => String(Math.round(sets * 100) / 100);

export function daysAgoLabel(days: number): string {
  if (days === 0) return 'النهارده';
  if (days === 1) return 'إمبارح';
  if (days === 2) return 'من يومين';
  return `من ${days} ${days <= 10 ? 'أيام' : 'يوم'}`;
}
