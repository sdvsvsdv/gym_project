import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Sheet } from '../../../components/Sheet.tsx';
import type { Exercise, LoggedExercise, LoggedSet } from '../../../db/types.ts';
import {
  BAR_PRESETS,
  calculateWarmupRamp,
  defaultBar,
  remainingRamp,
  WEIGHT_STEP,
  withWarmups,
} from '../../../engine/warmupEngine.ts';
import { calculatePercent1RM, isCompleted, mergeSet } from '../../../engine/workoutMath.ts';
import { fromKg, toKg, type WeightUnit } from '../../../utils/numbers.ts';
import { UNIT_LABELS, weightText } from '../format.ts';
import { editSets } from '../workoutStore.ts';
import { NumberStepper } from './NumberStepper.tsx';
import { MAX_WEIGHT } from './SetEditor.tsx';

const MAX_BAR: Record<WeightUnit, number> = { kg: 50, lb: 110 };

interface WarmupRampSheetProps {
  logId: string;
  logged: LoggedExercise;
  exercise: Exercise;
  unit: WeightUnit;
  ref1RMKg: number | undefined;
  /** First working set of the last session, for when today's is still empty. */
  last: LoggedSet | undefined;
  /** An earlier lift today used the same muscles. */
  alreadyWarm: boolean;
  onClose: () => void;
}

/** Works out the climb to today's weight, and adds it to the exercise in one tap. */
export function WarmupRampSheet(props: WarmupRampSheetProps) {
  const { logId, logged, exercise, unit, ref1RMKg, last, alreadyWarm, onClose } = props;
  const firstSet = logged.sets.find(({ isWarmup }) => !isWarmup);
  const target = firstSet && firstSet.weight > 0 ? firstSet : last;
  const targetReps = target?.reps || undefined;

  const [weightKg, setWeightKg] = useState(target?.weight ?? 0);
  // Kept in the user's unit: a 45 lb bar is exactly 45.
  const [bar, setBar] = useState(() => defaultBar(exercise, unit));
  const [customBar, setCustomBar] = useState(false);
  const [warm, setWarm] = useState(alreadyWarm);
  const [failed, setFailed] = useState(false);

  const { sets, reasonAr } = calculateWarmupRamp({
    workingWeightKg: weightKg,
    unit,
    barWeightKg: toKg(bar, unit),
    ...(targetReps !== undefined && { targetReps }),
    percent1RM: calculatePercent1RM(weightKg, ref1RMKg),
    isFirstLiftOfDay: !warm,
  });
  const left = remainingRamp(sets, logged.sets);
  const replaces = logged.sets.some((set) => set.isWarmup && !isCompleted(set));
  const unitLabel = UNIT_LABELS[unit];

  const insert = async (close: () => void) => {
    setFailed(false);
    const saved = await editSets(logId, exercise.id, (stored) =>
      withWarmups(
        stored,
        remainingRamp(sets, stored).map(({ weightKg: weight, reps }) =>
          mergeSet({ setId: crypto.randomUUID(), weight, reps }, { isWarmup: true }, ref1RMKg),
        ),
      ),
    );
    if (saved) close();
    else setFailed(true);
  };

  return (
    <Sheet title={`تسخين ${exercise.nameAr}`} onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <NumberStepper
            label={`وزن الشغل النهارده (${unitLabel})`}
            value={fromKg(weightKg, unit)}
            max={MAX_WEIGHT[unit]}
            onType={(value) => setWeightKg(toKg(value, unit))}
            onStep={(direction) =>
              setWeightKg((kg) =>
                toKg(Math.min(MAX_WEIGHT[unit], Math.max(0, fromKg(kg, unit) + direction * WEIGHT_STEP[unit])), unit),
              )
            }
          />

          <div role="group" aria-label="وزن البار">
            <p className="mb-1.5 text-sm text-ink-muted">وزن البار</p>
            <div className="flex flex-wrap gap-1.5">
              {BAR_PRESETS[unit].map((preset) => (
                <ChoiceChip
                  key={preset}
                  selected={!customBar && bar === preset}
                  onClick={() => {
                    setCustomBar(false);
                    setBar(preset);
                  }}
                  className="rounded-xl px-3 text-sm"
                >
                  {preset > 0 ? `${preset} ${unitLabel}` : 'بدون بار (جهاز/دمبل)'}
                </ChoiceChip>
              ))}
              <ChoiceChip
                selected={customBar}
                onClick={() => setCustomBar(true)}
                className="rounded-xl px-3 text-sm"
              >
                وزن تاني
              </ChoiceChip>
            </div>
            {customBar && (
              <div className="mt-2">
                <NumberStepper
                  label={`وزن البار بتاعك (${unitLabel})`}
                  value={bar}
                  max={MAX_BAR[unit]}
                  onType={setBar}
                  onStep={(direction) => setBar((value) => Math.min(MAX_BAR[unit], Math.max(0, value + direction)))}
                />
              </div>
            )}
          </div>

          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 py-1.5">
            <input
              type="checkbox"
              checked={warm}
              onChange={(event) => setWarm(event.target.checked)}
              className="size-6 shrink-0 accent-accent"
            />
            <span className="font-medium">تاني تمرينة ومستسخن خلاص</span>
          </label>

          <div aria-live="polite">
            <p className="mb-2 text-sm leading-relaxed text-ink-muted">{reasonAr}</p>
            {sets.length > 0 && (
              <ol className="divide-y divide-line rounded-2xl bg-surface-raised px-3">
                {sets.map((set) => (
                  <li
                    key={set.weightKg}
                    data-ramp-set={weightText(set.weightKg, unit)}
                    className={`py-2 ${left.includes(set) ? '' : 'opacity-50'}`}
                  >
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="text-lg font-bold tabular-nums">
                        {weightText(set.weightKg, unit)} {unitLabel}
                        <span className="font-semibold text-ink-muted"> × {set.reps}</span>
                      </span>
                      <span className="text-sm text-ink-muted tabular-nums">{set.percent}%</span>
                    </p>
                    {set.isEmptyBar ? (
                      <p className="text-sm text-ink-muted">البار فاضي</p>
                    ) : (
                      set.platesPerSide && (
                        <p className="text-sm text-ink-muted">
                          كل جنب:{' '}
                          <bdi dir="ltr" data-plates className="font-semibold text-guide tabular-nums">
                            {set.platesPerSide.join(' + ')}
                          </bdi>
                        </p>
                      )
                    )}
                    {!left.includes(set) && <p className="text-sm text-ink-muted">عدّيتها خلاص</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {left.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => void insert(close)}
                className="min-h-13 w-full rounded-xl bg-accent px-4 text-lg font-bold text-on-accent active:opacity-80"
              >
                ضيفهم كمجموعات تسخين
              </button>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {replaces && 'هيحلّوا محل التسخين اللي لسه ماعملتوش. '}
                التسخين مش بيتحسب في حمل الـ&nbsp;CNS ولا الـ&nbsp;e1RM.
              </p>
              {failed && (
                <p role="alert" className="mt-1 text-sm font-medium">
                  ماتحفظوش. جرّب تاني.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
