# DATA_SCHEMA.md — IndexedDB Schema, Entities & AI Contracts

> Single source of truth for `src/db/`, seed data, Export/Import JSON backups, and Cloudflare Worker payloads.
> Storage engine: **Dexie.js (IndexedDB)**, database name: `el_coach_db`, initial version: `1`.

---

## 1. Shared Primitives & Enums

```ts
export type ISODate = string;      // "2026-12-31"
export type ISOTimestamp = string; // "2026-12-31T03:30:00.000Z"

export type Discipline =
  | 'powerlifting'
  | 'bodybuilding'
  | 'crossfit'
  | 'hybrid';

export type AddonFocus = 'mobility' | 'grip' | 'core' | 'compounds';

export type MuscleGroup =
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'soleus' | 'adductors' | 'abductors' | 'tibialis'
  | 'chest' | 'lats' | 'upper_back' | 'lower_back' | 'traps' | 'neck'
  | 'front_delt' | 'side_delt' | 'rear_delt' | 'rotator_cuff'
  | 'biceps' | 'triceps' | 'forearms' | 'grip'
  | 'abs' | 'obliques' | 'deep_core'
  | 'cardio_system';

export type MovementPattern =
  | 'squat' | 'hinge' | 'horizontal_push' | 'vertical_push'
  | 'horizontal_pull' | 'vertical_pull' | 'lunge' | 'carry'
  | 'isolation' | 'core_anti_extension' | 'core_rotation'
  | 'conditioning' | 'mobility' | 'prehab';

export type EquipmentTag =
  | 'barbell' | 'dumbbell' | 'kettlebell' | 'cable' | 'machine'
  | 'smith' | 'bench' | 'rack' | 'pullup_bar' | 'bands'
  | 'bodyweight' | 'chest_support_pad' | 'belt' | 'straps';

export type Big3Family = 'squat' | 'bench' | 'deadlift';

export type PainArea =
  | 'shoulder' | 'traps_neck' | 'elbow' | 'wrist'
  | 'lower_back' | 'hip' | 'knee' | 'ankle';

export type EvidenceGrade =
  | 'strong' | 'moderate' | 'weak' | 'myth' | 'safety_caution';

export type AIProviderId = 'gemini' | 'groq' | 'workers_ai' | 'openrouter';
```

---

## 2. Dexie Tables (Indexes & Interfaces)

> **Never index booleans:** IndexedDB keys cannot be `true`/`false`, so records are silently left out of such an index and `.where(flag).equals(true)` throws. Flags (`isSupported`, `isActive`, `isSweetSpot`, `isRedFlag`, …) stay plain TypeScript `boolean` and are never listed as indexes. Filter them in memory, after narrowing by a real index where one helps: `db.programs.filter(p => p.isActive).first()`, `db.tweakExperiments.where('exerciseId').equals(id).filter(t => t.isSweetSpot).first()`.

### 2.1 `profile` (key: `id` = `'me'`)
```ts
export interface UserProfile {
  id: 'me';
  nickname: string;
  preferredTone: 'egyptian_coach' | 'concise_pro';
  goalMix: Record<Discipline, number>; // Percentages summing to 100 (e.g., { powerlifting: 50, bodybuilding: 30, crossfit: 20, hybrid: 0 })
  addons: AddonFocus[];
  daysPerWeek: number;                 // 2..6
  preferredDays: number[];             // 0=Sun..6=Sat
  availableEquipment: EquipmentTag[];  // Drives swapEngine availability
  bodyStats?: {
    weightKg?: number;
    heightCm?: number;
    femurFeel?: 'short' | 'avg' | 'long'; // Rough heuristic for squat starting baseline
    armFeel?: 'short' | 'avg' | 'long';   // Rough heuristic for deadlift/bench baseline
  };
  estimated1RM: Partial<Record<Big3Family, number>>; // kg, updated manually or from logs
  monthlySuppBudget: number;
  currency: 'EGP' | 'USD';
  bedtimeHour: number;                 // 0..23 for caffeine cutoff alert
  unit: 'kg' | 'lb';
  activeProgramId?: string;
  updatedAt: ISOTimestamp;
}
```

