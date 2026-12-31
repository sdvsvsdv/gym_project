import { Link } from 'react-router-dom';
import { EDIT_PROFILE_PATH } from '../../app/navigation.ts';
import type { Big3Family, ProgramExerciseSlot } from '../../db/types.ts';
import { prescribeSets, slotForWeek } from '../../engine/slotLoads.ts';
import type { Reference1RM } from '../../engine/workoutMath.ts';
import type { WeightUnit } from '../../utils/numbers.ts';
import { UNIT_LABELS, weightText } from '../workout/format.ts';

const SOURCES: Record<Reference1RM['source'], string> = {
  profile: 'من ملفك',
  history: 'من أحسن مجموعة ليك',
  parent_lift: 'من الرفعة الأساسية',
};

interface LoadHintProps {
  slot: ProgramExerciseSlot;
  reference: Reference1RM | undefined;
  unit: WeightUnit;
  /** Lift whose max the profile keeps, if this is one of them. */
  lift: Big3Family | undefined;
}

/** What the percentages of a slot are in real weight. Nothing for a slot without percentages. */
export function LoadHint({ slot: source, reference, unit, lift }: LoadHintProps) {
  const slot = slotForWeek(source, 1);
  if (slot.intensityType !== 'percent_1rm') return null;
  if (!reference) {
    return (
      <p data-load-hint="missing" className="text-sm leading-relaxed">
        {lift ? (
          <>
            مفيش 1RM محفوظ للرفعة دي، فمش هنخمّن وزن.{' '}
            <Link to={EDIT_PROFILE_PATH} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
              اكتبه في ملفك
            </Link>
          </>
        ) : (
          'أول تمرينة تسجلها هنا هنحسب منها أوزانك. ابدأ بوزن مريح.'
        )}
      </p>
    );
  }
  const base = slot.percentBase === 'training_max' ? 'Training Max' : '1RM';
  const weights = prescribeSets(slot, reference.kg, unit).map(({ weight }) => weightText(weight, unit));
  const isWave = slot.waves !== undefined;
  const shown = isWave ? weights.filter((weight, index) => weight !== weights[index - 1]) : weights.slice(0, 1);
  const backoff = !isWave && slot.backoffSets ? weights.at(-1) : undefined;
  return (
    <p data-load-hint="ready" className="text-sm leading-relaxed text-ink-muted tabular-nums">
      {isWave ? 'أوزانك' : <><bdi dir="ltr">{slot.targetValue}%</bdi> من {base}</>} ≈{' '}
      <span className="font-semibold text-ink">
        <bdi dir="ltr">{shown.join(' · ')}</bdi> {UNIT_LABELS[unit]}
      </span>
      {backoff && (
        <>
          ، والـ&nbsp;Back-offs{' '}
          <span className="font-semibold text-ink">
            {backoff} {UNIT_LABELS[unit]}
          </span>
        </>
      )}
      . الـ&nbsp;1RM: {weightText(reference.kg, unit)} ({SOURCES[reference.source]})
      {slot.percentBase === 'training_max' && '، والـ\u00a0Training Max هو 90% منه عشان كده النسبة مريحة'}.
    </p>
  );
}
