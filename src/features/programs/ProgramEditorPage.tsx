import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { PROGRAMS_PATH } from '../../app/navigation.ts';
import { useGoBack } from '../../app/useGoBack.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { TextField } from '../../components/fields.tsx';
import { ConfirmSheet } from '../../components/Sheet.tsx';
import { Toast } from '../../components/Toast.tsx';
import { WEEKDAYS } from '../../config/profileOptions.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { Exercise, ProgramDay, TrainingProgram } from '../../db/types.ts';
import { exercisesLabel } from '../../engine/coachRules.ts';
import { programOnDate, slotForWeek } from '../../engine/slotLoads.ts';
import { reference1RM } from '../../engine/workoutMath.ts';
import { useToday } from '../../utils/useToday.ts';
import { analyzePlannedProgram, newSlot } from '../../engine/programEngine.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { ExercisePicker } from '../workout/components/ExercisePicker.tsx';
import { usePrograms } from './activeProgram.ts';
import { EditorShell, outlineButton, primaryButton } from './EditorShell.tsx';
import { PlanAudit, PlanSummary } from './PlanAudit.tsx';
import { clearProgramNotice, saveProgram, setProgramNotice, useProgramNotice, type SlotChanges } from './programStore.ts';
import { MoveButtons, SlotEditor } from './SlotEditor.tsx';
import { SlotSwapSheet } from './SlotSwapSheet.tsx';

const NAME_LIMIT = 60;
const LABEL_LIMIT = 40;
const NOTES_LIMIT = 300;
const MAX_PROGRAM_DAYS = 7;

/** Unsaved edits by program, so the phone's back button cannot lose them. */
const keptDrafts = new Map<string, TrainingProgram>();

const sameContent = (a: TrainingProgram, b: TrainingProgram) =>
  JSON.stringify([a.name, a.notesAr ?? '', a.days]) === JSON.stringify([b.name, b.notesAr ?? '', b.days]);

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** `up` and `down` for one entry of a list, each missing at its end. */
const moves = (index: number, length: number, move: (to: number) => void) => ({
  ...(index > 0 && { up: () => move(index - 1) }),
  ...(index < length - 1 && { down: () => move(index + 1) }),
});

const latinReps = (text: string) =>
  text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)).replace(/[–—]/g, '-');

/** Fills in what may be left empty. */
const cleaned = (draft: TrainingProgram, stored: TrainingProgram): TrainingProgram => ({
  ...draft,
  name: draft.name.trim() || stored.name,
  notesAr: draft.notesAr?.trim() || undefined,
  days: draft.days.map((day, index) => ({
    ...day,
    labelAr: day.labelAr.trim() || `يوم ${index + 1}`,
    slots: day.slots.map((slot) => {
      // The plain fields of a wave describe its first week.
      const { targetSets, repRange, targetValue, backoffRepRange } = slotForWeek(slot, 1);
      return {
        ...slot,
        targetSets: Math.max(1, targetSets),
        repRange: repRange.trim(),
        targetValue,
        backoffRepRange: backoffRepRange?.trim() || undefined,
      };
    }),
  })),
});

/** Edits a saved program. Nothing is stored until the save button. */
export function ProgramEditorPage() {
  const { id = '' } = useParams();
  const { status, programs } = usePrograms();
  const { status: libraryStatus, exercises } = useExercises();
  if (status === 'loading' || libraryStatus === 'loading') return null;
  const stored = programs.find((program) => program.id === id);
  if (!stored) return <Navigate to={PROGRAMS_PATH} replace />;
  return <Editor key={id} stored={stored} exercises={exercises} />;
}

