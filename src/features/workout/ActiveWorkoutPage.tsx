import { Flag, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ConfirmSheet } from '../../components/Sheet.tsx';
import { Toast } from '../../components/Toast.tsx';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { Exercise, LoggedExercise, WorkoutLog } from '../../db/types.ts';
import { condensedSets } from '../../engine/programSchedule.ts';
import { plannedSets, programWeek, slotForWeek, trimSlot } from '../../engine/slotLoads.ts';
import { swapRootId, type SwapRequest } from '../../engine/swapEngine.ts';
import { detectDayFocus, isAlreadyWarm } from '../../engine/warmupEngine.ts';
import { isCompleted } from '../../engine/workoutMath.ts';
import { usePrograms } from '../programs/activeProgram.ts';
import { SessionRoutineSheet } from '../stretches/SessionRoutineSheet.tsx';
import { WarmupStrip } from '../stretches/WarmupStrip.tsx';
import { ExercisePicker } from './components/ExercisePicker.tsx';
import { FinishSheet } from './components/FinishSheet.tsx';
import { SessionExercise, sessionExerciseId } from './components/SessionExercise.tsx';
import { SessionTools } from './components/SessionTools.tsx';
import { SwapSheet } from './components/SwapSheet.tsx';
import { clockText, UNIT_LABELS } from './format.ts';
import { stopRest } from './restTimer.ts';
import { usePainReports } from './usePainReports.ts';
import {
  clearNotice,
  deleteWorkout,
  openWithExercise,
  renameWorkout,
  selectActive,
  setNotice,
  swapExercise,
  useWorkouts,
} from './workoutStore.ts';

function ElapsedClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <bdi dir="ltr" role="timer" aria-label="وقت التمرينة" className="text-xl font-bold tabular-nums">
      {clockText(now - Date.parse(startedAt))}
    </bdi>
  );
}

function TitleField({ log }: { log: WorkoutLog }) {
  /** `undefined` while nothing is being edited. */
  const [draft, setDraft] = useState<string>();
  const save = () => {
    const title = draft?.trim();
    setDraft(undefined);
    if (title && title !== log.titleAr) void renameWorkout(log.id, title);
  };
  return (
    <input
      type="text"
      aria-label="اسم التمرينة"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={40}
      value={draft ?? log.titleAr}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-lg font-bold outline-none focus:border-accent"
    />
  );
}

export function ActiveWorkoutPage() {
  const status = useWorkouts((state) => state.status);
  const active = useWorkouts(selectActive);
  /** The session being saved. It stays on screen for the cool-down offer after it stops being active. */
  const [finishing, setFinishing] = useState<WorkoutLog>();
  const log = finishing ?? active;
  if (status === 'loading') return null;
  if (!log) return <Navigate to="/workout" replace />;
  return <ActiveWorkout key={log.id} log={log} onFinishing={setFinishing} />;
}

/** The warm-up suggestion gives way once this many sets are done. */
const STARTED_SETS = 2;
/** Session whose suggestion was closed or finished. Kept while the user visits other screens. */
let warmupHandledFor: string | undefined;

interface ActiveWorkoutProps {
  log: WorkoutLog;
  onFinishing: (log: WorkoutLog | undefined) => void;
}

