import { derivePrimaryMuscles } from '../db/primaryMuscles.ts';
import { SEED_EXERCISES } from '../db/seedExercises.ts';
import type {
  EquipmentTag,
  Exercise,
  MovementPattern,
  MuscleGroup,
  MuscleWeight,
} from '../db/types.ts';
import { toWords } from '../utils/text.ts';

export interface ExerciseTextInput {
  title?: string;
  caption?: string;
  sourceUrl?: string;
}

export interface ParsedExercise {
  /**
   * How much the text gave away: a known exercise, only a kind of movement, only the
   * muscles, or nothing. Shown to the user, who reviews every field before saving.
   */
  confidence: 'exercise' | 'movement' | 'muscles' | 'none';
  /** Words that led to the suggestion. */
  matched: string[];
  /** Built-in exercise the suggestion is copied from. */
  basedOnId?: string;
  nameEn: string;
  nameAr: string;
  movementPattern: MovementPattern;
  muscleWeights: MuscleWeight[];
  primaryMuscles: MuscleGroup[];
  equipment: EquipmentTag[];
  isSupported: boolean;
  isCompound: boolean;
  cnsCost: Exercise['cnsCost'];
  svgTemplateId: string;
}

type Traits = Pick<
  ParsedExercise,
  'movementPattern' | 'muscleWeights' | 'equipment' | 'isSupported' | 'isCompound' | 'cnsCost' | 'svgTemplateId'
>;

const SEED_BY_ID = new Map(SEED_EXERCISES.map((exercise) => [exercise.id, exercise]));

// --- Dictionaries ---

/** Kinds of movement that are not, by themselves, the name of a library exercise. */
interface Movement {
  phrases: string[];
  /** Copy traits from this exercise. A function picks one from what else the text says. */
  base?: string | ((clues: Clues) => string);
  traits?: Partial<Traits> & Pick<Traits, 'movementPattern' | 'muscleWeights'>;
}

interface Clues {
  load: Set<EquipmentTag>;
  muscles: Set<MuscleGroup>;
  supported: boolean;
}

const muscles = (direct: MuscleGroup[], synergist: MuscleGroup[] = [], stabilizer: MuscleGroup[] = []) => [
  ...direct.map((muscle): MuscleWeight => ({ muscle, factor: 1 })),
  ...synergist.map((muscle): MuscleWeight => ({ muscle, factor: 0.5 })),
  ...stabilizer.map((muscle): MuscleWeight => ({ muscle, factor: 0.25 })),
];

