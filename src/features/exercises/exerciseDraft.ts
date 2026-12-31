import { derivePrimaryMuscles } from '../../db/primaryMuscles.ts';
import { SEED_EXERCISES } from '../../db/seedExercises.ts';
import type { EquipmentTag, Exercise, MovementPattern, MuscleGroup, MuscleWeight } from '../../db/types.ts';
import { closestTemplate, type ParsedExercise } from '../../engine/exerciseParser.ts';
import { safeHttpUrl } from '../../utils/urls.ts';

/** Parts of a custom exercise the form does not show. They hold only for the same movement. */
type Inherited = Pick<
  Exercise,
  'movementPattern' | 'svgTemplateId' | 'svgMeta' | 'jointStress' | 'painRiskAreas' | 'directSwapIds' | 'supportedSwapIds'
>;

export interface ExerciseDraft {
  nameAr: string;
  nameEn: string;
  sourceUrl: string;
  caption: string;
  mediaUrl: string;
  localRefNote: string;
  pattern: MovementPattern;
  muscles: Partial<Record<MuscleGroup, MuscleWeight['factor']>>;
  equipment: EquipmentTag[];
  isSupported: boolean;
  isCompound: boolean;
  cnsCost: Exercise['cnsCost'];
  inherited?: Inherited;
}

const muscleMap = (weights: readonly MuscleWeight[]): ExerciseDraft['muscles'] =>
  Object.fromEntries(weights.map(({ muscle, factor }) => [muscle, factor]));

export function createExerciseDraft(exercise?: Exercise): ExerciseDraft {
  return {
    nameAr: exercise?.nameAr ?? '',
    nameEn: exercise?.nameEn ?? '',
    sourceUrl: exercise?.sourceUrl ?? '',
    caption: exercise?.captionText ?? '',
    mediaUrl: exercise?.mediaUrl ?? '',
    localRefNote: exercise?.localRefNote ?? '',
    pattern: exercise?.movementPattern ?? 'isolation',
    muscles: muscleMap(exercise?.muscleWeights ?? []),
    equipment: exercise?.equipment ?? [],
    isSupported: exercise?.isSupported ?? false,
    isCompound: exercise?.isCompound ?? false,
    cnsCost: exercise?.cnsCost ?? 2,
    inherited: exercise,
  };
}

/** Fields the parser found, ready to drop into the draft. */
export function fromParsed(parsed: ParsedExercise): Partial<ExerciseDraft> {
  const base = SEED_EXERCISES.find(({ id }) => id === parsed.basedOnId);
  // An isolation diagram follows the chosen muscle, so it is worked out again when saving.
  const ownTemplate = parsed.movementPattern === 'isolation' ? '' : parsed.svgTemplateId;
  return {
    pattern: parsed.movementPattern,
    muscles: muscleMap(parsed.muscleWeights),
    equipment: parsed.equipment,
    isSupported: parsed.isSupported,
    isCompound: parsed.isCompound,
    cnsCost: parsed.cnsCost,
    inherited: {
      movementPattern: parsed.movementPattern,
      svgTemplateId: base?.svgTemplateId ?? ownTemplate,
      svgMeta: { ...base?.svgMeta, setupNotesAr: [] }, // the notes describe the base, not this exercise
      jointStress: base?.jointStress ?? {},
      painRiskAreas: base?.painRiskAreas ?? [],
      directSwapIds: base ? [base.id, ...base.directSwapIds] : [],
      supportedSwapIds: base?.supportedSwapIds ?? [],
    },
  };
}

export interface ExerciseDraftErrors {
  name?: string;
  sourceUrl?: string;
  mediaUrl?: string;
  muscles?: string;
}

const BAD_URL = 'اللينك ده مش مظبوط. انسخه تاني وهو بيبدأ بـ https.';

export function validateExerciseDraft(draft: ExerciseDraft): ExerciseDraftErrors {
  const errors: ExerciseDraftErrors = {};
  if (!draft.nameAr.trim() && !draft.nameEn.trim()) errors.name = 'اكتب اسم للتمرينة، عربي أو إنجليزي.';
  if (draft.sourceUrl.trim() && !safeHttpUrl(draft.sourceUrl)) errors.sourceUrl = BAD_URL;
  if (draft.mediaUrl.trim() && !safeHttpUrl(draft.mediaUrl)) errors.mediaUrl = BAD_URL;
  if (draft.pattern !== 'mobility' && Object.keys(draft.muscles).length === 0) {
    errors.muscles = 'اختار عضلة واحدة على الأقل.';
  }
  return errors;
}

/** The row to save. `existing` keeps its id and whatever the form does not touch. */
export function toExercise(draft: ExerciseDraft, existing?: Exercise): Exercise {
  const nameAr = draft.nameAr.trim() || draft.nameEn.trim();
  const nameEn = draft.nameEn.trim() || nameAr;
  const muscleWeights = (Object.entries(draft.muscles) as [MuscleGroup, MuscleWeight['factor']][])
    .map(([muscle, factor]): MuscleWeight => ({ muscle, factor }))
    .sort((a, b) => b.factor - a.factor);
  const inherited = draft.inherited?.movementPattern === draft.pattern ? draft.inherited : undefined;
  const sourceUrl = safeHttpUrl(draft.sourceUrl);
  const mediaUrl = safeHttpUrl(draft.mediaUrl);
  const captionText = draft.caption.trim();
  const localRefNote = draft.localRefNote.trim();

  return {
    id: existing?.id ?? `custom_${crypto.randomUUID()}`,
    nameEn,
    nameAr,
    movementPattern: draft.pattern,
    isCompound: draft.isCompound,
    isSupported: draft.isSupported,
    equipment: draft.equipment,
    muscleWeights,
    primaryMuscles: derivePrimaryMuscles(muscleWeights),
    cnsCost: draft.cnsCost,
    jointStress: inherited?.jointStress ?? {},
    svgTemplateId: inherited?.svgTemplateId || closestTemplate(draft.pattern, muscleWeights),
    ...(inherited?.svgMeta && { svgMeta: inherited.svgMeta }),
    howToStepsAr: existing?.howToStepsAr ?? [],
    commonMistakesAr: existing?.commonMistakesAr ?? [],
    directSwapIds: inherited?.directSwapIds ?? [],
    supportedSwapIds: inherited?.supportedSwapIds ?? [],
    tweakKnobs: existing?.tweakKnobs ?? [],
    warmupCueIds: existing?.warmupCueIds ?? [],
    painRiskAreas: inherited?.painRiskAreas ?? [],
    isCustom: true,
    ...(mediaUrl && { mediaUrl }),
    ...(sourceUrl && { sourceUrl }),
    ...(captionText && { captionText }),
    ...(localRefNote && { localRefNote }),
  };
}