### 2.2 `exercises` (indexes: `id, nameEn, nameAr, movementPattern, big3Family, *primaryMuscles, *equipment`)
```ts
export interface MuscleWeight {
  muscle: MuscleGroup;
  factor: 1.0 | 0.5 | 0.25; // Direct = 1.0, Synergist = 0.5, Stabilizer/minor = 0.25
}

export interface TweakKnobDef {
  key: string;             // e.g. "stance_width", "bar_position", "grip_width", "toe_flare"
  labelAr: string;
  labelEn: string;
  options: string[];       // e.g. ["narrow", "shoulder", "wide"]
  defaultOption: string;
  effectNoteAr: string;    // Short biomechanics impact note
}

export interface Exercise {
  id: string;              // slug e.g. "barbell_back_squat"
  nameEn: string;
  nameAr: string;
  aliases?: string[];      // Search help (Arabic/franco/English)
  movementPattern: MovementPattern;
  big3Family?: Big3Family; // Present for Big 3 & their variations (enables Form Check!)
  isVariationOf?: string;  // Parent exercise id
  stickingPointTargets?: string[]; // e.g. ["off_chest", "lockout", "hole", "floor"]
  isCompound: boolean;
  isSupported: boolean;    // True for chest-supported, seated back-supported, machine-braced
  equipment: EquipmentTag[];
  muscleWeights: MuscleWeight[];
  primaryMuscles: MuscleGroup[]; // DERIVED — never hand-edit (see note below). Backs the `*primaryMuscles` index
  cnsCost: 1 | 2 | 3 | 4 | 5;
  jointStress: Partial<Record<PainArea, 1 | 2 | 3>>;
  // Hybrid Visuals (GIF + Parametric SVG — no 3D!)
  mediaUrl?: string;       // Optional open-source GIF/image URL (cached offline when loaded)
  svgTemplateId: string;   // Fallback/overlay key e.g. "squat_side", "bench_oblique", "row_supported"
  svgMeta?: {
    angles?: string[];     // Key angles to annotate
    barPath?: 'vertical' | 'j_curve' | 'arc';
    setupNotesAr: string[];
  };
  howToStepsAr: string[];
  commonMistakesAr: string[];
  directSwapIds: string[];      // Curated equivalent swaps
  supportedSwapIds: string[];   // Curated supported/lower-back-friendly swaps
  tweakKnobs: TweakKnobDef[];
  warmupCueIds: string[];
  painRiskAreas: PainArea[];
  isMinorAccessory?: boolean;   // True for neck, tibialis, rotator cuff, etc.
  recommendedFor?: (Discipline | AddonFocus)[];
  isCustom?: boolean;
  // Custom exercises only (text, never video or image data)
  sourceUrl?: string;           // http(s) link to the original video, opened externally
  captionText?: string;         // Pasted caption the offline parser reads
  localRefNote?: string;        // Reminder of where the user's own clip is, e.g. its file name
}
```

> **No video in IndexedDB:** frames picked from a local clip live in memory while the form is open and are never written to a table.
>
> **`svgMeta.setupNotesAr`:** note `i` explains numbered marker `i` of the diagram, in the order of the template's `anchors` (`src/features/exercises/visual/scenes.ts`).

> **`primaryMuscles` is derived:** Dexie multi-entry indexes need a flat array of keys and cannot index inside `muscleWeights` objects. Always compute it on write (seed, custom exercise, import) as `muscleWeights.filter(m => m.factor >= 0.5).map(m => m.muscle)`, so `db.exercises.where('primaryMuscles').equals('chest')` works. `muscleWeights` stays the source of truth for volume math.

