import type { EquipmentTag, Exercise, MovementPattern, MuscleGroup } from '../db/types.ts';
import { normalizeText, toWords } from '../utils/text.ts';

export const LIBRARY_GROUPS = ['all', 'big3', 'core', 'supported', 'minor', 'custom'] as const;
export type LibraryGroup = (typeof LIBRARY_GROUPS)[number];

export interface LibraryFilter {
  query: string;
  group: LibraryGroup;
  pattern?: MovementPattern;
  equipment?: EquipmentTag;
  /** Trained at factor 0.5 or more. Exercises that hit it directly come first. */
  muscle?: MuscleGroup;
}

const CORE_MUSCLES: ReadonlySet<MuscleGroup> = new Set(['abs', 'obliques', 'deep_core']);

/** Core lifts by pattern, plus carries and holds whose main work is the trunk. */
export function isCoreExercise({ movementPattern, muscleWeights }: Exercise): boolean {
  return (
    movementPattern === 'core_anti_extension' ||
    movementPattern === 'core_rotation' ||
    muscleWeights.some(({ muscle, factor }) => factor === 1 && CORE_MUSCLES.has(muscle))
  );
}

const GROUP_TESTS: Record<LibraryGroup, (exercise: Exercise) => boolean> = {
  all: () => true,
  big3: ({ big3Family }) => big3Family !== undefined,
  core: isCoreExercise,
  supported: ({ isSupported }) => isSupported,
  minor: ({ isMinorAccessory }) => isMinorAccessory === true,
  custom: ({ isCustom }) => isCustom === true,
};

interface Haystack {
  /** The two display names, then the aliases. */
  names: string[];
  words: string[];
}

const haystacks = new WeakMap<Exercise, Haystack>();

function haystackOf(exercise: Exercise): Haystack {
  let entry = haystacks.get(exercise);
  if (!entry) {
    const names = [exercise.nameAr, exercise.nameEn, ...(exercise.aliases ?? [])];
    entry = { names: names.map(normalizeText), words: names.flatMap(toWords) };
    haystacks.set(exercise, entry);
  }
  return entry;
}

/** 0 when a typed word is missing. Whole names rank above word starts, and those above fragments. */
function relevance(exercise: Exercise, query: string, terms: readonly string[]): number {
  const { names, words } = haystackOf(exercise);
  if (names.includes(query)) return 5;
  if (names.slice(0, 2).some((name) => name.startsWith(query))) return 4;
  if (names.some((name) => name.startsWith(query))) return 3;
  if (terms.every((term) => words.some((word) => word.startsWith(term)))) return 2;
  return terms.every((term) => term.length > 2 && words.some((word) => word.includes(term))) ? 1 : 0;
}

/** Exercises that pass every filter, best match first. Without a query the library order is kept. */
export function filterExercises(exercises: readonly Exercise[], filter: LibraryFilter): Exercise[] {
  const { muscle } = filter;
  const inFilter = exercises.filter(
    (exercise) =>
      GROUP_TESTS[filter.group](exercise) &&
      (filter.pattern === undefined || exercise.movementPattern === filter.pattern) &&
      (filter.equipment === undefined || exercise.equipment.includes(filter.equipment)) &&
      (muscle === undefined || exercise.primaryMuscles.includes(muscle)),
  );
  if (muscle !== undefined) {
    const factor = ({ muscleWeights }: Exercise) =>
      muscleWeights.find((weight) => weight.muscle === muscle)?.factor ?? 0;
    inFilter.sort((a, b) => factor(b) - factor(a));
  }
  const terms = toWords(filter.query);
  if (terms.length === 0) return inFilter;
  const query = normalizeText(filter.query);
  return inFilter
    .map((exercise) => ({ exercise, score: relevance(exercise, query, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ exercise }) => exercise);
}
