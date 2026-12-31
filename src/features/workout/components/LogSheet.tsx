import { useState } from 'react';
import { ConfirmSheet, Sheet } from '../../../components/Sheet.tsx';
import type { Exercise, WorkoutLog } from '../../../db/types.ts';
import { formatDateTime } from '../../../utils/dates.ts';
import type { WeightUnit } from '../../../utils/numbers.ts';
import { e1RMText, effortText, setLabels, setText } from '../format.ts';
import { SweetSpotNote } from '../../tweaks/components/SweetSpotNote.tsx';
import { deleteWorkout } from '../workoutStore.ts';
import { SessionStats } from './SessionStats.tsx';
import { SwapNote } from './SwapNote.tsx';

interface LogSheetProps {
  log: WorkoutLog;
  exerciseMap: ReadonlyMap<string, Exercise>;
  unit: WeightUnit;
  onClose: () => void;
}

/** A past session in full. */
export function LogSheet({ log, exerciseMap, unit, onClose }: LogSheetProps) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <ConfirmSheet
        title="تمسح التمرينة دي؟"
        confirmLabel="امسحها"
        cancelLabel="سيبها"
        onConfirm={() => void deleteWorkout(log.id)}
        onClose={onClose}
      >
        كل مجموعاتها وأرقامها هتتمسح، ومش هترجع غير من نسخة احتياطية.
      </ConfirmSheet>
    );
  }

  return (
    <Sheet title={log.titleAr} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-muted">{formatDateTime(log.startedAt)}</p>
      <SessionStats log={log} cnsLoad={log.cnsLoadScore} unit={unit} />
      {log.sessionRpe !== undefined && (
        <p className="mt-3">
          صعوبة التمرينة: <span className="font-semibold tabular-nums">{log.sessionRpe} من 10</span>
        </p>
      )}
      {log.debriefAr && (
        <p className="mt-3 rounded-2xl rounded-ss-md bg-surface-raised p-3 leading-relaxed wrap-anywhere whitespace-pre-line">
          {log.debriefAr}
        </p>
      )}
      <ul className="mt-4 space-y-4">
        {log.exercises.map((logged) => {
          const { exerciseId, sets, replacedFromExerciseId } = logged;
          const labels = setLabels(sets);
          return (
            <li key={exerciseId}>
              <h3 className="font-semibold wrap-anywhere">
                {exerciseMap.get(exerciseId)?.nameAr ?? 'تمرينة ممسوحة'}
              </h3>
              <SwapNote logged={logged} replaced={exerciseMap.get(replacedFromExerciseId ?? '')} />
              <SweetSpotNote exercise={exerciseMap.get(exerciseId)} snapshot={logged.activeTweaksSnapshot} />
              <ol className="mt-1 divide-y divide-line">
                {sets.map((set, i) => {
                  const e1RM = e1RMText(set, unit);
                  return (
                    <li key={set.setId} className="flex items-center gap-3 py-1.5 tabular-nums">
                      <span className="w-5 text-center text-sm text-ink-muted">{labels[i]}</span>
                      <bdi dir="ltr" className="font-medium">
                        {setText(set, unit)}
                      </bdi>
                      <bdi dir="ltr" className="ms-auto text-sm text-ink-muted">
                        {[effortText(set), e1RM && `e1RM ${e1RM}`].filter(Boolean).join(' · ')}
                      </bdi>
                    </li>
                  );
                })}
              </ol>
              {sets.length === 0 && <p className="text-sm text-ink-muted">مفيش مجموعات متسجلة.</p>}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-3 min-h-11 text-sm font-medium text-ink-muted underline underline-offset-4"
      >
        امسح التمرينة دي
      </button>
    </Sheet>
  );
}
