import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import type { LoggedSet, WorkoutPrefs } from '../../../db/types.ts';
import { WEIGHT_STEP } from '../../../engine/warmupEngine.ts';
import {
  isCompleted,
  MAX_E1RM_REPS,
  rirToRpe,
  rpeToRir,
  type Reference1RM,
  type SetChanges,
} from '../../../engine/workoutMath.ts';
import { fromKg, toKg, type WeightUnit } from '../../../utils/numbers.ts';
import { e1RMText, UNIT_LABELS, weightText } from '../format.ts';
import { MetricHelp } from './MetricHelp.tsx';
import { NumberStepper } from './NumberStepper.tsx';

export const MAX_WEIGHT: Record<WeightUnit, number> = { kg: 1000, lb: 2200 };
const MAX_REPS = 999;

const REFERENCE_SOURCES: Record<Reference1RM['source'], string> = {
  profile: 'من ملفك',
  history: 'أحسن e1RM ليك في التمرينة دي',
  parent_lift: 'من الرفعة الأساسية في ملفك',
};

interface EffortPickerProps {
  scale: WorkoutPrefs['effortScale'];
  rpe: number | undefined;
  onScale: (scale: WorkoutPrefs['effortScale']) => void;
  onPick: (rpe: number | undefined) => void;
}

/** One tap for a whole number, one more for the half. Both scales edit the same value. */
function EffortPicker({ scale, rpe, onScale, onPick }: EffortPickerProps) {
  const isRpe = scale === 'rpe';
  const value = rpe === undefined ? undefined : isRpe ? rpe : rpeToRir(rpe);
  const whole = value === undefined ? undefined : Math.floor(value);
  const hasHalf = value !== undefined && value !== whole;
  const hardestOrEasiest = isRpe ? 10 : 4;
  const pick = (next: number | undefined) =>
    onPick(next === undefined || isRpe ? next : rirToRpe(next));

  return (
    <div role="group" aria-label="المجهود" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-ink-muted">{isRpe ? 'تعبتك قد إيه؟' : 'فاضلك كام عدة؟'}</span>
        <div className="flex gap-1.5">
          {(['rpe', 'rir'] as const).map((option) => (
            <ChoiceChip
              key={option}
              selected={scale === option}
              onClick={() => onScale(option)}
              className="rounded-xl px-3 text-sm"
            >
              {option.toUpperCase()}
            </ChoiceChip>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {(isRpe ? [6, 7, 8, 9, 10] : [4, 3, 2, 1, 0]).map((option) => (
          <ChoiceChip
            key={option}
            selected={whole === option}
            onClick={() => pick(whole === option ? undefined : option)}
            className="rounded-xl tabular-nums"
          >
            {option}
          </ChoiceChip>
        ))}
        <button
          type="button"
          aria-label="زوّد نص"
          aria-pressed={hasHalf}
          disabled={whole === undefined || whole === hardestOrEasiest}
          onClick={() => pick(whole! + (hasHalf ? 0 : 0.5))}
          className={`min-h-11 min-w-11 rounded-xl border font-medium disabled:opacity-40 ${
            hasHalf ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface'
          }`}
        >
          ½
        </button>
      </div>
    </div>
  );
}

interface SetEditorProps {
  set: LoggedSet;
  title: string;
  unit: WeightUnit;
  reference: Reference1RM | undefined;
  effortScale: WorkoutPrefs['effortScale'];
  onChange: (change: (set: LoggedSet) => SetChanges) => void;
  onEffortScale: (scale: WorkoutPrefs['effortScale']) => void;
  onDone: () => void;
  onRemove: () => void;
}

/** The set being worked on, with everything about it one tap away. */
export function SetEditor(props: SetEditorProps) {
  const { set, title, unit, reference, effortScale, onChange, onEffortScale, onDone, onRemove } = props;
  const [needsReps, setNeedsReps] = useState(false);
  const completed = isCompleted(set);

  const stepWeight = (direction: 1 | -1) =>
    onChange(({ weight }) => {
      const next = fromKg(weight, unit) + direction * WEIGHT_STEP[unit];
      return { weight: toKg(Math.min(MAX_WEIGHT[unit], Math.max(0, next)), unit) };
    });

  return (
    <div data-set-editor className="space-y-3 rounded-2xl border border-accent/50 p-2.5">
      <div className="flex items-center gap-2">
        <h4 className="font-semibold">{title}</h4>
        <ChoiceChip
          selected={set.isWarmup === true}
          onClick={() => onChange(({ isWarmup }) => ({ isWarmup: isWarmup ? undefined : true }))}
          className="ms-auto rounded-xl px-3 text-sm"
        >
          تسخين
        </ChoiceChip>
        <button
          type="button"
          aria-label="امسح المجموعة"
          onClick={onRemove}
          className="grid size-11 shrink-0 place-items-center rounded-xl text-ink-muted active:bg-surface-raised"
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>

      <div className="grid grid-cols-[1.15fr_1fr] gap-2">
        <NumberStepper
          label={`الوزن (${UNIT_LABELS[unit]})`}
          value={fromKg(set.weight, unit)}
          max={MAX_WEIGHT[unit]}
          onType={(weight) => onChange(() => ({ weight: toKg(weight, unit) }))}
          onStep={stepWeight}
        />
        <NumberStepper
          label="العدات"
          value={set.reps}
          max={MAX_REPS}
          whole
          onType={(reps) => {
            setNeedsReps(false);
            onChange(() => ({ reps }));
          }}
          onStep={(direction) => {
            setNeedsReps(false);
            onChange(({ reps }) => ({ reps: Math.min(MAX_REPS, Math.max(0, reps + direction)) }));
          }}
        />
      </div>

      <EffortPicker
        scale={effortScale}
        rpe={set.rpe}
        onScale={onEffortScale}
        onPick={(rpe) => onChange(() => ({ rpe }))}
      />

      <div>
        <div className="grid grid-cols-4 gap-1.5">
          <MetricHelp metric="rpe" value={set.rpe?.toString()} unit={unit} />
          <MetricHelp metric="rir" value={set.rir?.toString()} unit={unit} />
          <MetricHelp metric="e1rm" value={e1RMText(set, unit)} unit={unit} />
          <MetricHelp
            metric="percent"
            value={set.percent1RM === undefined ? undefined : `${set.percent1RM}%`}
            unit={unit}
          />
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          {set.reps > MAX_E1RM_REPS && !set.isWarmup && <>فوق 10 عدات الـ&nbsp;e1RM مش دقيق، فمش بنحسبه. </>}
          {reference ? (
            <>
              النسبة من {weightText(reference.kg, unit)} {UNIT_LABELS[unit]} ({REFERENCE_SOURCES[reference.source]}).
            </>
          ) : (
            <>الـ&nbsp;%1RM هيظهر بعد أول تمرينة تتحفظ للحركة دي.</>
          )}
        </p>
      </div>

      {needsReps && (
        <p role="alert" className="text-sm font-medium">
          اكتب عملت كام عدة الأول.
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          if (set.reps > 0) onDone();
          else setNeedsReps(true);
        }}
        className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold active:opacity-80 ${
          completed ? 'border border-line' : 'bg-accent text-on-accent'
        }`}
      >
        <Check aria-hidden className="size-5" />
        {completed ? 'تمام' : 'خلّصت المجموعة'}
      </button>
    </div>
  );
}