const MOVEMENTS: readonly Movement[] = [
  {
    phrases: ['row', 'rowing', 'سحب', 'تجديف', 'sa7b', 'sahb'],
    base: ({ load, supported }) => {
      if (supported) return load.has('dumbbell') ? 'incline_db_bench_row' : 'chest_supported_row_machine';
      if (load.has('dumbbell') || load.has('kettlebell')) return 'one_arm_db_row';
      return load.has('barbell') || load.has('smith') ? 'barbell_row' : 'seated_cable_row';
    },
  },
  {
    phrases: ['press', 'ضغط', 'بريس', 'da8t', 'daght'],
    base: ({ load, muscles: named }) => {
      const shoulder = named.has('front_delt') || named.has('side_delt');
      if (shoulder && !named.has('chest')) return load.has('dumbbell') ? 'seated_db_shoulder_press' : 'overhead_press';
      if (named.has('quads') || named.has('glutes')) return 'leg_press';
      return load.has('machine') ? 'machine_chest_press' : 'dumbbell_bench_press';
    },
  },
  {
    phrases: ['push up', 'pushup', 'press up', 'بوش اب', 'ضغط ارضي', 'ضغط الارض'],
    traits: {
      movementPattern: 'horizontal_push',
      muscleWeights: muscles(['chest'], ['triceps', 'front_delt'], ['abs']),
      equipment: ['bodyweight'],
      isCompound: true,
      cnsCost: 2,
    },
  },
  {
    phrases: ['chest fly', 'fly', 'flye', 'pec deck', 'crossover', 'تفتيح', 'فراشه', 'taftee7'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['chest'], ['front_delt']) },
  },
  {
    phrases: ['pullover', 'pull over', 'straight arm pulldown', 'بول اوفر'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['lats'], ['triceps'], ['chest']) },
  },
  {
    phrases: ['upright row', 'سحب للدقن'],
    traits: { movementPattern: 'vertical_pull', muscleWeights: muscles(['side_delt', 'traps'], ['biceps']), isCompound: true, cnsCost: 2, svgTemplateId: 'raise_lateral' },
  },
  {
    phrases: ['shrug', 'شراج', 'ترابيس', 'هز كتاف'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['traps'], ['grip']) },
  },
  { phrases: ['good morning', 'جود مورنينج'], base: 'romanian_deadlift' },
  { phrases: ['hinge', 'هينج'], base: 'romanian_deadlift' },
  {
    phrases: ['plank', 'بلانك'],
    traits: { movementPattern: 'core_anti_extension', muscleWeights: muscles(['abs', 'deep_core'], ['obliques'], ['glutes']), equipment: ['bodyweight'], svgTemplateId: 'core_stir_pot' },
  },
  { phrases: ['step up', 'ستيب اب', 'pistol squat', 'بيستول'], base: 'bulgarian_split_squat' },
  { phrases: ['goblet squat', 'جوبليت'], base: 'front_squat' },
  {
    phrases: ['back extension', 'hyperextension', 'هايبر', 'هايبر اكستنشن', 'تمرين القطنيه'],
    traits: { movementPattern: 'hinge', muscleWeights: muscles(['lower_back'], ['glutes', 'hamstrings']), equipment: ['bodyweight'], cnsCost: 2 },
  },
  {
    phrases: ['hip abduction', 'abductor machine', 'clamshell', 'مبعده'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['abductors'], ['glutes']) },
  },
  {
    phrases: ['standing calf raise', 'سمانه واقف'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['calves'], ['soleus']) },
  },
  {
    phrases: ['skull crusher', 'triceps extension', 'overhead extension', 'french press', 'فرنش'],
    traits: { movementPattern: 'isolation', muscleWeights: muscles(['triceps']) },
  },
  {
    phrases: ['russian twist', 'side bend', 'لف بطن'],
    traits: { movementPattern: 'core_rotation', muscleWeights: muscles(['obliques'], ['abs']), equipment: ['bodyweight'] },
  },
  {
    phrases: ['burpee', 'بيربي', 'running', 'جري', 'assault bike', 'عجله كارديو', 'jump rope', 'نط الحبل', 'box jump', 'battle rope', 'cardio', 'كارديو', 'metcon', 'wod'],
    traits: { movementPattern: 'conditioning', muscleWeights: muscles(['cardio_system'], ['quads', 'calves']), equipment: ['bodyweight'], isCompound: true, cnsCost: 2 },
  },
  {
    phrases: ['stretch', 'stretching', 'mobility', 'اطاله', 'استرتش', 'مرونه', 'etala'],
    traits: { movementPattern: 'mobility', muscleWeights: [], equipment: ['bodyweight'] },
  },
];

const EQUIPMENT_WORDS: Partial<Record<EquipmentTag, string[]>> = {
  barbell: ['barbell', 'bar', 'بار'],
  dumbbell: ['dumbbell', 'db', 'دمبل'],
  kettlebell: ['kettlebell', 'kb', 'كيتلبل', 'كيتل بيل'],
  cable: ['cable', 'كابل', 'كيبل'],
  machine: ['machine', 'جهاز', 'مكنه', 'gehaz', 'hammer', 'هامر'],
  smith: ['smith', 'smith machine', 'سميث'],
  bands: ['band', 'resistance band', 'استك', 'اساتك', 'astek'],
  bodyweight: ['bodyweight', 'body weight', 'وزن الجسم', 'وزن جسمك', 'calisthenic', 'calisthenics'],
};
/** What the load comes from. Naming one of these replaces the one copied from the base exercise. */
const LOADS = Object.keys(EQUIPMENT_WORDS) as EquipmentTag[];

const SUPPORT_WORDS = [
  'supported', 'chest support', 'back support', 'seal row', 'مسنود', 'مسنوده', 'سناده', 'بسناده', 'ساند', 'masnood', 'masnoud', 'sanada',
];
const CHEST_PAD_WORDS = ['chest supported', 'chest support', 'سناده صدر', 'بسناده صدر', 'ساند صدرك', 'sadr masnood'];

