import { CircleCheck } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Sheet } from '../../../components/Sheet.tsx';
import type { Exercise, PainReport, UserProfile, WorkoutLog } from '../../../db/types.ts';
import { buildPostWorkoutDebrief, findRecord } from '../../../engine/coachRules.ts';
import { detectDayFocus } from '../../../engine/warmupEngine.ts';
import { changedSetup } from '../../../engine/tweakQueue.ts';
import {
  bestHistoricalE1RM,
  calculateSessionCnsLoad,
  isCompleted,
  lastPerformance,
  sessionEnd,
} from '../../../engine/workoutMath.ts';
import { formatDay } from '../../../utils/dates.ts';
import { useToday } from '../../../utils/useToday.ts';
import { useAttendance } from '../../dashboard/attendanceStore.ts';
import { SessionRoutineSheet } from '../../stretches/SessionRoutineSheet.tsx';
import { useStretches } from '../../stretches/stretchStore.ts';
import { useTweaks } from '../../tweaks/tweakStore.ts';
import { stopRest } from '../restTimer.ts';
import { finishWorkout, useWorkouts } from '../workoutStore.ts';
import { SessionStats } from './SessionStats.tsx';

const DEBRIEF_LIMIT = 500;

interface FinishSheetProps {
  log: WorkoutLog;
  exerciseMap: ReadonlyMap<string, Exercise>;
  profile: UserProfile | undefined;
  painReports: readonly PainReport[];
  onClose: () => void;
  /** Called with the session right before it is saved, and with nothing if that fails. */
  onSaving: (log: WorkoutLog | undefined) => void;
  onFinished: () => void;
}

