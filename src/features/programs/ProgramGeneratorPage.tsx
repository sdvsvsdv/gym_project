import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { PROGRAMS_PATH } from '../../app/navigation.ts';
import { useGoBack } from '../../app/useGoBack.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Group, TextField } from '../../components/fields.tsx';
import { Toast } from '../../components/Toast.tsx';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { Exercise, UserProfile } from '../../db/types.ts';
import {
  analyzePlannedProgram,
  generateProgramFromProfile,
  MAX_DAYS,
  MIN_DAYS,
  pickWeekdays,
  STARTER_TEMPLATES,
  type StarterTemplate,
} from '../../engine/programEngine.ts';
import { GoalStep } from '../onboarding/GoalStep.tsx';
import { createDraft } from '../onboarding/profileDraft.ts';
import { DaysPicker } from '../onboarding/ScheduleStep.tsx';
import { useWorkouts } from '../workout/workoutStore.ts';
import { EditorShell, outlineButton, primaryButton } from './EditorShell.tsx';
import { PlanAudit } from './PlanAudit.tsx';
import { clearProgramNotice, createProgram, useProgramNotice } from './programStore.ts';
import { DayPreview } from './DayPreview.tsx';
import { useSwitchGuard } from './SwitchGuard.tsx';

const NAME_LIMIT = 60;

/** Designs a week from the profile or a template, with its volume and clashes shown before saving. */
export function ProgramGeneratorPage() {
  const [params] = useSearchParams();
  const { status, exercises } = useExercises();
  const profileStatus = useProfile((state) => state.status);
  const profile = useProfile((state) => state.profile);
  if (status === 'loading' || profileStatus === 'loading') return null;
  if (status === 'unavailable') return <Navigate to={PROGRAMS_PATH} replace />;
  const template = STARTER_TEMPLATES.find(({ id }) => id === params.get('template'));
  return <Generator exercises={exercises} profile={profile} template={template} />;
}

interface GeneratorProps {
  exercises: readonly Exercise[];
  profile: UserProfile | undefined;
  template: StarterTemplate | undefined;
}

function Generator({ exercises, profile, template }: GeneratorProps) {
  const navigate = useNavigate();
  const goBack = useGoBack(PROGRAMS_PATH);
  const notice = useProgramNotice((state) => state.notice);
  const preferredSwaps = useWorkouts((state) => state.prefs.preferredSwaps);
  const [draft, setDraft] = useState(() => {
    const { goalMix, addons, daysPerWeek, preferredDays, availableEquipment } = createDraft(profile);
    const days = Math.min(MAX_DAYS, Math.max(MIN_DAYS, template?.daysPerWeek ?? daysPerWeek));
    return {
      name: template?.name ?? '',
      goalMix: template?.goalMix ?? goalMix,
      addons: template ? [...template.addons] : addons,
      daysPerWeek: days,
      preferredDays: preferredDays.length === days ? preferredDays : pickWeekdays(days, preferredDays),
      availableEquipment,
      respectEquipment: true,
      applyPreferredSwaps: true,
    };
  });
  const [saving, setSaving] = useState(false);
  const guard = useSwitchGuard();
  const update = (changes: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...changes }));

  const exerciseMap = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const { name, ...choices } = draft;
  const generate = (newId: () => string) =>
    generateProgramFromProfile(
      { ...choices, name: name.trim() || undefined, preferredSwaps },
      exercises,
      { newId, now: new Date().toISOString() },
    );
  const { goalMix, addons, daysPerWeek, preferredDays, respectEquipment, applyPreferredSwaps } = draft;
  const preview = useMemo(() => {
    let count = 0;
    // Counted ids, so a day that was open stays open while the choices change.
    const generated = generate(() => `preview-${(count += 1)}`);
    return { ...generated, audit: analyzePlannedProgram(generated.program, exercises, { goalMix, addons }) };
    // Left out on purpose: the name changes nothing but itself, and `generate` is new on every render.
  }, [exercises, preferredSwaps, goalMix, addons, daysPerWeek, preferredDays, respectEquipment, applyPreferredSwaps]);

  const substitutions = useMemo(
    () => new Map(preview.substitutions.map((swap) => [swap.slotId, swap])),
    [preview.substitutions],
  );
  const favouriteCount = preview.substitutions.filter(({ reason }) => reason === 'preferred').length;
  const savedSwaps = Object.keys(preferredSwaps ?? {}).length;

  const save = async (isActive: boolean) => {
    if (saving) return;
    setSaving(true);
    const id = await createProgram(generate(() => crypto.randomUUID()).program, isActive);
    if (id === undefined) setSaving(false);
    else void navigate(PROGRAMS_PATH, { replace: true });
  };

  return (
    <>
      <EditorShell
        title="صمّم برنامجك"
        leave="close"
        onLeave={goBack}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={saving} onClick={() => guard.ask(() => void save(true))} className={primaryButton}>
              فعّل البرنامج ده
            </button>
            <button type="button" disabled={saving} onClick={() => void save(false)} className={outlineButton}>
              احفظه كمسودة
            </button>
          </div>
        }
      >
        <div className="space-y-8">
          <TextField
            label="اسم البرنامج"
            value={name}
            onChange={(value) => update({ name: value })}
            placeholder={preview.program.name}
            maxLength={NAME_LIMIT}
          />
          <GoalStep draft={draft} update={update} />
          <DaysPicker draft={draft} update={update} />

          <Group title="على مقاسك">
            <ChoiceChip
              selected={respectEquipment}
              onClick={() => update({ respectEquipment: !respectEquipment })}
              className="w-full rounded-xl px-4 py-2 text-start"
            >
              التزم بالمعدات اللي عندي
            </ChoiceChip>
            <ChoiceChip
              selected={applyPreferredSwaps && savedSwaps > 0}
              onClick={() => update({ applyPreferredSwaps: !applyPreferredSwaps })}
              className="w-full rounded-xl px-4 py-2 text-start"
            >
              طبّق بدايلي المفضّلة
            </ChoiceChip>
            <p role="status" data-swap-count className="text-sm leading-relaxed text-ink-muted tabular-nums">
              {savedSwaps === 0
                ? 'لسه مالكش بدايل مفضّلة. لما تبدّل تمرينة وتحفظها، هتدخل هنا لوحدها.'
                : !applyPreferredSwaps
                  ? 'هنمشي على التمارين الأصلية.'
                  : favouriteCount === 0
                    ? 'بدايلك المفضّلة مش بتيجي في البرنامج ده.'
                    : favouriteCount === 1
                      ? 'طبّقنا بديل واحد من بدايلك.'
                      : `طبّقنا بدايلك في ${favouriteCount} أماكن.`}
            </p>
          </Group>

          <section aria-labelledby="preview-title" className="space-y-3">
            <h2 id="preview-title" className="text-lg font-bold">
              أسبوعك هيبقى كده
            </h2>
            {preview.program.days.map((day, index) => (
              <DayPreview
                key={index}
                day={day}
                exerciseMap={exerciseMap}
                substitutions={substitutions}
                startsOpen={index === 0}
              />
            ))}
            {preview.droppedIds.length > 0 && (
              <p className="px-1 text-sm leading-relaxed text-ink-muted">
                مالقيناش بديل بمعداتك لـ {preview.droppedIds.map((id) => exerciseMap.get(id)?.nameAr).join('، ')}، فشلناها.
              </p>
            )}
          </section>
          <PlanAudit audit={preview.audit} />
        </div>
      </EditorShell>
      {guard.sheet}
      <Toast low notice={notice} onClose={clearProgramNotice} />
    </>
  );
}