### 2.3 `programs` (indexes: `id, name`)
```ts
export interface WaveStep {
  percent: number;             // Of `percentBase`
  reps: number;
  isAmrap?: boolean;           // As many clean reps as possible, `reps` at least
}

export interface ProgramExerciseSlot {
  slotId: string;
  exerciseId: string;
  targetSets: number;
  repRange: string;            // e.g. "5", "6-8", "10-12", "AMRAP"
  intensityType: 'percent_1rm' | 'rpe' | 'rir' | 'bodyweight';
  targetValue?: number;        // e.g. 80 (%), 8 (RPE), 2 (RIR)
  restSec: number;
  isTopSet?: boolean;          // Powerlifting top set + back-off support
  backoffSets?: number;
  backoffDropPct?: number;     // e.g. 10 (% drop from top set)
  backoffRepRange?: string;    // Missing: same reps as the top set
  percentBase?: '1rm' | 'training_max'; // What the percentages are of. Missing: '1rm'. Training max = 90% of it
  capRpe?: number;             // With percentages: stop adding weight above this RPE
  waves?: WaveStep[][];        // Sets of each week, one inner list per week, repeated in a cycle. Replaces targetSets, repRange and targetValue
  notesAr?: string;
}

export interface ProgramDay {
  dayId: string;
  labelAr: string;             // e.g. "يوم رجل + سكواد ثقيل"
  splitType: 'lower' | 'upper' | 'push' | 'pull' | 'full_body' | 'conditioning' | 'mobility';
  weekday?: number;            // 0=Sun..6=Sat. Missing: any day (see `programSchedule.ts`)
  slots: ProgramExerciseSlot[];
  preStretchRoutineId?: string;
  postStretchRoutineId?: string;
}

/** Classic powerlifting systems. Their rules live in `powerliftingEngine.ts`. */
export type ProgramSystemId =
  | 'linear' | 'wendler_531' | 'gzcl' | 'texas_method' | 'dup'
  | 'conjugate' | 'sheiko_volume' | 'rts_rpe' | 'peaking';

export interface TrainingProgram {
  id: string;
  name: string;
  notesAr?: string;            // The user's own description
  goalMixSnapshot: Record<Discipline, number>;
  blockType?: 'accumulation' | 'strength' | 'peaking' | 'deload' | 'general';
  weekCount: number;
  currentWeek: number;         // Week it starts from. The live one is derived from `startedAt`
  days: ProgramDay[];
  isActive: boolean;
  activatedAt?: ISOTimestamp;  // Days before it never count as missed
  programSystem?: ProgramSystemId;
  commitmentWeeks?: number;    // Weeks the user agreed to stay on it
  startedAt?: ISOTimestamp;    // First week of the commitment and of `waves`. Kept over a short stop
  baseline1RM?: Partial<Record<Big3Family, number>>; // kg, best known when it started
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}
```

> Everything about systems, commitment and waves is optional and never indexed, so the database stays at version 1 and older backups still load.

### 2.4 `workoutLogs` (indexes: `id, date, programDayId, startedAt`)
```ts
export interface LoggedSet {
  setId: string;
  weight: number;              // 0 for bodyweight
  reps: number;
  rpe?: number;                // 5..10 (half steps allowed)
  rir?: number;                // 0..5
  computedE1RM?: number;
  percent1RM?: number;
  isWarmup?: boolean;
  completedAt?: ISOTimestamp;  // Missing while the set is still planned. Finished logs keep only completed sets
}

export interface LoggedExercise {
  exerciseId: string;
  replacedFromExerciseId?: string; // Track mid-workout swaps
  swapReason?: 'busy' | 'fatigue' | 'pain' | 'preference';
  activeTweaksSnapshot?: Record<string, string>; // e.g. { bar_position: "low", stance_width: "wide" }
  sets: LoggedSet[];
  feelingTag?: 'too_heavy' | 'solid' | 'easy' | 'tightness' | 'pain';
  discomfortArea?: PainArea;
  note?: string;
}

export interface WorkoutLog {
  id: string;
  date: ISODate;
  programId?: string;
  programDayId?: string;
  isCondensed?: boolean;       // Short version of the program day, after a missed one
  titleAr: string;
  startedAt: ISOTimestamp;
  endedAt?: ISOTimestamp;
  exercises: LoggedExercise[];
  sessionRpe?: number;         // 1..10
  cnsLoadScore?: number;       // Computed on save from TRAINING_RULES.md
  debriefAr?: string;          // Short post-workout chatty note
}
```