function ActiveWorkout({ log, onFinishing }: ActiveWorkoutProps) {
  const navigate = useNavigate();
  const notice = useWorkouts((state) => state.notice);
  const exercises = useExercises((state) => state.exercises);
  const profile = useProfile((state) => state.profile);
  const painReports = usePainReports(log.date);
  const [sheet, setSheet] = useState<'picker' | 'finish' | 'discard' | 'warmup'>();
  const [warmupHandled, setWarmupHandled] = useState(warmupHandledFor === log.id);
  const [swap, setSwap] = useState<SwapRequest & { exerciseId: string }>();
  /** `null` when all are folded. Before any tap, the first exercise with work left is open. */
  const [opened, setOpened] = useState<string | null>();

  const exerciseMap = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const day = useMemo(
    () => detectDayFocus(log.exercises.flatMap(({ exerciseId }) => exerciseMap.get(exerciseId) ?? [])),
    [log.exercises, exerciseMap],
  );
  const program = usePrograms(({ programs }) => programs.find(({ id }) => id === log.programId));
  const slots = program?.days.find(({ dayId }) => dayId === log.programDayId)?.slots;
  /** After a swap for today only, the slot is still about the planned exercise. */
  const targetOf = (logged: LoggedExercise) => {
    const slotOf = (id: string) => slots?.find(({ exerciseId }) => exerciseId === id);
    const stored = slotOf(logged.exerciseId) ?? slotOf(swapRootId(logged));
    if (!program || !stored) return undefined;
    const planned = slotForWeek(stored, programWeek(program, log.date));
    const slot = log.isCondensed ? trimSlot(planned, condensedSets(planned, exerciseMap.get(planned.exerciseId))) : planned;
    return { slot, sets: plannedSets(slot) };
  };
  const doneSets = log.exercises.flatMap(({ sets }) => sets).filter(isCompleted).length;
  const hasSets = log.exercises.some(({ sets }) => sets.some(isCompleted));
  const unfinished = log.exercises.find(({ sets }) => sets.some((set) => !isCompleted(set)));
  const openId = opened === undefined ? (unfinished ?? log.exercises.at(-1))?.exerciseId : opened;

  // Folding the previous card moves everything below it, so the one just opened is brought back up.
  // A new card may render a moment after it was opened, so its arrival counts too.
  const openedIsShown = log.exercises.some(({ exerciseId }) => exerciseId === opened);
  useEffect(() => {
    if (!opened || !openedIsShown) return;
    void document.getElementById(sessionExerciseId(opened))?.scrollIntoView({ block: 'start' });
  }, [opened, openedIsShown]);

  if (!painReports) return null; // A few milliseconds. Sets must not look open under a red flag.

  const add = async (exercise: Exercise) => {
    if (await openWithExercise(exercise, profile?.estimated1RM)) setOpened(exercise.id);
  };
  const finish = () => {
    if (hasSets) setSheet('finish');
    else setNotice({ kind: 'error', text: 'سجّل مجموعة واحدة على الأقل الأول، أو الغي التمرينة من تحت.' });
  };
  const handleWarmup = () => {
    warmupHandledFor = log.id;
    setWarmupHandled(true);
  };
  const hasRedFlag = painReports.some(({ isRedFlag }) => isRedFlag);
  const swapping = swap && log.exercises.find(({ exerciseId }) => exerciseId === swap.exerciseId);
  const swapSource = swap && exerciseMap.get(swap.exerciseId);
  const closeSheet = () => setSheet(undefined);

  return (
    <>
      <div className="space-y-3">
        <div className="space-y-2">
          <TitleField log={log} />
          <div className="flex items-center gap-3 px-1">
            <ElapsedClock startedAt={log.startedAt} />
            <span className="text-sm text-ink-muted">الأوزان بالـ{UNIT_LABELS[profile?.unit ?? 'kg']}</span>
            <button
              type="button"
              onClick={finish}
              className="ms-auto min-h-11 rounded-xl border border-line px-4 font-semibold active:bg-surface-raised"
            >
              إنهاء
            </button>
          </div>
        </div>

        {!warmupHandled && !hasRedFlag && doneSets < STARTED_SETS && (
          <WarmupStrip day={day} onStart={() => setSheet('warmup')} onDismiss={handleWarmup} />
        )}

        <SessionTools>
          {!hasRedFlag && (
            <button
              type="button"
              onClick={() => setSheet('warmup')}
              className="min-h-11 w-full rounded-xl border border-line font-semibold active:bg-surface-raised"
            >
              تسخين ديناميكي
            </button>
          )}
        </SessionTools>

        {log.exercises.map((logged) => (
          <SessionExercise
            key={logged.exerciseId}
            log={log}
            logged={logged}
            target={targetOf(logged)}
            exercise={exerciseMap.get(logged.exerciseId)}
            replaced={exerciseMap.get(logged.replacedFromExerciseId ?? '')}
            profile={profile}
            redFlags={painReports.filter(
              ({ isRedFlag, relatedExerciseId }) => isRedFlag && relatedExerciseId === logged.exerciseId,
            )}
            alreadyWarm={isAlreadyWarm(
              exerciseMap.get(logged.exerciseId),
              log.exercises
                .filter((other) => other !== logged)
                .map(({ exerciseId, sets }) => ({ exercise: exerciseMap.get(exerciseId), sets })),
            )}
            expanded={openId === logged.exerciseId}
            onToggle={() => setOpened(openId === logged.exerciseId ? null : logged.exerciseId)}
            onSwap={(request) => setSwap({ ...request, exerciseId: logged.exerciseId })}
          />
        ))}

        {log.exercises.length === 0 && (
          <p className="rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-muted">
            ابدأ بأول تمرينة، وكل مجموعة تسجلها بتتحفظ على طول حتى لو الموبايل قفل.
          </p>
        )}

        <button
          type="button"
          onClick={() => setSheet('picker')}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-semibold text-on-accent active:opacity-80"
        >
          <Plus aria-hidden className="size-6" />
          ضيف تمرينة
        </button>
        {hasSets && (
          <button
            type="button"
            onClick={finish}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl border border-line px-4 text-lg font-semibold active:bg-surface-raised"
          >
            <Flag aria-hidden className="size-5" />
            إنهاء التمرينة
          </button>
        )}
        <button
          type="button"
          onClick={() => setSheet('discard')}
          className="min-h-11 px-1 text-sm font-medium text-ink-muted underline underline-offset-4"
        >
          الغي التمرينة
        </button>
      </div>

      {sheet === 'picker' && (
        <ExercisePicker
          addedIds={log.exercises.map(({ exerciseId }) => exerciseId)}
          onPick={(exercise) => void add(exercise)}
          onClose={closeSheet}
        />
      )}
      {swap && swapping && swapSource && (
        <SwapSheet
          log={log}
          logged={swapping}
          source={swapSource}
          exerciseMap={exerciseMap}
          availableEquipment={profile?.availableEquipment}
          request={{
            ...swap,
            // Pain already known today still earns a warning, whatever the reason for this swap.
            discomfortArea:
              swap.discomfortArea ?? swapping.discomfortArea ?? painReports.find(({ isRedFlag }) => isRedFlag)?.area,
          }}
          onSwap={(choice) => {
            void swapExercise(log.id, swap.exerciseId, choice, profile?.estimated1RM).then(
              (saved) => saved && setOpened(choice.to.id),
            );
          }}
          onClose={() => setSwap(undefined)}
        />
      )}
      {sheet === 'finish' && (
        <FinishSheet
          log={log}
          exerciseMap={exerciseMap}
          profile={profile}
          painReports={painReports.filter(({ relatedExerciseId }) =>
            log.exercises.some(({ exerciseId }) => exerciseId === relatedExerciseId),
          )}
          onClose={closeSheet}
          onSaving={onFinishing}
          onFinished={() => void navigate('/workout', { replace: true })}
        />
      )}
      {sheet === 'warmup' && (
        <SessionRoutineSheet timing="pre_dynamic" day={day} onFinished={handleWarmup} onClose={closeSheet} />
      )}
      {sheet === 'discard' && (
        <ConfirmSheet
          title="تلغي التمرينة؟"
          confirmLabel="الغيها"
          cancelLabel="كمّل التمرينة"
          onConfirm={() => {
            stopRest();
            void deleteWorkout(log.id);
          }}
          onClose={closeSheet}
        >
          كل المجموعات اللي سجلتها في التمرينة دي هتتمسح، ومش هترجع.
        </ConfirmSheet>
      )}
      <Toast low notice={notice} onClose={clearNotice} />
    </>
  );
}
