import { BALANCED_MIX, FULL_GYM, suggestedDays } from '../../config/profileOptions.ts';
import type { Big3Family, UserProfile } from '../../db/types.ts';
import { normalizeMix } from '../../engine/goalMix.ts';
import { fromKg, parseNumber, toKg, type WeightUnit } from '../../utils/numbers.ts';

export const NICKNAME_MAX = 30;
/** Used when the user skips. Reads naturally after «يا». */
const DEFAULT_NICKNAME = 'بطل';

type BodyFeel = 'short' | 'avg' | 'long';

/** Form state. Numbers stay as typed, and weights are in the chosen unit until saved. */
export interface ProfileDraft
  extends Pick<
    UserProfile,
    | 'nickname'
    | 'preferredTone'
    | 'unit'
    | 'bedtimeHour'
    | 'goalMix'
    | 'addons'
    | 'daysPerWeek'
    | 'preferredDays'
    | 'availableEquipment'
    | 'currency'
  > {
  budget: string;
  weight: string;
  height: string;
  femurFeel?: BodyFeel;
  armFeel?: BodyFeel;
  squat: string;
  bench: string;
  deadlift: string;
}

export type NumberFieldName = 'budget' | 'weight' | 'height' | Big3Family;
export type DraftErrors = Partial<Record<'nickname' | NumberFieldName, string>>;

const WEIGHT_FIELDS = ['weight', 'squat', 'bench', 'deadlift'] as const;

export function createDraft(profile?: UserProfile): ProfileDraft {
  if (!profile) {
    return {
      nickname: '',
      preferredTone: 'egyptian_coach',
      unit: 'kg',
      bedtimeHour: 23,
      goalMix: BALANCED_MIX,
      addons: [],
      daysPerWeek: 4,
      preferredDays: suggestedDays(4),
      availableEquipment: [...FULL_GYM],
      currency: 'EGP',
      budget: '',
      weight: '',
      height: '',
      squat: '',
      bench: '',
      deadlift: '',
    };
  }
  const { unit, bodyStats, estimated1RM } = profile;
  const weightText = (kg?: number) => (kg === undefined ? '' : String(fromKg(kg, unit)));
  return {
    nickname: profile.nickname,
    preferredTone: profile.preferredTone,
    unit,
    bedtimeHour: profile.bedtimeHour,
    goalMix: normalizeMix(profile.goalMix),
    addons: profile.addons,
    daysPerWeek: profile.daysPerWeek,
    preferredDays: profile.preferredDays,
    availableEquipment: profile.availableEquipment,
    currency: profile.currency,
    budget: profile.monthlySuppBudget ? String(profile.monthlySuppBudget) : '',
    weight: weightText(bodyStats?.weightKg),
    height: bodyStats?.heightCm === undefined ? '' : String(bodyStats.heightCm),
    femurFeel: bodyStats?.femurFeel,
    armFeel: bodyStats?.armFeel,
    squat: weightText(estimated1RM.squat),
    bench: weightText(estimated1RM.bench),
    deadlift: weightText(estimated1RM.deadlift),
  };
}

/** Switches units and converts whatever was already typed. */
export function changeUnit(draft: ProfileDraft, unit: WeightUnit): ProfileDraft {
  if (unit === draft.unit) return draft;
  const next = { ...draft, unit };
  for (const field of WEIGHT_FIELDS) {
    const value = parseNumber(draft[field]);
    if (value !== undefined) next[field] = String(fromKg(toKg(value, draft.unit), unit));
  }
  return next;
}

export type DaysFields = Pick<ProfileDraft, 'daysPerWeek' | 'preferredDays'>;

/** Follows the suggested days until the user picks their own. */
export function changeDaysPerWeek(draft: DaysFields, daysPerWeek: number): DaysFields {
  const untouched = draft.preferredDays.join() === suggestedDays(draft.daysPerWeek).join();
  return {
    daysPerWeek,
    preferredDays: untouched ? suggestedDays(daysPerWeek) : draft.preferredDays,
  };
}

export function withDefaultNickname(draft: ProfileDraft): ProfileDraft {
  return draft.nickname.trim() ? draft : { ...draft, nickname: DEFAULT_NICKNAME };
}

// --- Validation ---

function rangeError(text: string, min: number, max: number, label: string, unit: string) {
  if (!text.trim()) return undefined;
  const value = parseNumber(text);
  if (value === undefined) return 'اكتب رقم بس، من غير حروف أو سالب.';
  if (value < min || value > max) return `${label} المفروض يبقى من ${min} لـ ${max} ${unit}.`;
  return undefined;
}

export function validateDraft(draft: ProfileDraft): DraftErrors {
  const { unit, currency } = draft;
  const limit = (kg: number) => Math.round(fromKg(kg, unit));
  const weightError = (text: string, minKg: number, maxKg: number, label: string) =>
    rangeError(text, limit(minKg), limit(maxKg), label, unit);

  const errors: DraftErrors = {
    nickname: draft.nickname.trim() ? undefined : 'قولي أناديك بإيه الأول.',
    budget: rangeError(draft.budget, 0, 100_000, 'المبلغ', currency === 'EGP' ? 'جنيه' : 'دولار'),
    weight: weightError(draft.weight, 30, 300, 'الوزن'),
    height: rangeError(draft.height, 120, 230, 'الطول', 'سم'),
    squat: weightError(draft.squat, 10, 600, 'الرقم'),
    bench: weightError(draft.bench, 10, 600, 'الرقم'),
    deadlift: weightError(draft.deadlift, 10, 600, 'الرقم'),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

// --- Save ---

/** Drops empty fields, so the stored row and its backup look the same. */
function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/** Expects a draft without errors. `existing` keeps fields the wizard does not show. */
export function toProfile(draft: ProfileDraft, existing?: UserProfile): UserProfile {
  const kg = (text: string) => {
    const value = parseNumber(text);
    return value === undefined ? undefined : toKg(value, draft.unit);
  };
  const bodyStats = compact({
    weightKg: kg(draft.weight),
    heightCm: parseNumber(draft.height),
    femurFeel: draft.femurFeel,
    armFeel: draft.armFeel,
  });
  return compact<UserProfile>({
    id: 'me',
    nickname: draft.nickname.trim(),
    preferredTone: draft.preferredTone,
    goalMix: draft.goalMix,
    addons: draft.addons,
    daysPerWeek: draft.daysPerWeek,
    preferredDays: draft.preferredDays,
    // Body weight needs nothing, so it is the floor when nothing is picked.
    availableEquipment: draft.availableEquipment.length ? draft.availableEquipment : ['bodyweight'],
    bodyStats: Object.keys(bodyStats).length ? bodyStats : undefined,
    estimated1RM: compact({
      squat: kg(draft.squat),
      bench: kg(draft.bench),
      deadlift: kg(draft.deadlift),
    }),
    monthlySuppBudget: parseNumber(draft.budget) ?? 0,
    currency: draft.currency,
    bedtimeHour: draft.bedtimeHour,
    unit: draft.unit,
    activeProgramId: existing?.activeProgramId,
    updatedAt: new Date().toISOString(),
  });
}