### 2.5 `tweakExperiments` (indexes: `id, exerciseId, date`)
```ts
export type TweakPerfTag = 'more_stable' | 'stronger' | 'deeper' | 'less_strain' | 'uncomfortable';

export interface TweakExperiment {
  id: string;
  exerciseId: string;
  knobs: Record<string, string>; // Tested value under `changedVariable`, next to the sweet spots in use, e.g. { stance_width: "wide", toe_flare: "30deg" }
  changedVariable: string;       // Enforce 1-variable-at-a-time clarity
  date: ISODate;
  workoutLogId?: string;
  bestE1RM?: number;
  avgRpe?: number;
  comfortScore: 1 | 2 | 3 | 4 | 5;
  barFeelNotesAr: string;
  isSweetSpot: boolean;          // Only 1 per exerciseId + changedVariable
  perfTags?: TweakPerfTag[];
  photoNote?: string;            // What the user saw in the reference photo. The photo itself is never stored
  loggedAt?: ISOTimestamp;       // Orders tests of the same day
}
```

> **`tweakTestQueue` is derived, not stored:** `src/engine/tweakQueue.ts` walks each exercise's knobs in order and, inside each knob, its options. Knobs and options come from `src/engine/tweakCatalog.ts` (the seeded `tweakKnobs` rows only serve exercises missing from it). Tried options come from the rows here (`changedVariable` + `knobs[changedVariable]`), so the queue resumes in any later session. The only stored state is `settings.workoutPrefs.skippedTweakKnobs`.
>
> **Sweet spot:** setting one clears the others of the same `exerciseId` + `changedVariable` in one transaction. The same transaction refreshes `activeTweaksSnapshot` of the session in progress. Adding or swapping in an exercise also loads its own snapshot.

### 2.6 `attendanceLog` (key: `date`)
```ts
export interface AttendanceEntry {
  date: ISODate;
  status: 'trained' | 'rest' | 'missed' | 'active_recovery';
  sleepScore?: 1 | 2 | 3 | 4 | 5;
  energyScore?: 1 | 2 | 3 | 4 | 5;
  sorenessScore?: 1 | 2 | 3 | 4 | 5;
  missReason?: 'busy' | 'tired' | 'sick' | 'other';
  rescheduleChoice?: 'shift_forward' | 'skip_day' | 'shorten';
  note?: string;
}
```

### 2.7 `supplements` & `supplementLogs`
```ts
export type SupplementSlot =
  | 'morning_fasted' | 'with_breakfast' | 'midday' | 'pre_workout' | 'post_workout' | 'before_bed';

export type FoodRule = 'with_food' | 'with_fat' | 'empty_stomach' | 'any';

export interface MarketQuote {
  packPrice: number;
  packServings: number;
  currency: 'EGP' | 'USD';
  updatedAt: ISODate;
}

export interface SupplementItem {
  id: string;
  nameEn: string;
  nameAr: string;
  category: 'performance' | 'health' | 'recovery' | 'hydration' | 'experimental';
  doseText: string;            // e.g. "5g daily"
  timingAr: string;            // e.g. "أي وقت مع أكل أو بعد التمرين"
  monthlyCostEst: number;      // In `priceCurrency`. Derived from the pack fields when they exist, 0 when unknown
  evidenceGrade: EvidenceGrade;
  roiScore: number;            // 0..100. Snapshot of `nutritionEngine.ts` on the last save: screens always recompute it
  roiVerdict: 'essential' | 'useful' | 'situational' | 'skip';
  reasonAr: string;            // Why the user wants it
  isActiveInStack: boolean;    // Reminder active if true
  reminderTime?: string;       // "HH:MM". Replaced by `customTime`, still read when that is missing
  notesAr?: string;
  packPrice?: number;          // Price of one pack. Missing: not priced yet
  packServings?: number;       // Doses in one pack
  weeklyServings?: number;     // Doses a week. Missing: 7
  priceCurrency?: 'EGP' | 'USD'; // Prices are never converted: one in another currency counts as unknown. Missing: the profile's currency
  isPriceEstimate?: boolean;   // Built-in rough price the user has not confirmed yet
  caffeineMg?: number;         // Per dose
  goalFit?: Partial<Record<Discipline, number>>; // 0..1, how much each discipline gains from it. Missing share: 0.5
  isNeedBased?: boolean;       // Only helps when something is lacking (vitamins, minerals): never ranked above optional
  foodFirstAr?: string;        // Everyday food that does the same job
  cautionAr?: string;
  isCustom?: boolean;
  scheduleSlot?: SupplementSlot; // Part of the day. This and the next three fall back to `supplementSchedule.ts` when missing
  customTime?: string;         // "HH:mm", instead of the time of the slot
  foodRule?: FoodRule;
  timingTipAr?: string;        // Short reason for the slot
  priceSource?: 'estimate' | 'market_auto' | 'user'; // `user` is never overwritten. Missing: `estimate` while `isPriceEstimate`, else `user`
  priceUpdatedAt?: ISODate;    // When `packPrice` last changed
  marketPriceNoteAr?: string;  // Short note of the price feed, e.g. "متوسط سوق — عبوة اقتصادية"
  marketQuote?: MarketQuote;   // Latest market price, kept next to a user price to compare with or go back to
}

export interface SupplementLog {
  id: string;                  // `${date}_${supplementId}`
  date: ISODate;
  supplementId: string;
  taken: boolean;
  takenAt?: ISOTimestamp;      // Missing when a past day is ticked later
  caffeineMg?: number;         // Snapshot of the dose, so later edits never rewrite history
}
```