const MUSCLE_WORDS: Record<MuscleGroup, string[]> = {
  quads: ['quad', 'quads', 'اماميه', 'leg', 'رجل'],
  hamstrings: ['hamstring', 'hams', 'خلفيه'],
  glutes: ['glute', 'glutes', 'مؤخره', 'جلوتس'],
  calves: ['calf', 'calves', 'سمانه', 'semana'],
  soleus: ['soleus'],
  adductors: ['adductor', 'inner thigh', 'ضامه', 'groin'],
  abductors: ['abductor', 'glute med', 'مبعده'],
  tibialis: ['tibialis', 'shin', 'قصبه'],
  chest: ['chest', 'pec', 'pecs', 'صدر', 'sadr'],
  lats: ['lat', 'lats', 'لاتس', 'مجانص'],
  upper_back: ['back', 'upper back', 'rhomboid', 'ضهر', 'ظهر', 'dahr'],
  lower_back: ['lower back', 'erector', 'قطنيه'],
  traps: ['trap', 'traps', 'ترابيس'],
  neck: ['neck', 'رقبه', 'ra2aba'],
  front_delt: ['shoulder', 'delt', 'front delt', 'كتف', 'ketf', 'كتف امامي'],
  side_delt: ['side delt', 'كتف جانبي'],
  rear_delt: ['rear delt', 'كتف خلفي'],
  rotator_cuff: ['rotator cuff', 'روتيتور'],
  biceps: ['bicep', 'biceps', 'بايسبس', 'باي'],
  triceps: ['tricep', 'triceps', 'ترايسبس', 'تراي'],
  forearms: ['forearm', 'سواعد', 'ساعد'],
  grip: ['grip strength', 'قوه المسكه'],
  abs: ['abs', 'ab', 'بطن', 'batn', 'six pack', 'سيكس باك'],
  obliques: ['oblique', 'جوانب', 'خواصر'],
  deep_core: ['core', 'كور'],
  cardio_system: ['conditioning', 'لياقه', 'نفس'],
};

/** Words that say the next thing named is NOT this exercise: "بدل البنش", "instead of rows". */
const NEGATIONS = new Set(['بدل', 'بديل', 'غير', 'مش', 'بلاش', 'instead', 'not', 'unlike', 'without', 'vs', 'badal', 'mesh', 'mish']);
const NEGATION_REACH = 3;

/** Diagram for a movement known only by its main muscle. */
const SCENE_BY_MUSCLE: Partial<Record<MuscleGroup, string>> = {
  quads: 'leg_extension',
  hamstrings: 'leg_curl',
  glutes: 'hip_thrust',
  calves: 'calf_raise_seated',
  soleus: 'calf_raise_seated',
  adductors: 'adductor_machine',
  abductors: 'core_side_star',
  tibialis: 'tibialis_raise',
  chest: 'bench_dumbbell',
  lats: 'pulldown',
  upper_back: 'row_seated_cable',
  lower_back: 'hinge_rdl',
  traps: 'carry_farmers',
  neck: 'neck_curl',
  front_delt: 'press_seated',
  side_delt: 'raise_lateral',
  rear_delt: 'raise_rear_delt',
  rotator_cuff: 'rotation_external',
  biceps: 'curl_dumbbell',
  triceps: 'pushdown',
  forearms: 'curl_wrist',
  grip: 'carry_farmers',
};

/** Closest diagram for a custom exercise. An empty id lets the viewer pick by pattern. */
export function closestTemplate(pattern: MovementPattern, weights: readonly MuscleWeight[]): string {
  if (pattern !== 'isolation' && pattern !== 'prehab') return '';
  const main = [...weights].sort((a, b) => b.factor - a.factor)[0];
  return (main && SCENE_BY_MUSCLE[main.muscle]) ?? '';
}

// --- Matching ---

interface Phrase<T> {
  value: T;
  source: string;
  words: string[];
  /** Same words without spaces, for hashtags such as `#copenhagenplank`. */
  joined: string;
}

function phrase<T>(value: T, source: string): Phrase<T> {
  const words = toWords(source);
  return { value, source, words, joined: words.join('') };
}

const EXERCISE_PHRASES = SEED_EXERCISES.flatMap((exercise) =>
  [exercise.nameEn, exercise.nameAr, ...(exercise.aliases ?? [])].map((name) => phrase(exercise.id, name)),
);
const MOVEMENT_PHRASES = MOVEMENTS.flatMap((movement) => movement.phrases.map((text) => phrase(movement, text)));
const EQUIPMENT_PHRASES = LOADS.flatMap((tag) => EQUIPMENT_WORDS[tag]!.map((text) => phrase(tag, text)));
const MUSCLE_PHRASES = (Object.keys(MUSCLE_WORDS) as MuscleGroup[]).flatMap((muscle) =>
  MUSCLE_WORDS[muscle].map((text) => phrase(muscle, text)),
);
const SUPPORT_PHRASES = SUPPORT_WORDS.map((text) => phrase(true, text));
const CHEST_PAD_PHRASES = CHEST_PAD_WORDS.map((text) => phrase(true, text));

const sameWord = (word: string, target: string) =>
  word === target || (word.length > 3 && /^[وفبل]/.test(word) && word.slice(1) === target);

