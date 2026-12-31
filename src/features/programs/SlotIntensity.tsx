import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { TextField } from '../../components/fields.tsx';
import type { ProgramExerciseSlot, WaveStep } from '../../db/types.ts';
import { DEFAULT_BACKOFF_DROP, setStructure, truePercent, type SetStructure } from '../../engine/slotLoads.ts';
import { rirToRpe } from '../../engine/workoutMath.ts';
import { NumberStepper } from '../workout/components/NumberStepper.tsx';
import type { SlotChanges } from './programStore.ts';

const MAX = { sets: 10, rpe: 10, percent: 105, drop: 30, reps: 30, steps: 12, weeks: 12 };
const PERCENT_STEP = 2.5;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const STRUCTURES: readonly { id: SetStructure; label: string }[] = [
  { id: 'straight', label: 'مجموعات متساوية (1–2)' },
  { id: 'top_backoff', label: '1 Top Set + Back-offs' },
  { id: 'two_top', label: '2 Top Sets' },
  { id: 'work', label: '3+ مجموعات عمل' },
  { id: 'wave', label: 'موجة %' },
];

const DEFAULT_WAVE: readonly WaveStep[] = [
  { percent: 65, reps: 5 },
  { percent: 75, reps: 5 },
  { percent: 85, reps: 5, isAmrap: true },
];

const NO_BACKOFF: SlotChanges = { backoffSets: undefined, backoffDropPct: undefined, backoffRepRange: undefined };

/** The fields a structure needs, with everything of the previous one cleared. */
function structureChanges(slot: ProgramExerciseSlot, to: SetStructure): SlotChanges {
  const flat: SlotChanges = { waves: undefined, isTopSet: undefined, ...NO_BACKOFF };
  switch (to) {
    case 'straight':
      return { ...flat, targetSets: 2 };
    case 'work':
      return { ...flat, targetSets: Math.max(3, slot.targetSets) };
    case 'two_top':
      return { ...flat, targetSets: 2, isTopSet: true };
    case 'top_backoff':
      return { ...flat, targetSets: 1, isTopSet: true, backoffSets: 3, backoffDropPct: DEFAULT_BACKOFF_DROP, backoffRepRange: slot.repRange };
    case 'wave':
      return {
        ...flat,
        waves: [DEFAULT_WAVE.map((step) => ({ ...step }))],
        targetSets: DEFAULT_WAVE.length,
        repRange: '5',
        intensityType: 'percent_1rm',
        targetValue: 85,
      };
  }
}