/** Closing summary: how it went, how hard it felt, and one tap to log the day. Then a cool-down offer. */
export function FinishSheet(props: FinishSheetProps) {
  const { log, exerciseMap, profile, painReports, onClose, onSaving, onFinished } = props;
  const id = useId();
  const today = useToday();
  const logs = useWorkouts((state) => state.logs);
  const experiments = useTweaks((state) => state.experiments);
  const attendance = useAttendance((state) => state.entries.find(({ date }) => date === log.date));
  const unit = profile?.unit ?? 'kg';
  const cnsLoad = useMemo(() => calculateSessionCnsLoad(log.exercises, exerciseMap), [log, exerciseMap]);
  const [endedAt] = useState(() => sessionEnd(log, new Date()));

  const [debrief, setDebrief] = useState(() => {
    // No cheering for a number that came with a red flag.
    const safe = log.exercises.filter(
      ({ exerciseId }) => !painReports.some((report) => report.isRedFlag && report.relatedExerciseId === exerciseId),
    );
    const record = findRecord(safe, (exerciseId) => {
      const exercise = exerciseMap.get(exerciseId);
      const known = [
        bestHistoricalE1RM(logs, exerciseId),
        exercise?.big3Family && !exercise.isVariationOf ? profile?.estimated1RM[exercise.big3Family] : undefined,
      ].filter((max) => max !== undefined);
      return known.length > 0 ? Math.max(...known) : undefined;
    });
    return buildPostWorkoutDebrief(log, {
      tone: profile?.preferredTone,
      unit,
      cnsLoad,
      record: record && {
        nameAr: exerciseMap.get(record.exerciseId)?.nameAr ?? 'التمرينة',
        e1RMKg: record.e1RMKg,
      },
      hadPain: log.exercises.some(
        ({ feelingTag, swapReason }) => feelingTag === 'pain' || feelingTag === 'tightness' || swapReason === 'pain',
      ),
      hadRedFlag: painReports.some(({ isRedFlag }) => isRedFlag),
      // Asks for a comfort rating, so a test logged in this session has already answered it.
      hadTweak: log.exercises.some(
        (logged) =>
          !experiments.some(
            ({ workoutLogId, exerciseId }) => workoutLogId === log.id && exerciseId === logged.exerciseId,
          ) &&
          changedSetup(
            logged,
            lastPerformance(logs, logged.exerciseId)?.log.exercises.find(
              ({ exerciseId }) => exerciseId === logged.exerciseId,
            ),
          ),
      ),
    });
  });
  const [sessionRpe, setSessionRpe] = useState<number>();
  const [markTrained, setMarkTrained] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const hasRoutines = useStretches().routines.length > 0;
  const day = useMemo(
    () =>
      detectDayFocus(
        log.exercises
          .filter(({ sets }) => sets.some(isCompleted))
          .flatMap(({ exerciseId }) => exerciseMap.get(exerciseId) ?? []),
      ),
    [log, exerciseMap],
  );
  const canMark = attendance?.status !== 'trained';

  const save = async () => {
    setBusy(true);
    onSaving(log);
    const ok = await finishWorkout(log.id, {
      sessionRpe,
      cnsLoadScore: cnsLoad,
      debriefAr: debrief.trim(),
      markTrained: canMark && markTrained,
    });
    setBusy(false);
    if (!ok) {
      onSaving(undefined);
      return onClose(); // The page behind shows what went wrong.
    }
    stopRest();
    // Nobody is told to stretch an injury.
    if (hasRoutines && !painReports.some(({ isRedFlag }) => isRedFlag)) setSaved(true);
    else onFinished();
  };

  if (saved) {
    return (
      <SessionRoutineSheet
        timing="post_static"
        day={day}
        header={
          <p role="status" className="flex items-center gap-2 font-semibold text-accent">
            <CircleCheck aria-hidden className="size-6 shrink-0" />
            تمرينتك اتحفظت. نقفلها باستريتش؟
          </p>
        }
        skipLabel="تخطي"
        onClose={onFinished}
      />
    );
  }

  return (
    <Sheet title="إنهاء التمرينة" onClose={onClose}>
      <div className="space-y-4">
        <SessionStats log={{ ...log, endedAt }} cnsLoad={cnsLoad} unit={unit} />

        <div>
          <label htmlFor={id} className="mb-1.5 block font-medium">
            كلمة الكوتش <span className="text-sm font-normal text-ink-muted">(عدّلها براحتك)</span>
          </label>
          <textarea
            id={id}
            rows={5}
            maxLength={DEBRIEF_LIMIT}
            value={debrief}
            onChange={(event) => setDebrief(event.target.value)}
            className="block w-full rounded-xl border border-line bg-canvas px-4 py-3 leading-relaxed outline-none focus:border-accent"
          />
        </div>

        <div role="group" aria-label="صعوبة التمرينة كلها">
          <p className="mb-2 flex justify-between gap-3">
            <span className="font-medium">التمرينة كلها كانت صعبة قد إيه؟</span>
            <span className="shrink-0 text-sm text-ink-muted">اختياري</span>
          </p>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((score) => (
              <ChoiceChip
                key={score}
                selected={sessionRpe === score}
                onClick={() => setSessionRpe(sessionRpe === score ? undefined : score)}
                className="rounded-xl tabular-nums"
              >
                {score}
              </ChoiceChip>
            ))}
          </div>
        </div>

        {canMark ? (
          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3">
            <input
              type="checkbox"
              checked={markTrained}
              onChange={(event) => setMarkTrained(event.target.checked)}
              className="size-6 shrink-0 accent-accent"
            />
            <span className="font-medium">
              {log.date === today ? 'سجّل إني اتمرنت النهارده' : `سجّل إني اتمرنت يوم ${formatDay(log.date)}`}
            </span>
          </label>
        ) : (
          <p className="text-sm text-ink-muted">اليوم متسجل «اتمرنت» خلاص.</p>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="min-h-13 w-full rounded-xl bg-accent px-4 text-lg font-bold text-on-accent active:opacity-80 disabled:opacity-50"
        >
          احفظ التمرينة
        </button>
      </div>
    </Sheet>
  );
}