/** Position of the first mention that is not negated, or -1. */
function findPhrase({ words, joined }: Phrase<unknown>, text: readonly string[]): number {
  return text.findIndex((word, at) => {
    const spelledOut = words.every((target, i) => {
      const candidate = text[at + i];
      return candidate !== undefined && (i === 0 ? sameWord(candidate, target) : candidate === target);
    });
    const asHashtag = words.length > 1 && joined.length >= 6 && word === joined;
    if (!spelledOut && !asHashtag) return false;
    return !text.slice(Math.max(0, at - NEGATION_REACH), at).some((before) => NEGATIONS.has(before));
  });
}

/** The longest phrase says the most. Between equals, the one mentioned first wins. */
function bestMatch<T>(phrases: readonly Phrase<T>[], text: readonly string[]): Phrase<T> | undefined {
  let best: { match: Phrase<T>; at: number } | undefined;
  for (const match of phrases) {
    const at = findPhrase(match, text);
    if (at === -1) continue;
    const gain = match.joined.length - (best?.match.joined.length ?? 0);
    if (!best || gain > 0 || (gain === 0 && at < best.at)) best = { match, at };
  }
  return best?.match;
}

function allMatches<T>(phrases: readonly Phrase<T>[], text: readonly string[]): Phrase<T>[] {
  return phrases.filter((candidate) => findPhrase(candidate, text) !== -1);
}

// --- Assembly ---

function traitsOf(exercise: Exercise): Traits {
  const { movementPattern, muscleWeights, equipment, isSupported, isCompound, cnsCost, svgTemplateId } = exercise;
  return { movementPattern, muscleWeights, equipment, isSupported, isCompound, cnsCost, svgTemplateId };
}

function completeTraits(known: NonNullable<Movement['traits']>): Traits {
  return {
    equipment: [],
    isSupported: false,
    isCompound: false,
    cnsCost: 1,
    svgTemplateId: closestTemplate(known.movementPattern, known.muscleWeights),
    ...known,
  };
}

/** Applies what the text says about load and support on top of the copied traits. */
function applyClues(traits: Traits, { load, supported }: Clues, chestPad: boolean): Traits {
  const result = { ...traits };
  if (load.size > 0) {
    const kept = traits.equipment.filter((tag) => !LOADS.includes(tag));
    result.equipment = [...load, ...kept].filter(
      (tag) => tag !== 'rack' || load.has('barbell') || load.has('smith'),
    );
    // Nothing loaded without a bar is as taxing as the heaviest barbell work.
    if (!load.has('barbell') && !load.has('smith') && traits.cnsCost > 3) result.cnsCost = 3;
  }
  if (supported && !traits.isSupported) {
    // A pad or backrest takes over the job of the lower back.
    result.isSupported = true;
    result.muscleWeights = traits.muscleWeights.filter(({ muscle }) => muscle !== 'lower_back');
    result.cnsCost = Math.max(1, traits.cnsCost - 1) as Exercise['cnsCost'];
  }
  if (chestPad && !result.equipment.includes('chest_support_pad')) {
    result.equipment = [...result.equipment, 'chest_support_pad'];
  }
  return result;
}

const usesLoad = ({ equipment }: Exercise, load: ReadonlySet<EquipmentTag>) =>
  equipment.some((tag) => load.has(tag));

/**
 * Follows the text to a sibling in the library: "bench press بالدامبلز" is the dumbbell bench,
 * and "سحب بار … ساند صدرك" is the supported row.
 */
function betterFit(exercise: Exercise, { load, supported }: Clues): Exercise {
  const siblings = (ids: readonly string[]) =>
    ids.map((id) => SEED_BY_ID.get(id)!).filter((other) => other.movementPattern === exercise.movementPattern);
  if (supported && !exercise.isSupported) {
    const options = siblings(exercise.supportedSwapIds);
    return options.find((option) => usesLoad(option, load)) ?? options[0] ?? exercise;
  }
  if (load.size > 0 && !usesLoad(exercise, load)) {
    return siblings(exercise.directSwapIds).find((option) => usesLoad(option, load)) ?? exercise;
  }
  return exercise;
}

const MAX_NAME_LENGTH = 60;

/** Title, or the first short line of the caption, without hashtags and emoji. */
function suggestName(title: string, caption: string): string {
  const firstLine = title.trim() || (caption.split('\n').find((line) => line.trim() !== '') ?? '');
  const clean = firstLine
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#@][\p{L}\p{N}_.]+/gu, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length <= MAX_NAME_LENGTH ? clean : '';
}