function WaveEditor({ waves, onChange }: { waves: readonly WaveStep[][]; onChange: (waves: WaveStep[][]) => void }) {
  const [picked, setPicked] = useState(0);
  const week = Math.min(picked, waves.length - 1);
  const steps = waves[week]!;
  const editWeek = (next: WaveStep[]) => onChange(waves.map((other, index) => (index === week ? next : other)));
  const editStep = (at: number, changes: Partial<WaveStep>) =>
    editWeek(steps.map((step, index) => (index === at ? { ...step, ...changes } : step)));
  return (
    <div data-wave-editor className="space-y-3">
      <div role="group" aria-label="أسابيع الموجة" className="flex flex-wrap gap-1.5">
        {waves.map((_, index) => (
          <ChoiceChip key={index} selected={index === week} onClick={() => setPicked(index)} className="rounded-xl px-3 text-sm">
            أسبوع {index + 1}
          </ChoiceChip>
        ))}
        {waves.length < MAX.weeks && (
          <button
            type="button"
            aria-label="ضيف أسبوع للموجة"
            onClick={() => {
              onChange([...waves, steps.map((step) => ({ ...step }))]);
              setPicked(waves.length);
            }}
            className="grid size-11 place-items-center rounded-xl border border-dashed border-accent/60 text-accent"
          >
            <Plus aria-hidden className="size-5" />
          </button>
        )}
      </div>
      {steps.map((step, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-line p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">مجموعة {index + 1}</span>
            <span className="flex gap-1">
              <ChoiceChip
                selected={step.isAmrap === true}
                onClick={() => editStep(index, { isAmrap: step.isAmrap ? undefined : true })}
                className="rounded-xl px-3 text-sm"
              >
                AMRAP +
              </ChoiceChip>
              <button
                type="button"
                aria-label={`شيل مجموعة ${index + 1} من الموجة`}
                disabled={steps.length === 1}
                onClick={() => editWeek(steps.filter((_, other) => other !== index))}
                className="grid size-11 place-items-center rounded-xl text-ink-muted disabled:opacity-30"
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
            </span>
          </div>
          <div className="grid gap-2 min-[380px]:grid-cols-2">
            <NumberStepper
              label="النسبة %"
              value={step.percent}
              max={MAX.percent}
              onType={(percent) => percent > 0 && editStep(index, { percent })}
              onStep={(direction) => editStep(index, { percent: clamp(step.percent + direction * PERCENT_STEP, 30, MAX.percent) })}
            />
            <NumberStepper
              whole
              label="العدات"
              value={step.reps}
              max={MAX.reps}
              onType={(reps) => reps > 0 && editStep(index, { reps })}
              onStep={(direction) => editStep(index, { reps: clamp(step.reps + direction, 1, MAX.reps) })}
            />
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {steps.length < MAX.steps && (
          <button
            type="button"
            onClick={() => editWeek([...steps, { ...steps.at(-1)! }])}
            className="min-h-11 flex-1 rounded-xl border border-dashed border-accent/60 px-3 font-semibold text-accent"
          >
            ضيف مجموعة
          </button>
        )}
        {waves.length > 1 && (
          <button
            type="button"
            onClick={() => onChange(waves.filter((_, index) => index !== week))}
            className="min-h-11 flex-1 rounded-xl border border-line px-3 text-ink-muted"
          >
            شيل الأسبوع ده
          </button>
        )}
      </div>
    </div>
  );
}

interface SlotIntensityProps {
  slot: ProgramExerciseSlot;
  repsError: string | undefined;
  onChange: (changes: SlotChanges) => void;
}

/** Shape of the sets, and what their weight is based on: effort, or a percentage of a max. */
export function SlotIntensity({ slot, repsError, onChange }: SlotIntensityProps) {
  const structure = setStructure(slot);
  const { intensityType, targetValue = 0, percentBase, capRpe = 0, waves } = slot;
  const isPercent = intensityType === 'percent_1rm';
  const isTraining = isPercent && percentBase === 'training_max';
  const rpe = intensityType === 'rpe' ? targetValue : intensityType === 'rir' ? rirToRpe(targetValue) : 0;
  const setRpe = (value: number) => onChange({ intensityType: 'rpe', targetValue: value > 0 ? value : undefined });
  const setPercentBase = (base: ProgramExerciseSlot['percentBase']) =>
    onChange({ intensityType: 'percent_1rm', percentBase: base, ...(!isPercent && { targetValue: 80 }) });
  const peak = waves?.length ? Math.max(...waves.flat().map(({ percent }) => percent)) : targetValue;
  const isMaxing = isPercent && truePercent(peak, percentBase) >= 95;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="شكل المجموعات" className="space-y-1.5">
        <p className="text-sm text-ink-muted">شكل المجموعات</p>
        <div className="flex flex-wrap gap-1.5">
          {STRUCTURES.map(({ id, label }) => (
            <ChoiceChip
              key={id}
              selected={structure === id}
              onClick={() => structure !== id && onChange(structureChanges(slot, id))}
              className="rounded-xl px-3 text-sm"
            >
              <bdi>{label}</bdi>
            </ChoiceChip>
          ))}
        </div>
      </div>

      <div role="group" aria-label="الوزن على أساس" className="space-y-1.5">
        <p className="text-sm text-ink-muted">الوزن على أساس</p>
        <div className="flex flex-wrap gap-1.5">
          {/* A wave is a list of percentages, so effort alone cannot describe it. */}
          {!waves && (
            <ChoiceChip
              selected={!isPercent}
              onClick={() => isPercent && onChange({ intensityType: 'rpe', targetValue: capRpe || 8, percentBase: undefined, capRpe: undefined })}
              className="rounded-xl px-4 text-sm"
            >
              RPE
            </ChoiceChip>
          )}
          <ChoiceChip selected={isPercent && !isTraining} onClick={() => setPercentBase(undefined)} className="rounded-xl px-4 text-sm">
            <bdi dir="ltr">%1RM</bdi>
          </ChoiceChip>
          <ChoiceChip selected={isTraining} onClick={() => setPercentBase('training_max')} className="rounded-xl px-4 text-sm">
            <bdi dir="ltr">% Training Max</bdi>
          </ChoiceChip>
        </div>
      </div>

      {waves?.length ? (
        <WaveEditor waves={waves} onChange={(next) => onChange({ waves: next })} />
      ) : (
        <>
          <div className="grid gap-3 min-[380px]:grid-cols-2">
            {structure !== 'two_top' && structure !== 'top_backoff' && (
              <NumberStepper
                whole
                label="المجموعات"
                value={slot.targetSets}
                max={MAX.sets}
                onType={(targetSets) => onChange({ targetSets })}
                onStep={(direction) => onChange({ targetSets: clamp(slot.targetSets + direction, 1, MAX.sets) })}
              />
            )}
            {isPercent ? (
              <>
                <NumberStepper
                  label={isTraining ? 'النسبة % من TM' : 'النسبة % من 1RM'}
                  value={targetValue}
                  max={MAX.percent}
                  onType={(value) => onChange({ targetValue: value > 0 ? value : undefined })}
                  onStep={(direction) =>
                    onChange({ targetValue: targetValue === 0 ? 80 : clamp(targetValue + direction * PERCENT_STEP, 30, MAX.percent) })
                  }
                />
                <NumberStepper
                  label="أقصى RPE (اختياري)"
                  value={capRpe}
                  max={MAX.rpe}
                  onType={(value) => onChange({ capRpe: value > 0 ? value : undefined })}
                  onStep={(direction) => onChange({ capRpe: capRpe === 0 ? 8 : clamp(capRpe + direction * 0.5, 5, MAX.rpe) })}
                />
              </>
            ) : (
              <NumberStepper
                label="RPE"
                value={rpe}
                max={MAX.rpe}
                onType={setRpe}
                onStep={(direction) => setRpe(rpe === 0 ? 8 : clamp(rpe + direction * 0.5, 5, MAX.rpe))}
              />
            )}
          </div>
          <TextField
            label={slot.isTopSet ? 'تكرارات الـ Top Set' : 'التكرارات'}
            value={slot.repRange}
            onChange={(repRange) => onChange({ repRange })}
            error={repsError}
            placeholder="8-12"
            maxLength={12}
          />
          {structure === 'top_backoff' && (
            <div className="space-y-3 rounded-xl border border-line p-3">
              <div className="grid gap-3 min-[380px]:grid-cols-2">
                <NumberStepper
                  whole
                  label="مجموعات Back-off"
                  value={slot.backoffSets ?? 0}
                  max={MAX.sets}
                  onType={(backoffSets) => backoffSets > 0 && onChange({ backoffSets })}
                  onStep={(direction) => onChange({ backoffSets: clamp((slot.backoffSets ?? 0) + direction, 1, MAX.sets) })}
                />
                <NumberStepper
                  label="أخف بنسبة %"
                  value={slot.backoffDropPct ?? DEFAULT_BACKOFF_DROP}
                  max={MAX.drop}
                  onType={(backoffDropPct) => backoffDropPct > 0 && onChange({ backoffDropPct })}
                  onStep={(direction) =>
                    onChange({ backoffDropPct: clamp((slot.backoffDropPct ?? DEFAULT_BACKOFF_DROP) + direction, 1, MAX.drop) })
                  }
                />
              </div>
              <TextField
                label="تكرارات الـ Back-off"
                value={slot.backoffRepRange ?? ''}
                onChange={(backoffRepRange) => onChange({ backoffRepRange: backoffRepRange || undefined })}
                placeholder={slot.repRange}
                maxLength={12}
              />
            </div>
          )}
        </>
      )}
      {isMaxing && (
        <p data-max-caution className="rounded-xl border border-caution/40 bg-caution/10 p-3 text-sm leading-relaxed">
          95% فما فوق ليوم اختبار أو بطولة، مش لكل أسبوع.
        </p>
      )}
    </div>
  );
}