- Every field after `notesAr` is optional and none is indexed (the schedule, price source and `settings` additions too), so version 1 of the database still holds.
- Built-in rows are lazy-seeded from `src/db/seedSupplements.ts`; their ids are in `src/db/builtInSupplementIds.ts`. Seeding only adds missing ids, so edited prices, doses and stack choices persist.
- Unticking a dose deletes its `supplementLogs` row. Deleting a custom supplement deletes its rows too.

### 2.8 `hiddenIntakeLogs` ("الفتات" — indexes: `id, date, category`)
```ts
export interface HiddenIntakeLog {
  id: string;
  date: ISODate;
  timestamp: ISOTimestamp;
  category: 'energy_drink' | 'sauce' | 'sugar_drink' | 'cheese' | 'coffee_addon' | 'snack' | 'sweets';
  labelAr: string;             // e.g. "ريد بول صغير", "معلقة مايونيز", "جبنة شيدر شريحة"
  estKcal: number;             // All three are per serving: totals multiply by `servings`
  estSugarG: number;
  estCaffeineMg: number;
  servings: number;
}
```

### 2.9 `painReports` (indexes: `id, date, area`)
```ts
export interface PainReport {
  id: string;
  date: ISODate;
  area: PainArea;
  symptomType: 'tightness' | 'soreness' | 'fatigue' | 'sharp_pain' | 'numbness' | 'instability' | 'pop_swelling';
  severity: 1 | 2 | 3 | 4 | 5;
  isRedFlag: boolean;          // Computed strictly via TRAINING_RULES.md
  relatedExerciseId?: string;
  actionTakenAr?: string;
  resolved?: boolean;
}
```

### 2.10 `equipmentGuides` & `stretchRoutines` (Seeded Reference Tables)
```ts
export interface EquipmentGuide {
  id: string;                  // "belt", "straps", "wrist_wraps", "knee_sleeves", "chalk", "shoes"
  nameAr: string;
  nameEn: string;
  whenToUseAr: string;
  howToWearStepsAr: string[];
  sizingTipsAr: string[];
  commonMistakesAr: string[];
  whenNotToUseAr?: string[];
  variantsAr?: { nameAr: string; noteAr: string }[]; // Kinds to choose from, e.g. lever / prong belts
  svgTemplateId?: string;      // "belt_placement" shows the per-lift belt diagrams
}

export interface StretchRoutine {
  id: string;
  titleAr: string;
  timing: 'pre_dynamic' | 'post_static';
  splitTags: ('lower' | 'upper' | 'push' | 'pull' | 'full_body' | 'big3')[];
  drills: {
    nameAr: string;
    durationOrReps: string;    // e.g. "30 ثانية لكل ناحية" or "10 عدات"
    targetAr: string;
    cueAr: string;
    svgTemplateId?: string;
  }[];
}
```

- `durationOrReps` is read by `parseDose` (`src/engine/routineSteps.ts`): `N ثانية` / `دقيقتين` runs a timer, `لكل جنب` splits it into right and left, `× N` repeats it, anything else counts as reps.
- Empty `splitTags` marks a short mobility snack: listed on `/stretches`, never matched to a session.
- Built-in rows are lazy-seeded from `src/db/seedStretchRoutines.ts` and `src/db/seedEquipmentGuides.ts`; their ids are in `src/db/builtInRoutineIds.ts` and `src/db/builtInGuideIds.ts`.

