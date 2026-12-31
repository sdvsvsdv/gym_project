import { DISCIPLINES, type GoalMix } from '../engine/goalMix.ts';
import type { AddonFocus, Big3Family, Discipline, EquipmentTag } from '../db/types.ts';

export const DISCIPLINE_LABELS: Record<Discipline, { name: string; hint: string }> = {
  powerlifting: { name: 'Powerlifting', hint: 'أرقام أعلى في الـ\u00a0Big 3' },
  bodybuilding: { name: 'Bodybuilding', hint: 'حجم العضلة وشكلها' },
  crossfit: { name: 'CrossFit', hint: 'لياقة ونَفَس' },
  hybrid: { name: 'Hybrid', hint: 'قوة وجري مع بعض' },
};

export const BALANCED_MIX: GoalMix = { powerlifting: 25, bodybuilding: 25, crossfit: 25, hybrid: 25 };

export const MIX_PRESETS: readonly { label: string; mix: GoalMix }[] = [
  { label: 'متوازن', mix: BALANCED_MIX },
  { label: 'باور + بادي بيلدنج', mix: { powerlifting: 50, bodybuilding: 50, crossfit: 0, hybrid: 0 } },
  { label: 'Powerlifting', mix: { powerlifting: 100, bodybuilding: 0, crossfit: 0, hybrid: 0 } },
  { label: 'Bodybuilding', mix: { powerlifting: 0, bodybuilding: 100, crossfit: 0, hybrid: 0 } },
  { label: 'CrossFit', mix: { powerlifting: 0, bodybuilding: 0, crossfit: 100, hybrid: 0 } },
];

export const ADDON_LABELS: Record<AddonFocus, string> = {
  mobility: 'مرونة وحركة',
  grip: 'قوة المسكة',
  core: 'البطن والـ\u00a0Core',
  compounds: 'تمارين مركّبة أكتر',
};

export const EQUIPMENT_LABELS: Record<EquipmentTag, string> = {
  barbell: 'بار',
  dumbbell: 'دامبلز',
  kettlebell: 'Kettlebell',
  cable: 'كابل',
  machine: 'أجهزة',
  smith: 'Smith',
  bench: 'بنش',
  rack: 'Rack',
  pullup_bar: 'عقلة',
  bands: 'أساتك',
  bodyweight: 'وزن الجسم',
  chest_support_pad: 'سنادة صدر',
  belt: 'حزام',
  straps: 'Straps',
};

export const FULL_GYM: readonly EquipmentTag[] = [
  'barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'smith',
  'bench', 'rack', 'pullup_bar', 'bands', 'bodyweight', 'chest_support_pad',
];

export const EQUIPMENT_PRESETS: readonly { label: string; tags: readonly EquipmentTag[] }[] = [
  { label: 'جيم كامل', tags: FULL_GYM },
  { label: 'بيت بسيط / دامبلز', tags: ['dumbbell', 'bench', 'bands', 'bodyweight'] },
  { label: 'أوزان جسم', tags: ['bodyweight'] },
];

export const BIG3_LABELS: Record<Big3Family, string> = {
  squat: 'Squat',
  bench: 'Bench Press',
  deadlift: 'Deadlift',
};

/** Index matches `UserProfile.preferredDays`: 0 is Sunday. */
export const WEEKDAYS: readonly string[] = [
  'الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت',
];

export const DAYS_PER_WEEK = [2, 3, 4, 5, 6] as const;

/** Suggested split of the week, resting on Friday whenever possible. */
export function suggestedDays(daysPerWeek: number): number[] {
  const byCount: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 3, 4, 6],
    6: [0, 1, 2, 3, 4, 6],
  };
  return byCount[daysPerWeek] ?? [];
}

/** Short summary, largest share first: `Powerlifting 60% · CrossFit 40%`. */
export function describeMix(mix: GoalMix): string {
  return DISCIPLINES.filter((key) => mix[key] > 0)
    .sort((a, b) => mix[b] - mix[a])
    .map((key) => `${DISCIPLINE_LABELS[key].name}\u00a0${mix[key]}%`)
    .join(' · ');
}