/**
 * Guesses an exercise from pasted text, offline. It only reads the words it is given:
 * a link alone says nothing, because the page behind it is never opened.
 */
export function parseExerciseFromText({ title = '', caption = '' }: ExerciseTextInput): ParsedExercise {
  const titleWords = toWords(title);
  const text = [...titleWords, ...toWords(caption.replace(/https?:\/\/\S+/g, ' '))];

  let loadMatches = allMatches(EQUIPMENT_PHRASES, text);
  // "Smith machine" is a rail for a bar, not a separate plate-loaded machine.
  if (loadMatches.some(({ value }) => value === 'smith')) {
    loadMatches = loadMatches.filter(({ value }) => value !== 'machine');
  }
  const muscleMatches = allMatches(MUSCLE_PHRASES, text);
  const supportMatch = bestMatch(SUPPORT_PHRASES, text);
  const clues: Clues = {
    load: new Set(loadMatches.map(({ value }) => value)),
    muscles: new Set(muscleMatches.map(({ value }) => value)),
    supported: supportMatch !== undefined,
  };

  const exerciseMatch = bestMatch(EXERCISE_PHRASES, titleWords) ?? bestMatch(EXERCISE_PHRASES, text);
  const movementMatch = bestMatch(MOVEMENT_PHRASES, titleWords) ?? bestMatch(MOVEMENT_PHRASES, text);
  const movementWins =
    movementMatch !== undefined && movementMatch.joined.length > (exerciseMatch?.joined.length ?? 0);

  const matched = new Set<string>();
  let confidence: ParsedExercise['confidence'] = 'none';
  let base: Exercise | undefined;
  let traits: Traits;

  if (movementWins) {
    confidence = 'movement';
    matched.add(movementMatch.source);
    const { base: from, traits: own } = movementMatch.value;
    const baseId = typeof from === 'function' ? from(clues) : from;
    base = baseId === undefined ? undefined : SEED_BY_ID.get(baseId);
    traits = base ? traitsOf(base) : completeTraits(own!);
  } else if (exerciseMatch) {
    confidence = 'exercise';
    matched.add(exerciseMatch.source);
    base = SEED_BY_ID.get(exerciseMatch.value)!;
    // The "bar" in "parallel bar dips" is part of the name, not a barbell.
    const nameOnly = loadMatches.filter(
      ({ value, words }) => !base!.equipment.includes(value) && words.every((word) => exerciseMatch.words.includes(word)),
    );
    loadMatches = loadMatches.filter((match) => !nameOnly.includes(match));
    nameOnly.forEach(({ value }) => clues.load.delete(value));
    base = betterFit(base, clues);
    traits = traitsOf(base);
  } else if (clues.muscles.size > 0) {
    confidence = 'muscles';
    const named = [...clues.muscles];
    const isCore = named.every((muscle) => muscle === 'abs' || muscle === 'obliques' || muscle === 'deep_core');
    traits = completeTraits({
      movementPattern: isCore ? 'core_anti_extension' : 'isolation',
      muscleWeights: muscles(named.slice(0, 1), named.slice(1, 4)),
      isCompound: !isCore && named.length > 1,
      cnsCost: named.length > 1 ? 2 : 1,
    });
    muscleMatches.forEach(({ source }) => matched.add(source));
  } else {
    traits = completeTraits({ movementPattern: 'isolation', muscleWeights: [] });
  }

  loadMatches.forEach(({ source }) => matched.add(source));
  if (supportMatch) matched.add(supportMatch.source);
  traits = applyClues(traits, clues, bestMatch(CHEST_PAD_PHRASES, text) !== undefined);

  // The library names fit only when the text describes that same exercise.
  const sameLoad = base !== undefined && (clues.load.size === 0 || usesLoad(base, clues.load));
  const titleSaysMore =
    exerciseMatch !== undefined &&
    titleWords.length > exerciseMatch.words.length &&
    findPhrase(exerciseMatch, titleWords) !== -1;
  const known = confidence === 'exercise' && sameLoad && !titleSaysMore ? base : undefined;
  const name = suggestName(title, known || confidence === 'none' ? '' : caption);
  const nameIsArabic = /\p{Script=Arabic}/u.test(name);

  return {
    confidence,
    matched: [...matched],
    ...(base && { basedOnId: base.id }),
    nameEn: name && !nameIsArabic ? name : (known?.nameEn ?? ''),
    nameAr: name && nameIsArabic ? name : (known?.nameAr ?? ''),
    ...traits,
    primaryMuscles: derivePrimaryMuscles(traits.muscleWeights),
  };
}