### 2.11 `coachMessages`, `aiCache` & `settings`
```ts
export type CoachActionType =
  | 'SWAP_EXERCISE'
  | 'LOG_TWEAK'
  | 'ADJUST_LOAD'
  | 'OPEN_GUIDE'
  | 'START_WARMUP'
  | 'CHECK_EVIDENCE'
  | 'LOG_HIDDEN_INTAKE'
  | 'MARK_REST';

export interface CoachActionChip {
  labelAr: string;
  type: CoachActionType;
  payload: Record<string, unknown>;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant' | 'system_nudge';
  text: string;
  source: 'offline_rules' | 'gemini' | 'groq' | 'workers_ai' | 'openrouter' | 'cache';
  fallbackUsed?: boolean;      // Copied from Worker `meta.fallbackUsed`
  actions?: CoachActionChip[];
  contextSummary?: string;     // Short label e.g. "أثناء: Back Squat (تعبان)"
  createdAt: ISOTimestamp;
}

export interface AICacheEntry {
  cacheKey: string;            // SHA-256 of normalized query + mode + profileHash (if personalized)
  queryOriginal: string;
  mode: 'evidence_check' | 'pain_info' | 'coach_chat';
  responseJson: string;        // Serialized structured response
  evidenceGrade?: EvidenceGrade;
  provider: AIProviderId;
  createdAt: ISOTimestamp;
  expiresAt: ISOTimestamp;     // Evidence checks: 30 days; generic facts: 14 days
  hitCount: number;
}

export interface WorkoutPrefs {
  restSec: number;             // Default rest between working sets
  autoRest: boolean;           // Start resting when a working set is completed
  sound: boolean;              // Soft beep when the rest ends
  keepAwake: boolean;          // Screen stays on during a session
  effortScale: 'rpe' | 'rir';  // Scale the logger asks for. Both are always stored
  preferredSwaps?: Record<string, string>; // Original exercise id → favourite replacement id. Applied to new programs
  skippedTweakKnobs?: Record<string, string[]>; // Exercise id → knob keys the user passed over in the test queue
}

export interface SupplementSchedulePrefs {
  slotTimes?: Partial<Record<SupplementSlot, string>>; // "HH:mm". Missing: the default time
  notificationsEnabled?: boolean;
  snoozedUntil?: Record<string, ISOTimestamp>; // `${date}_${slotKey}` → when to remind again. Older days are dropped
  notifiedAt?: Record<string, ISOTimestamp>;   // Same keys: one notification per slot a day
}

export interface AppSettings {
  id: 'app';
  aiProxyUrl?: string;         // Cloudflare Worker endpoint URL
  aiInviteToken?: string;      // Shared friend-group header token (NOT an LLM key!). Never exported unless opted in!
  byokProvider?: 'gemini' | 'groq' | 'openrouter';
  byokApiKey?: string;         // Stored strictly in local IndexedDB, never exported unless opted in!
  voiceInputEnabled: boolean;
  darkMode: boolean;
  lastBackupAt?: ISOTimestamp;
  workoutPrefs?: WorkoutPrefs;
  priceFeedUrl?: string;       // HTTPS JSON feed of market prices (section 5). Missing: not connected yet
  lastPriceSyncAt?: ISOTimestamp;
  autoSyncPrices?: boolean;    // Missing: true
  supplementSchedulePrefs?: SupplementSchedulePrefs;
  schemaVersion: number;
}
```

---

## 3. Cloudflare Worker Proxy Contract (`worker/`)

### Endpoint: `POST /api/assistant`
Headers:
- `Content-Type: application/json`
- `X-App-Token: <invite token>` (validated against Worker secret `APP_TOKEN`)

