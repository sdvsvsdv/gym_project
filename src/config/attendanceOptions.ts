import { CircleCheck, CircleMinus, Footprints, MoonStar, type LucideIcon } from 'lucide-react';
import type { AttendanceEntry } from '../db/types.ts';
import type { AttendanceStatus } from '../engine/attendance.ts';
import type { RecoveryStatus } from '../engine/coachRules.ts';

/** In the order of the check-in buttons. A missed day gets no warning colour: it is not a fault. */
export const ATTENDANCE_STATUSES: Record<AttendanceStatus, { label: string; icon: LucideIcon; saved: string }> = {
  trained: { label: 'اتمرنت', icon: CircleCheck, saved: 'عاش! التمرينة اتسجلت.' },
  rest: { label: 'يوم راحة', icon: MoonStar, saved: 'يوم الراحة اتسجل.' },
  missed: { label: 'فوّت اليوم', icon: CircleMinus, saved: 'اتسجل، ولا يهمك.' },
  active_recovery: { label: 'استشفاء خفيف', icon: Footprints, saved: 'الاستشفاء اتسجل. حلو كده.' },
};

export type ScoreField = 'sleepScore' | 'energyScore' | 'sorenessScore';

/** Meaning of 1 to 5 for each score. */
export const SCORES: Record<ScoreField, { label: string; levels: readonly string[] }> = {
  sleepScore: { label: 'النوم', levels: ['تعبان أوي', 'قليل', 'نص نص', 'كويس', 'ممتاز'] },
  energyScore: { label: 'الطاقة', levels: ['تعبان أوي', 'واطية', 'نص نص', 'كويسة', 'ممتازة'] },
  sorenessScore: { label: 'شد العضلات', levels: ['مفيش شد', 'خفيف', 'متوسط', 'واضح', 'شد قوي'] },
};

export const MISS_REASONS: Record<NonNullable<AttendanceEntry['missReason']>, string> = {
  busy: 'مشغول',
  tired: 'تعبان',
  sick: 'عيا',
  other: 'حاجة تانية',
};

export const MISSED_DAY_PLANS: Record<NonNullable<AttendanceEntry['rescheduleChoice']>, string> = {
  shift_forward: 'رحّل الجدول لقدام',
  shorten: 'تمرينة مختصرة بكرة',
  skip_day: 'عدّي اليوم ده',
};

/** Amber means fatigue. Red stays reserved for pain red flags. */
export const RECOVERY_BADGES: Record<RecoveryStatus, { label: string; className: string }> = {
  fresh: { label: 'فايق', className: 'bg-accent/15 text-accent' },
  moderate: { label: 'متوسط', className: 'bg-surface-raised text-ink' },
  low: { label: 'محتاج راحة', className: 'bg-caution/15 text-caution' },
  deload_hint: { label: 'وقت Deload', className: 'bg-caution/15 text-caution' },
  unknown: { label: 'لسه ماعرفش حالتك', className: 'bg-surface-raised text-ink-muted' },
};
