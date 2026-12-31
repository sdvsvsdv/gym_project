import { ArrowLeftRight, BookOpen, ChevronDown, Flame, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../../app/navigation.ts';
import { ConfirmSheet } from '../../../components/Sheet.tsx';
import type {
  Exercise,
  LoggedExercise,
  LoggedSet,
  PainReport,
  ProgramExerciseSlot,
  UserProfile,
  WorkoutLog,
} from '../../../db/types.ts';
import { LoadHint } from '../../programs/LoadHint.tsx';
import { SlotTarget } from '../../programs/SlotTarget.tsx';
import { TweakStrip } from '../../tweaks/components/TweakStrip.tsx';
import { getMidSetCoachReply, setsLabel } from '../../../engine/coachRules.ts';
import type { SwapRequest } from '../../../engine/swapEngine.ts';
import { canRamp } from '../../../engine/warmupEngine.ts';
import { isCompleted, lastPerformance, reference1RM, type SetChanges } from '../../../engine/workoutMath.ts';
import { setLabels, setText, workingSetsOf } from '../format.ts';
import { startRest, stopRest } from '../restTimer.ts';
import {
  addSet,
  completeSet,
  removeExercise,
  removeSet,
  savePrefs,
  updateSet,
  useWorkouts,
  withdrawPainReports,
} from '../workoutStore.ts';
import { FeelingPanel } from './FeelingPanel.tsx';
import { SetEditor } from './SetEditor.tsx';
import { SetRow } from './SetRow.tsx';
import { StopBanner } from './StopBanner.tsx';
import { SwapNote } from './SwapNote.tsx';
import { WarmupRampSheet } from './WarmupRampSheet.tsx';

const LAST_SETS_SHOWN = 4;

/** Element id, for scrolling to a card. */
export const sessionExerciseId = (exerciseId: string) => `session-${exerciseId}`;

interface SessionExerciseProps {
  log: WorkoutLog;
  logged: LoggedExercise;
  /** What the program asks for, in a planned session. */
  target?: { slot: ProgramExerciseSlot; sets: number } | undefined;
  /** Missing when a custom exercise was deleted. */
  exercise: Exercise | undefined;
  /** Planned exercise this one stands in for, if it is still in the library. */
  replaced: Exercise | undefined;
  profile: UserProfile | undefined;
  redFlags: readonly PainReport[];
  /** An earlier lift today used the same muscles. */
  alreadyWarm: boolean;
  expanded: boolean;
  onToggle: () => void;
  onSwap: (request: SwapRequest) => void;
}

/** One exercise of the session in progress: its sets, last time's numbers and how it feels. */
export function SessionExercise(props: SessionExerciseProps) {
  const { log, logged, target, exercise, replaced, profile, redFlags, alreadyWarm, expanded, onToggle, onSwap } = props;
  const { logs, prefs } = useWorkouts();
  const [picked, setPicked] = useState<string>();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [ramping, setRamping] = useState(false);
  /** Changes with every completed set, which clears advice about the previous one. */
  const [round, setRound] = useState(0);

  const unit = profile?.unit ?? 'kg';
  const { exerciseId, sets } = logged;
  const nameAr = exercise?.nameAr ?? 'تمرينة ممسوحة';
  const reference = reference1RM(exercise, profile?.estimated1RM, logs);
  const last = lastPerformance(logs, exerciseId);
  const stopped = redFlags.length > 0;
  const labels = setLabels(sets);
  const openSet = stopped ? undefined : (sets.find(({ setId }) => setId === picked) ?? sets.find((set) => !isCompleted(set)));

  const change = (setId: string, edit: (set: LoggedSet) => SetChanges) =>
    void updateSet(log.id, exerciseId, setId, edit, reference?.kg);

  const complete = (set: LoggedSet) => {
    if (set.reps < 1) return setPicked(set.setId);
    setPicked(undefined);
    void completeSet(log.id, exerciseId, set.setId, reference?.kg, { slot: target?.slot, unit });
    setRound((current) => current + 1);
    // Straight from the tap, which is what allows the beep later.
    const restSec = target?.slot.restSec ?? prefs.restSec;
    if (set.isWarmup) stopRest();
    else if (prefs.autoRest && restSec > 0) startRest(restSec, prefs.sound);
  };

  return (
    <section
      aria-label={nameAr}
      id={sessionExerciseId(exerciseId)}
      data-exercise={exerciseId}
      className={`scroll-mt-[calc(var(--header-height)+env(safe-area-inset-top)+0.75rem)] rounded-2xl border bg-surface p-3 ${stopped ? 'border-danger/60' : 'border-line'}`}
    >
      <h3>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="flex min-h-12 w-full items-center gap-3 text-start"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-bold wrap-anywhere">{nameAr}</span>
            {exercise && (
              <bdi dir="ltr" className="block text-end text-sm wrap-anywhere text-ink-muted">
                {exercise.nameEn}
              </bdi>
            )}
          </span>
          <span className="shrink-0 text-sm text-ink-muted tabular-nums">
            {target ? `${workingSetsOf(sets).length} من ${target.sets}` : setsLabel(workingSetsOf(sets).length)}
          </span>
          <ChevronDown aria-hidden className={`size-5 shrink-0 text-ink-muted ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </h3>

      <SwapNote logged={logged} replaced={replaced} />

      {expanded && (
        <div className="mt-2 space-y-3">
          {target && (
            <div data-target className="rounded-xl bg-surface-raised px-3 py-2 text-sm leading-relaxed">
              <p>
                <span className="text-ink-muted">الهدف:</span>{' '}
                <span className="font-semibold">
                  <SlotTarget slot={target.slot} />
                </span>
              </p>
              <LoadHint slot={target.slot} reference={reference} unit={unit} lift={exercise?.big3Family} />
              {target.slot.notesAr && <p className="wrap-anywhere">{target.slot.notesAr}</p>}
            </div>
          )}
          <p className="text-sm leading-relaxed text-ink-muted">
            {last ? (
              <>
                آخر مرة:{' '}
                <bdi dir="ltr" className="font-medium text-ink tabular-nums">
                  {last.sets
                    .slice(0, LAST_SETS_SHOWN)
                    .map((set) => setText(set, unit))
                    .join(' · ')}
                </bdi>
              </>
            ) : (
              'أول مرة تسجلها. ابدأ خفيف.'
            )}
          </p>
          <div className="flex items-center justify-end gap-2">
            {/* A red flag stops the movement. Looking for another lift is not the next step. */}
            {exercise && !stopped && (
              <button
                type="button"
                aria-label={`بدّل ${nameAr}`}
                onClick={() => onSwap({ reason: 'preference' })}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised"
              >
                <ArrowLeftRight aria-hidden className="size-5" />
                بدّل
              </button>
            )}
            {exercise && !stopped && canRamp(exercise) && (
              <button
                type="button"
                aria-label={`تسخين ${nameAr}`}
                onClick={() => setRamping(true)}
                className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 font-semibold ${
                  exercise.isCompound && !sets.some(({ isWarmup }) => isWarmup)
                    ? 'border-accent/60 text-accent active:bg-accent/10'
                    : 'border-line active:bg-surface-raised'
                }`}
              >
                <Flame aria-hidden className="size-5" />
                تسخين
              </button>
            )}
            {exercise && (
              <Link
                to={exercisePath(exerciseId)}
                aria-label={`شرح ${nameAr}`}
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-ink active:bg-surface-raised"
              >
                <BookOpen aria-hidden className="size-5" />
              </Link>
            )}
            <button
              type="button"
              aria-label={`شيل ${nameAr} من التمرينة`}
              onClick={() => setConfirmRemove(true)}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-ink-muted active:bg-surface-raised"
            >
              <Trash2 aria-hidden className="size-5" />
            </button>
          </div>

          {/* No experiments on a lift that a red flag has stopped. */}
          {exercise && !stopped && <TweakStrip logged={logged} exercise={exercise} />}

          {stopped && (
            <div>
              <StopBanner
                reply={getMidSetCoachReply({ feeling: 'pain', unit, exerciseId, canSwap: false, severity: 5 })}
              />
              <button
                type="button"
                onClick={() => void withdrawPainReports(log.id, exerciseId, redFlags.map(({ id }) => id))}
                className="min-h-11 text-sm font-medium text-ink-muted underline underline-offset-4"
              >
                سجّلت الوجع بالغلط
              </button>
            </div>
          )}

          <div className="space-y-2">
            {sets.map((set, i) =>
              set === openSet ? (
                <SetEditor
                  key={set.setId}
                  set={set}
                  title={set.isWarmup ? 'تسخين' : `مجموعة ${labels[i]}`}
                  unit={unit}
                  reference={reference}
                  effortScale={prefs.effortScale}
                  onChange={(edit) => change(set.setId, edit)}
                  onEffortScale={(effortScale) => void savePrefs({ effortScale })}
                  onDone={() => (isCompleted(set) ? setPicked(undefined) : complete(set))}
                  onRemove={() => void removeSet(log.id, exerciseId, set.setId)}
                />
              ) : (
                <SetRow
                  key={set.setId}
                  set={set}
                  label={labels[i]!}
                  unit={unit}
                  locked={stopped}
                  onOpen={() => setPicked(set.setId)}
                  onToggle={() =>
                    isCompleted(set) ? change(set.setId, () => ({ completedAt: undefined })) : complete(set)
                  }
                />
              ),
            )}
          </div>

          {!stopped && (
            <>
              <button
                type="button"
                onClick={() => void addSet(log.id, exerciseId, reference?.kg)}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-accent/60 font-semibold text-accent active:bg-accent/10"
              >
                <Plus aria-hidden className="size-5" />
                مجموعة
              </button>
              <FeelingPanel
                key={round}
                logId={log.id}
                logged={logged}
                exercise={exercise}
                unit={unit}
                tone={profile?.preferredTone}
                ref1RMKg={reference?.kg}
                onSwap={onSwap}
              />
            </>
          )}
        </div>
      )}

      {ramping && exercise && !stopped && (
        <WarmupRampSheet
          logId={log.id}
          logged={logged}
          exercise={exercise}
          unit={unit}
          ref1RMKg={reference?.kg}
          last={last?.sets[0]}
          alreadyWarm={alreadyWarm}
          onClose={() => setRamping(false)}
        />
      )}

      {confirmRemove && (
        <ConfirmSheet
          title="تشيلها من التمرينة؟"
          confirmLabel="شيلها"
          cancelLabel="سيبها"
          onConfirm={() => void removeExercise(log.id, exerciseId)}
          onClose={() => setConfirmRemove(false)}
        >
          «<bdi>{nameAr}</bdi>» ومجموعاتها هيتشالوا من تمرينة النهارده بس. المكتبة وتاريخك زي ما هم.
        </ConfirmSheet>
      )}
    </section>
  );
}