Provider failover (locked order, tried sequentially):
```ts
export const PROVIDER_ORDER: readonly AIProviderId[] = ['gemini', 'groq', 'workers_ai', 'openrouter'];
export const PROVIDER_TIMEOUT_MS = 4_000;    // Cap per provider attempt
export const TOTAL_AI_BUDGET_MS = 14_000;    // Cap for the whole chain; each attempt gets min(PROVIDER_TIMEOUT_MS, time left)

export interface AssistantResponseMeta {
  provider: AIProviderId;             // Provider that produced the reply
  cached: boolean;
  cacheLayer: 'miss' | 'kv' | 'cache_api';
  fallbackUsed: boolean;              // true ONLY when an attempted earlier provider failed: attemptedProviders.length > 1
  attemptedProviders: AIProviderId[]; // Providers actually called, in order (unconfigured ones are skipped, not listed; [] on a cache hit)
}
```
- Next provider on: HTTP `429`, `5xx`, timeout (`PROVIDER_TIMEOUT_MS`), network error, or malformed JSON.
- `gemini` unconfigured and `groq` answers first try → `fallbackUsed: false`. `gemini` times out and `groq` answers → `fallbackUsed: true`.
- All 4 failed or unconfigured, or `TOTAL_AI_BUDGET_MS` spent → HTTP `503` with `{ "error": "all_providers_failed", "meta": { "fallbackUsed": <same rule>, "attemptedProviders": [...] } }`; client then answers from `offline_rules`.

Request JSON:
```json
{
  "mode": "coach_chat | evidence_check | pain_info",
  "userMessage": "هل فوار أستيل سيستين فعلا مفيد للتمرين والريكافري؟",
  "cacheKey": "sha256_normalized_hex",
  "userContext": {
    "goalMix": { "powerlifting": 50, "bodybuilding": 30, "crossfit": 20, "hybrid": 0 },
    "activeExercise": "barbell_back_squat",
    "activeTweaks": { "bar_position": "low" },
    "weeklyCnsLevel": "moderate",
    "suppBudget": "1000 EGP",
    "painFlag": null,
    "todayStatus": "trained_pending"
  }
}
```

Response JSON:
```json
{
  "replyAr": "نص الرد المختصر والطبيعي باللهجة المصرية...",
  "evidenceGrade": "moderate",
  "takeawayForYouAr": "بناءً على ميزانيتك وهدفك، مش أولوية قبل الكرياتين والبروتين.",
  "safetyNoteAr": "المعلومات للتوعية وليست استشارة طبية.",
  "suggestedSearchTerms": ["N-acetylcysteine NAC exercise recovery meta-analysis"],
  "actions": [
    {
      "labelAr": "افتح تقييم المكملات",
      "type": "OPEN_GUIDE",
      "payload": { "route": "/nutrition" }
    }
  ],
  "meta": {
    "provider": "gemini",
    "cached": false,
    "cacheLayer": "miss",
    "fallbackUsed": false,
    "attemptedProviders": ["gemini"]
  }
}
```

> **Note:** Client generates safe clickable links from `suggestedSearchTerms`:
> - PubMed: `https://pubmed.ncbi.nlm.nih.gov/?term=<encodeURIComponent(term)>`
> - Examine: `https://examine.com/search/?q=<encodeURIComponent(term)>`
> This eliminates fake hallucinated URLs!

---

## 4. Backup & Friend-Pack Export Format

### Full Personal Backup (`el-coach-backup-YYYY-MM-DD.json`)
- Includes `schemaVersion`, `exportedAt`, and all personal Dexie tables **EXCLUDING `settings.byokApiKey` and `settings.aiInviteToken` by default** (one explicit checkbox includes both).
- A restore without them keeps the local ones, each with its own `byokProvider` / `aiProxyUrl`, so a token is never paired with a server from another file.

### Friend Pack (`el-coach-pack-<type>-<slug>.json`)
- `packType`: `'program' | 'exercise' | 'tweaks'`
- Import merges cleanly by new IDs without wiping user's logs/history.

---

## 5. Market Price Feed (read by the client, served later by `worker/`)

`settings.priceFeedUrl` must be HTTPS. `src/engine/priceSync.ts` checks every entry and drops the bad ones.
```json
{
  "version": 1,
  "updatedAt": "2026-12-28",
  "prices": [
    { "id": "omega_3", "packPrice": 540, "packServings": 30, "currency": "EGP", "noteAr": "متوسط سوق — عبوة اقتصادية" }
  ]
}
```
- `packPrice` and `packServings` belong together: a price without its pack size is rejected.
- An entry only applies to a row in the same currency. Nothing is ever converted.
- Rows with `priceSource: 'user'` keep their price. Only `marketQuote` is refreshed, for the comparison line.
- Asked for at most once every 7 days, when `/nutrition` opens, or by hand. A failed try changes nothing.