function Editor({ stored, exercises }: { stored: TrainingProgram; exercises: readonly Exercise[] }) {
  const goBack = useGoBack(PROGRAMS_PATH);
  const notesId = useId();
  const profile = useProfile((state) => state.profile);
  const logs = useWorkouts((state) => state.logs);
  const today = useToday();
  const notice = useProgramNotice((state) => state.notice);
  const [draft, setDraft] = useState(() => {
    const kept = keptDrafts.get(stored.id);
    // A swap during a session may have changed the program since. The stored one wins then.
    return kept?.updatedAt === stored.updatedAt ? kept : stored;
  });
  const [restored, setRestored] = useState(draft !== stored);
  const [tab, setTab] = useState<'days' | 'audit'>('days');
  const [openDayId, setOpenDayId] = useState<string | undefined>(stored.days[0]?.dayId);
  const [openSlotId, setOpenSlotId] = useState<string>();
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removingDay, setRemovingDay] = useState<ProgramDay>();
  const [pickingFor, setPickingFor] = useState<string>();
  const [swapping, setSwapping] = useState<{ dayId: string; slotId: string }>();

  const exerciseMap = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const audit = useMemo(() => analyzePlannedProgram(programOnDate(draft, today), exercises, profile), [draft, today, exercises, profile]);
  const isDirty = !sameContent(draft, stored);

  useEffect(() => {
    if (isDirty) keptDrafts.set(stored.id, draft);
    else keptDrafts.delete(stored.id);
  }, [isDirty, draft, stored.id]);

  const edit = (changes: Partial<TrainingProgram>) => setDraft((current) => ({ ...current, ...changes }));
  const editDays = (change: (days: ProgramDay[]) => ProgramDay[]) =>
    setDraft((current) => ({ ...current, days: change(current.days) }));
  const editDay = (dayId: string, change: (day: ProgramDay) => ProgramDay) =>
    editDays((days) => days.map((day) => (day.dayId === dayId ? change(day) : day)));
  const editSlot = (dayId: string, slotId: string, changes: SlotChanges) =>
    editDay(dayId, (day) => ({
      ...day,
      slots: day.slots.map((slot) => (slot.slotId === slotId ? { ...slot, ...changes } : slot)),
    }));

  /** One day per weekday: the day that had it takes this one's in exchange. */
  const setWeekday = (dayId: string, weekday: number | undefined) =>
    editDays((days) => {
      const previous = days.find((day) => day.dayId === dayId)?.weekday;
      const withWeekday = ({ weekday: _, ...day }: ProgramDay, value: number | undefined): ProgramDay =>
        value === undefined ? day : { ...day, weekday: value };
      return days.map((day) => {
        if (day.dayId === dayId) return withWeekday(day, weekday);
        return weekday !== undefined && day.weekday === weekday ? withWeekday(day, previous) : day;
      });
    });

  const addDay = () => {
    const dayId = crypto.randomUUID();
    editDays((days) => {
      const taken = days.map(({ weekday }) => weekday);
      const free = WEEKDAYS.findIndex((_, weekday) => !taken.includes(weekday));
      const usesWeekdays = taken.some((weekday) => weekday !== undefined);
      return [
        ...days,
        {
          dayId,
          labelAr: `يوم ${days.length + 1}`,
          splitType: 'full_body',
          ...(usesWeekdays && free >= 0 && { weekday: free }),
          slots: [],
        },
      ];
    });
    setOpenDayId(dayId);
  };

  const addSlot = (dayId: string, exercise: Exercise) =>
    editDay(dayId, (day) => ({
      ...day,
      slots: [...day.slots, newSlot(exercise, draft.goalMixSnapshot, crypto.randomUUID())],
    }));

  const save = async () => {
    if (saving) return;
    const incomplete = draft.days
      .flatMap((day) => day.slots.map((slot) => ({ day, slot })))
      .find(({ slot }) => slot.repRange.trim() === '');
    if (incomplete) {
      setShowErrors(true);
      setTab('days');
      setOpenDayId(incomplete.day.dayId);
      setOpenSlotId(incomplete.slot.slotId);
      setProgramNotice({ kind: 'error', text: 'فيه تمرينة من غير تكرارات. اكتبها واحفظ تاني.' });
      return;
    }
    setSaving(true);
    const saved = await saveProgram(cleaned(draft, stored));
    setSaving(false);
    if (!saved) return;
    setShowErrors(false);
    setRestored(false);
    setDraft(saved);
  };

  const pickingDay = draft.days.find(({ dayId }) => dayId === pickingFor);
  const swapDay = draft.days.find(({ dayId }) => dayId === swapping?.dayId);
  const swapSource = exerciseMap.get(swapDay?.slots.find(({ slotId }) => slotId === swapping?.slotId)?.exerciseId ?? '');

  return (
    <>
      <EditorShell
        title="عدّل البرنامج"
        leave="back"
        onLeave={() => (isDirty ? setLeaving(true) : goBack())}
        footer={
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <PlanSummary audit={audit} />
            </div>
            <button
              type="button"
              disabled={!isDirty || saving}
              onClick={() => void save()}
              className={`${primaryButton} min-w-32 shrink-0`}
            >
              {isDirty ? 'احفظ' : 'محفوظ'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {restored && isDirty && (
            <div role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
              <p>رجّعنالك تعديلاتك اللي ماتحفظتش.</p>
              <button
                type="button"
                onClick={() => {
                  setDraft(stored);
                  setRestored(false);
                }}
                className="min-h-11 text-sm font-medium text-ink-muted underline underline-offset-4"
              >
                ارجع للنسخة المحفوظة
              </button>
            </div>
          )}
          <TextField
            label="اسم البرنامج"
            value={draft.name}
            onChange={(name) => edit({ name })}
            placeholder={stored.name}
            maxLength={NAME_LIMIT}
          />
          <div>
            <label htmlFor={notesId} className="mb-1.5 block font-medium">
              وصف أو ملاحظة
            </label>
            <textarea
              id={notesId}
              dir="auto"
              rows={2}
              maxLength={NOTES_LIMIT}
              value={draft.notesAr ?? ''}
              onChange={(event) => edit({ notesAr: event.target.value || undefined })}
              className="block w-full rounded-xl border border-line bg-surface px-4 py-3 leading-relaxed outline-none focus:border-accent"
            />
          </div>

          <div role="group" aria-label="طريقة العرض" className="grid grid-cols-2 gap-2">
            <ChoiceChip selected={tab === 'days'} onClick={() => setTab('days')} className="rounded-xl px-2">
              الأيام
            </ChoiceChip>
            <ChoiceChip selected={tab === 'audit'} onClick={() => setTab('audit')} className="rounded-xl px-2">
              مراجعة الأسبوع
              {audit.overlaps.length > 0 && (
                <span className="ms-1.5 rounded-full bg-caution/15 px-2 py-0.5 text-xs text-caution tabular-nums">
                  {audit.overlaps.length}
                  <span className="sr-only"> تنبيه</span>
                </span>
              )}
            </ChoiceChip>
          </div>

          {tab === 'audit' ? (
            <PlanAudit audit={audit} />
          ) : (
            <div className="space-y-3">
              {draft.days.map((day, index) => {
                const isOpen = day.dayId === openDayId;
                return (
                  <section
                    key={day.dayId}
                    data-day={day.dayId}
                    aria-label={day.labelAr}
                    className="rounded-2xl border border-line bg-surface p-3"
                  >
                    <div className="flex items-center">
                      <h2 className="min-w-0 flex-1">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenDayId(isOpen ? undefined : day.dayId)}
                          className="flex min-h-12 w-full items-center gap-2 rounded-xl text-start active:bg-surface-raised"
                        >
                          <ChevronDown
                            aria-hidden
                            className={`size-5 shrink-0 text-ink-muted ${isOpen ? 'rotate-180' : ''}`}
                          />
                          <span className="min-w-0">
                            <span className="block text-lg leading-snug font-bold wrap-anywhere">
                              <bdi dir="rtl">{day.labelAr || `يوم ${index + 1}`}</bdi>
                            </span>
                            <span className="block text-sm text-ink-muted">
                              {day.weekday === undefined ? 'أي يوم' : WEEKDAYS[day.weekday]} ·{' '}
                              {day.slots.length === 0 ? 'من غير تمارين' : exercisesLabel(day.slots.length)}
                            </span>
                          </span>
                        </button>
                      </h2>
                      <MoveButtons
                        name={day.labelAr}
                        onMove={moves(index, draft.days.length, (to) => editDays((days) => moved(days, index, to)))}
                      />
                    </div>

                    {isOpen && (
                      <div className="mt-3 space-y-3">
                        <TextField
                          label="اسم اليوم"
                          value={day.labelAr}
                          onChange={(labelAr) => editDay(day.dayId, (current) => ({ ...current, labelAr }))}
                          maxLength={LABEL_LIMIT}
                        />
                        <div role="group" aria-label="يوم الأسبوع" className="grid grid-cols-4 gap-1.5">
                          {[...WEEKDAYS, 'أي يوم'].map((label, option) => {
                            const weekday = option < WEEKDAYS.length ? option : undefined;
                            return (
                              <ChoiceChip
                                key={label}
                                selected={day.weekday === weekday}
                                onClick={() => setWeekday(day.dayId, weekday)}
                                className="rounded-xl px-1 text-sm"
                              >
                                {label}
                              </ChoiceChip>
                            );
                          })}
                        </div>
                        <ul className="divide-y divide-line">
                          {day.slots.map((slot, slotIndex) => (
                            <SlotEditor
                              key={slot.slotId}
                              slot={slot}
                              exercise={exerciseMap.get(slot.exerciseId)}
                              reference={reference1RM(exerciseMap.get(slot.exerciseId), profile?.estimated1RM, logs)}
                              unit={profile?.unit ?? 'kg'}
                              expanded={slot.slotId === openSlotId}
                              repsError={showErrors && slot.repRange.trim() === '' ? 'اكتب التكرارات، زي 8-12.' : undefined}
                              onToggle={() => setOpenSlotId(slot.slotId === openSlotId ? undefined : slot.slotId)}
                              onChange={(changes) =>
                                editSlot(day.dayId, slot.slotId, {
                                  ...changes,
                                  ...(changes.repRange !== undefined && { repRange: latinReps(changes.repRange) }),
                                  ...(changes.backoffRepRange !== undefined && {
                                    backoffRepRange: latinReps(changes.backoffRepRange),
                                  }),
                                })
                              }
                              onMove={moves(slotIndex, day.slots.length, (to) =>
                                editDay(day.dayId, (current) => ({
                                  ...current,
                                  slots: moved(current.slots, slotIndex, to),
                                })),
                              )}
                              onSwap={() => setSwapping({ dayId: day.dayId, slotId: slot.slotId })}
                              onRemove={() =>
                                editDay(day.dayId, (current) => ({
                                  ...current,
                                  slots: current.slots.filter(({ slotId }) => slotId !== slot.slotId),
                                }))
                              }
                            />
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => setPickingFor(day.dayId)}
                          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-accent/60 font-semibold text-accent active:bg-accent/10"
                        >
                          <Plus aria-hidden className="size-5" />
                          ضيف تمرينة
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemovingDay(day)}
                          className="flex min-h-11 items-center gap-2 px-1 text-sm font-medium text-ink-muted"
                        >
                          <Trash2 aria-hidden className="size-4" />
                          شيل اليوم ده
                        </button>
                      </div>
                    )}
                  </section>
                );
              })}
              {draft.days.length < MAX_PROGRAM_DAYS && (
                <button
                  type="button"
                  onClick={addDay}
                  className={`${outlineButton} flex w-full items-center justify-center gap-2`}
                >
                  <Plus aria-hidden className="size-5" />
                  ضيف يوم
                </button>
              )}
            </div>
          )}
        </div>
      </EditorShell>

      {pickingDay && (
        <ExercisePicker
          addedIds={pickingDay.slots.map(({ exerciseId }) => exerciseId)}
          onPick={(exercise) => addSlot(pickingDay.dayId, exercise)}
          onClose={() => setPickingFor(undefined)}
        />
      )}
      {swapping && swapDay && swapSource && (
        <SlotSwapSheet
          source={swapSource}
          exercises={exercises}
          dayIds={swapDay.slots.map(({ exerciseId }) => exerciseId)}
          availableEquipment={profile?.availableEquipment}
          onPick={({ id }) => editSlot(swapping.dayId, swapping.slotId, { exerciseId: id })}
          onClose={() => setSwapping(undefined)}
        />
      )}
      {removingDay && (
        <ConfirmSheet
          title="تشيل اليوم ده؟"
          confirmLabel="شيله"
          cancelLabel="سيبه"
          onConfirm={() => editDays((days) => days.filter(({ dayId }) => dayId !== removingDay.dayId))}
          onClose={() => setRemovingDay(undefined)}
        >
          «<bdi dir="rtl">{removingDay.labelAr}</bdi>» وتمارينه هيتشالوا من البرنامج أول ما تحفظ.
        </ConfirmSheet>
      )}
      {leaving && (
        <ConfirmSheet
          title="تخرج من غير ما تحفظ؟"
          confirmLabel="اخرج من غير حفظ"
          cancelLabel="كمّل تعديل"
          onConfirm={() => {
            // Also makes the effect above drop the kept copy.
            setDraft(stored);
            goBack();
          }}
          onClose={() => setLeaving(false)}
        >
          التعديلات اللي عملتها هتضيع.
        </ConfirmSheet>
      )}
      <Toast low notice={notice} onClose={clearProgramNotice} />
    </>
  );
}
