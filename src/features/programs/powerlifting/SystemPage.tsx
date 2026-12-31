import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { POWERLIFTING_PATH, PROGRAMS_PATH } from '../../../app/navigation.ts';
import { useGoBack } from '../../../app/useGoBack.ts';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Group } from '../../../components/fields.tsx';
import { Toast } from '../../../components/Toast.tsx';
import { BIG3_LABELS, FULL_GYM } from '../../../config/profileOptions.ts';
import { useExercises } from '../../../db/exerciseStore.ts';
import { useProfile } from '../../../db/profileStore.ts';
import type { Big3Family, Exercise, UserProfile } from '../../../db/types.ts';
import {
  BIG3,
  findSystem,
  generatePowerliftingProgram,
  MAX_COMMITMENT,
  TRAINING_MAX_PCT,
  weeksLabel,
  type PowerliftingSystem,
} from '../../../engine/powerliftingEngine.ts';
import { analyzePlannedProgram, daysLabel } from '../../../engine/programEngine.ts';
import { dayForWeek } from '../../../engine/slotLoads.ts';
import { fromKg, toKg } from '../../../utils/numbers.ts';
import { NumberStepper } from '../../workout/components/NumberStepper.tsx';
import { UNIT_LABELS, weightText } from '../../workout/format.ts';
import { useWorkouts } from '../../workout/workoutStore.ts';
import { DayPreview } from '../DayPreview.tsx';
import { EditorShell, outlineButton, primaryButton } from '../EditorShell.tsx';
import { PlanAudit } from '../PlanAudit.tsx';
import { clearProgramNotice, createProgram, useProgramNotice } from '../programStore.ts';
import { useSwitchGuard } from '../SwitchGuard.tsx';
import { LEVEL_LABELS, Signature } from './SystemsExplorer.tsx';

/** One classic system: what it is, its week on the user's equipment, and the length to agree on. */
export function SystemPage() {
  const system = findSystem(useParams().systemId);
  const { status, exercises } = useExercises();
  const profileStatus = useProfile((state) => state.status);
  const profile = useProfile((state) => state.profile);
  if (status === 'loading' || profileStatus === 'loading') return null;
  if (!system || status === 'unavailable') return <Navigate to={POWERLIFTING_PATH} replace />;
  return <SystemDetails key={system.id} system={system} exercises={exercises} profile={profile} />;
}

interface SystemDetailsProps {
  system: PowerliftingSystem;
  exercises: readonly Exercise[];
  profile: UserProfile | undefined;
}

