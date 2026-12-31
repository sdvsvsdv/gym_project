import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { BIG3_LABELS } from '../../../config/profileOptions.ts';
import { useProfile } from '../../../db/profileStore.ts';
import type { Big3Family } from '../../../db/types.ts';
import {
  baselineMaxes,
  BIG3,
  INTENSITY_ZONES,
  QUICK_STRUCTURES,
  recommendSetStructure,
  resolvePercent1RMWeight,
  type Readiness,
  type SetGoal,
  type SlotDose,
  type WeekPhase,
} from '../../../engine/powerliftingEngine.ts';
import { prescribeSets, TRAINING_MAX_PCT } from '../../../engine/slotLoads.ts';
import { fromKg, toKg, type WeightUnit } from '../../../utils/numbers.ts';
import { NumberStepper } from '../../workout/components/NumberStepper.tsx';
import { UNIT_LABELS, weightText } from '../../workout/format.ts';
import { useWorkouts } from '../../workout/workoutStore.ts';

type Lift = Big3Family | 'custom';

const PHASES: readonly [WeekPhase, string][] = [
  ['accumulation', 'بناء حجم'],
  ['strength', 'قوة'],
  ['peaking', 'Peaking'],
  ['deload', 'تخفيف'],
  ['test', 'يوم اختبار'],
];
const GOALS: readonly [SetGoal, string][] = [
  ['strength', 'قوة'],
  ['size', 'حجم'],
  ['speed', 'سرعة'],
];
const READINESS: readonly [Readiness, string][] = [
  ['fresh', 'فايق'],
  ['normal', 'عادي'],
  ['tired', 'تعبان'],
];

function Choices<T extends string>(props: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | undefined;
  onPick: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={props.label} className="space-y-1.5">
      <p className="text-sm text-ink-muted">{props.label}</p>
      <div className="flex flex-wrap gap-1.5">
        {props.options.map(([id, label]) => (
          <ChoiceChip key={id} selected={props.value === id} onClick={() => props.onPick(id)} className="rounded-xl px-3 text-sm">
            <bdi>{label}</bdi>
          </ChoiceChip>
        ))}
      </div>
    </div>
  );
}

/** Every set with its real weight. */
function SetList({ dose, maxKg, unit }: { dose: SlotDose; maxKg: number; unit: WeightUnit }) {
  return (
    <ol data-set-list className="divide-y divide-line">
      {prescribeSets(dose, maxKg, unit).map(({ weight }, index) => {
        const isBackoff = index >= dose.targetSets;
        return (
          <li key={index} className="flex min-h-10 items-center justify-between gap-3">
            <span className="text-sm text-ink-muted">
              {isBackoff ? 'Back-off' : dose.isTopSet ? 'Top set' : `مجموعة ${index + 1}`}
            </span>
            <span className="font-semibold tabular-nums">
              {weightText(weight, unit)} {UNIT_LABELS[unit]} × <bdi dir="ltr">{(isBackoff && dose.backoffRepRange) || dose.repRange}</bdi>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function PercentCalculator() {
  const profile = useProfile((state) => state.profile);
  const logs = useWorkouts((state) => state.logs);
  const unit = profile?.unit ?? 'kg';
  const known = baselineMaxes(profile?.estimated1RM, logs);
  const [lift, setLift] = useState<Lift>('squat');
  /** kg, for lifts whose number was changed here. The profile stays as it is. */
  const [typed, setTyped] = useState<Partial<Record<Lift, number>>>({});
  const [quickId, setQuickId] = useState(QUICK_STRUCTURES[0]!.id);
  const [phase, setPhase] = useState<WeekPhase>('strength');
  const [goal, setGoal] = useState<SetGoal>('strength');
  const [readiness, setReadiness] = useState<Readiness>('normal');

  const maxKg = typed[lift] ?? (lift === 'custom' ? 0 : (known[lift] ?? 0));
  const setMax = (value: number) => setTyped((current) => ({ ...current, [lift]: toKg(value, unit) }));
  const quick = QUICK_STRUCTURES.find(({ id }) => id === quickId)!;
  const advice = recommendSetStructure({ goal, weekPhase: phase, readiness, lift: lift === 'custom' ? 'bench' : lift });
  const card = 'space-y-3 rounded-2xl border border-line bg-surface p-4';

  return (
    <div className="space-y-4">
      <section className={card}>
        <Choices
          label="الرفعة"
          options={[...BIG3.map((id) => [id, BIG3_LABELS[id]] as const), ['custom', 'رفعة تانية'] as const]}
          value={lift}
          onPick={setLift}
        />
        <NumberStepper
          key={lift}
          label={`الـ 1RM (${UNIT_LABELS[unit]})`}
          value={fromKg(maxKg, unit)}
          max={unit === 'kg' ? 600 : 1300}
          onType={setMax}
          onStep={(direction) => setMax(Math.max(0, fromKg(maxKg, unit) + direction * (unit === 'kg' ? 2.5 : 5)))}
        />
        <p className="text-sm leading-relaxed text-ink-muted tabular-nums">
          {maxKg > 0
            ? `Training Max (${TRAINING_MAX_PCT}%): ${weightText((maxKg * TRAINING_MAX_PCT) / 100, unit)} ${UNIT_LABELS[unit]}. أنظمة زي 5/3/1 بتحسب منه.`
            : 'اكتب أحسن عدة واحدة نضيفة ليك، ونحسب الباقي.'}
        </p>
      </section>

      <section aria-labelledby="zones-title" className="space-y-2">
        <h2 id="zones-title" className="text-lg font-bold">
          إمتى تلعب على كام؟
        </h2>
        <ul className="space-y-2">
          {INTENSITY_ZONES.map((zone) => {
            const resolved = resolvePercent1RMWeight(zone.percent, maxKg, unit);
            return (
              <li
                key={zone.percent}
                data-zone={zone.percent}
                className={`rounded-2xl border p-4 ${zone.isRare ? 'border-caution/40 bg-caution/10' : 'border-line bg-surface'}`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-bold">
                    <bdi dir="ltr" className={zone.isRare ? 'text-caution' : 'text-accent'}>
                      {zone.percent}%
                    </bdi>{' '}
                    {zone.nameAr}
                  </h3>
                  <span data-zone-weight className="shrink-0 text-lg font-bold tabular-nums">
                    {resolved.ok ? `${weightText(resolved.kg, unit)} ${UNIT_LABELS[unit]}` : '—'}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-ink-muted">
                  <bdi dir="ltr">{zone.rangeAr}</bdi> · المجموعات <bdi dir="ltr">{zone.setsAr}</bdi> · العدات <bdi dir="ltr">{zone.repsAr}</bdi> ·{' '}
                  <bdi dir="ltr">RPE {zone.rpeAr}</bdi>
                </p>
                <p className="mt-1.5 text-sm leading-relaxed">
                  <span className="font-semibold">{zone.whenAr}</span> {zone.ruleAr}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="quick-title" className={card}>
        <h2 id="quick-title" className="text-lg font-bold">
          مجموعاتك بالوزن
        </h2>
        <Choices
          label="الشكل"
          options={QUICK_STRUCTURES.map(({ id, labelAr }) => [id, labelAr] as const)}
          value={quickId}
          onPick={setQuickId}
        />
        <p className="text-sm leading-relaxed text-ink-muted">
          {quick.hintAr} <bdi dir="ltr">{quick.dose.targetValue}%</bdi>
          {quick.dose.backoffDropPct !== undefined && <>، وبعدها أخف <bdi dir="ltr">{quick.dose.backoffDropPct}%</bdi></>}.
        </p>
        {maxKg > 0 ? <SetList dose={quick.dose} maxKg={maxKg} unit={unit} /> : <p className="text-sm">اكتب الـ&nbsp;1RM فوق الأول.</p>}
      </section>

      <section aria-labelledby="advice-title" className={card}>
        <h2 id="advice-title" className="text-lg font-bold">
          ألعب كام مجموعة النهارده؟
        </h2>
        <Choices label="انت في مرحلة إيه؟" options={PHASES} value={phase} onPick={setPhase} />
        <Choices label="هدفك من الرفعة" options={GOALS} value={goal} onPick={setGoal} />
        <Choices label="يومك عامل إزاي؟" options={READINESS} value={readiness} onPick={setReadiness} />
        <div
          data-advice={advice.structure}
          className={`rounded-xl p-3 leading-relaxed ${advice.isRare ? 'border border-caution/40 bg-caution/10' : 'bg-surface-raised'}`}
        >
          <p className="font-bold">
            <bdi dir="rtl">{advice.titleAr}</bdi>
          </p>
          <p className="text-sm">{advice.whyAr}</p>
          <p className="mt-1 text-sm text-ink-muted">
            <bdi dir="ltr">{advice.dose.targetValue}%</bdi>
            {advice.dose.backoffDropPct !== undefined && <> ثم <bdi dir="ltr">−{advice.dose.backoffDropPct}%</bdi></>} · وقّف لو عدّيت RPE {advice.dose.capRpe}
          </p>
        </div>
        {maxKg > 0 && <SetList dose={advice.dose} maxKg={maxKg} unit={unit} />}
      </section>
    </div>
  );
}