function SystemDetails({ system, exercises, profile }: SystemDetailsProps) {
  const navigate = useNavigate();
  const goBack = useGoBack(POWERLIFTING_PATH);
  const guard = useSwitchGuard();
  const notice = useProgramNotice((state) => state.notice);
  const preferredSwaps = useWorkouts((state) => state.prefs.preferredSwaps);
  const [weeks, setWeeks] = useState(system.commitmentWeeks.suggested);
  const [week, setWeek] = useState(1);
  const [maxes, setMaxes] = useState<UserProfile['estimated1RM']>(profile?.estimated1RM ?? {});
  const [saving, setSaving] = useState(false);

  const unit = profile?.unit ?? 'kg';
  const availableEquipment = profile?.availableEquipment ?? FULL_GYM;
  const preferredDays = profile?.preferredDays;
  const exerciseMap = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const generate = (newId: () => string) =>
    generatePowerliftingProgram(
      system.id,
      { preferredDays: preferredDays ?? [], availableEquipment, preferredSwaps, commitmentWeeks: Math.max(1, weeks) },
      exercises,
      { newId, now: new Date().toISOString() },
    );
  const preview = useMemo(() => {
    let count = 0;
    return generate(() => `preview-${(count += 1)}`);
    // `generate` is new on every render, and reads nothing else that changes.
  }, [system, exercises, preferredSwaps, availableEquipment, preferredDays, weeks]);
  const cycle = preview.program.weekCount;
  const shownWeek = Math.min(week, cycle);
  const days = useMemo(() => preview.program.days.map((day) => dayForWeek(day, shownWeek)), [preview, shownWeek]);
  const audit = useMemo(() => analyzePlannedProgram({ days }, exercises, profile), [days, exercises, profile]);
  const substitutions = useMemo(() => new Map(preview.substitutions.map((swap) => [swap.slotId, swap])), [preview]);

  const usesPercent = preview.program.days.some(({ slots }) => slots.some(({ intensityType }) => intensityType === 'percent_1rm'));
  const needsBar = !availableEquipment.includes('barbell') || !availableEquipment.includes('rack');
  const setMax = (lift: Big3Family, value: number) =>
    setMaxes(({ [lift]: _, ...rest }) => (value > 0 ? { ...rest, [lift]: toKg(value, unit) } : rest));

  const save = async (isActive: boolean) => {
    if (saving || weeks < 1) return;
    setSaving(true);
    const changed = JSON.stringify(maxes) !== JSON.stringify(profile?.estimated1RM ?? {});
    const id = await createProgram(generate(() => crypto.randomUUID()).program, isActive, usesPercent && changed ? maxes : undefined);
    if (id === undefined) setSaving(false);
    else void navigate(PROGRAMS_PATH, { replace: true });
  };

  return (
    <>
      <EditorShell
        title={system.titleEn}
        leave="back"
        onLeave={goBack}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={saving || weeks < 1} onClick={() => guard.ask(() => void save(true))} className={primaryButton}>
              فعّل النظام ده
            </button>
            <button type="button" disabled={saving || weeks < 1} onClick={() => void save(false)} className={outlineButton}>
              احفظه كمسودة
            </button>
          </div>
        }
      >
        <div className="space-y-7">
          <section className="space-y-3">
            <p className="text-lg leading-relaxed">{system.philosophyAr}</p>
            <p className="text-sm font-semibold text-accent">
              {LEVEL_LABELS[system.level]} · {daysLabel(system.daysPerWeek)}
            </p>
            <Signature system={system} />
            <div className="grid gap-2 text-sm leading-relaxed">
              <div className="rounded-2xl border border-line bg-surface p-3">
                <h2 className="font-semibold">بيكسب في</h2>
                <ul className="list-disc ps-5">{system.prosAr.map((text) => <li key={text}>{text}</li>)}</ul>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-3">
                <h2 className="font-semibold">خد بالك من</h2>
                <ul className="list-disc ps-5">{system.tradeoffsAr.map((text) => <li key={text}>{text}</li>)}</ul>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-3">
                <h2 className="font-semibold">بتزوّد إزاي</h2>
                <p>{system.progressionAr}</p>
              </div>
            </div>
          </section>

          {needsBar && (
            <p data-needs-bar className="rounded-2xl border border-caution/40 bg-caution/10 p-3 leading-relaxed">
              النظام ده مبني على البار والـ&nbsp;Rack، ومعداتك مفيهاش الاتنين. حطينا بدايل بالـ&nbsp;RPE، بس هتستفيد منه أكتر في جيم كامل.
            </p>
          )}

          <Group title="هتلتزم بيه قد إيه؟" note="الاتفاق ده مع نفسك. تقدر تعدّله بعدين.">
            <div className="flex flex-wrap gap-2">
              {system.commitmentWeeks.choices.map((choice) => (
                <ChoiceChip key={choice} selected={weeks === choice} onClick={() => setWeeks(choice)} className="rounded-xl px-3">
                  {weeksLabel(choice)}
                </ChoiceChip>
              ))}
            </div>
            <NumberStepper
              whole
              label="أو مدة مخصصة بالأسابيع"
              value={weeks}
              max={MAX_COMMITMENT}
              onType={setWeeks}
              onStep={(direction) => setWeeks(Math.min(MAX_COMMITMENT, Math.max(1, weeks + direction)))}
            />
          </Group>

          {usesPercent && (
            <Group
              title={`أحسن 1RM ليك (${UNIT_LABELS[unit]})`}
              note={
                system.usesTrainingMax
                  ? `اكتب رقمك الحقيقي، واحنا بنحسب على Training Max = ${TRAINING_MAX_PCT}% منه.`
                  : 'رقم رفعته بجد أو متأكد منه، مش رقم نفسك فيه. الأوزان بتتحسب منه.'
              }
            >
              {BIG3.map((lift) => (
                <div key={lift}>
                  <NumberStepper
                    label={BIG3_LABELS[lift]}
                    value={fromKg(maxes[lift] ?? 0, unit)}
                    max={unit === 'kg' ? 600 : 1300}
                    onType={(value) => setMax(lift, value)}
                    onStep={(direction) => setMax(lift, Math.max(0, fromKg(maxes[lift] ?? 0, unit) + direction * (unit === 'kg' ? 2.5 : 5)))}
                  />
                  {system.usesTrainingMax && maxes[lift] !== undefined && (
                    <p data-training-max={lift} className="mt-1 text-sm text-ink-muted tabular-nums">
                      Training Max: {weightText((maxes[lift] * TRAINING_MAX_PCT) / 100, unit)} {UNIT_LABELS[unit]}
                    </p>
                  )}
                </div>
              ))}
              <p className="text-sm leading-relaxed text-ink-muted">
                أي تعديل هنا هيتحفظ في ملفك مع البرنامج. سيبها فاضية لو مش عارف، واكتبها بعدين.
              </p>
            </Group>
          )}

          <section aria-labelledby="system-week-title" className="space-y-3">
            <h2 id="system-week-title" className="text-lg font-bold">
              أسبوعك هيبقى كده
            </h2>
            {cycle > 1 && (
              <div role="group" aria-label="أسبوع المعاينة" className="flex flex-wrap gap-2">
                {Array.from({ length: cycle }, (_, index) => index + 1).map((option) => (
                  <ChoiceChip
                    key={option}
                    selected={shownWeek === option}
                    onClick={() => setWeek(option)}
                    className="rounded-full px-3 text-sm"
                  >
                    أسبوع {option}
                  </ChoiceChip>
                ))}
              </div>
            )}
            {days.map((day, index) => (
              <DayPreview key={index} day={day} exerciseMap={exerciseMap} substitutions={substitutions} startsOpen={index === 0} />
            ))}
            {preview.droppedIds.length > 0 && (
              <p className="px-1 text-sm leading-relaxed text-ink-muted">
                مالقيناش بديل بمعداتك لـ {preview.droppedIds.map((id) => exerciseMap.get(id)?.nameAr).join('، ')}، فشلناها.
              </p>
            )}
          </section>
          <PlanAudit audit={audit} />
        </div>
      </EditorShell>
      {guard.sheet}
      <Toast low notice={notice} onClose={clearProgramNotice} />
    </>
  );
}
