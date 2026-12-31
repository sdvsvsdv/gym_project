import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import type { CoachActionChip, Exercise, LoggedExercise, UserProfile } from '../../../db/types.ts';
import { getMidSetCoachReply, type FeelingChip, type MidSetReply } from '../../../engine/coachRules.ts';
import type { SwapRequest } from '../../../engine/swapEngine.ts';
import { isWorkingSet } from '../../../engine/workoutMath.ts';
import type { WeightUnit } from '../../../utils/numbers.ts';
import { CoachActions } from '../../coach/CoachActions.tsx';
import { stopRest } from '../restTimer.ts';
import { adjustNextSet, reportPain, setFeeling, type PainAnswers } from '../workoutStore.ts';
import { PainTriage } from './PainTriage.tsx';

const FEELINGS: Record<FeelingChip, string> = {
  too_heavy: 'تقيلة أوي',
  easy: 'سهلة',
  busy: 'الجهاز زحمة',
  tightness: 'حاسس بشد',
  pain: 'حاسس بوجع',
};
const CHIPS = Object.keys(FEELINGS) as FeelingChip[];

interface FeelingPanelProps {
  logId: string;
  logged: LoggedExercise;
  exercise: Exercise | undefined;
  unit: WeightUnit;
  tone: UserProfile['preferredTone'] | undefined;
  ref1RMKg: number | undefined;
  onSwap: (request: SwapRequest) => void;
}

/** Quick reactions between sets, each with an instant answer from the offline coach. */
export function FeelingPanel({ logId, logged, exercise, unit, tone, ref1RMKg, onSwap }: FeelingPanelProps) {
  const { exerciseId, sets, feelingTag } = logged;
  // Kept as it was given: the next set must not rewrite advice about the last one.
  const [reply, setReply] = useState<MidSetReply>();
  const [open, setOpen] = useState<FeelingChip>();
  const [applied, setApplied] = useState(false);

  const replyTo = (feeling: FeelingChip, answers?: PainAnswers) =>
    getMidSetCoachReply({
      feeling,
      tone,
      unit,
      exerciseId,
      // Advice is about the working weight, so a warm-up never stands in for it.
      lastSet: sets.filter(isWorkingSet).at(-1) ?? sets.find(({ isWarmup }) => !isWarmup) ?? sets[0],
      canSwap: exercise !== undefined,
      ...answers,
    });

  const choose = (feeling: FeelingChip) => {
    setApplied(false);
    if (feeling === 'busy') {
      // A busy machine says nothing about the body, so only a swap leaves a mark on the log.
      setOpen(feeling);
      setReply(replyTo(feeling));
      if (exercise) onSwap({ reason: 'busy' });
      return;
    }
    if (open === feeling) {
      setOpen(undefined);
      setReply(undefined);
      void setFeeling(logId, exerciseId, undefined);
      return;
    }
    setOpen(feeling);
    setReply(feeling === 'pain' ? undefined : replyTo(feeling));
    void setFeeling(logId, exerciseId, feeling);
  };

  const submitPain = async (answers: PainAnswers) => {
    if (!(await reportPain(logId, exerciseId, answers))) return;
    const next = replyTo('pain', answers);
    if (next.kind === 'stop') stopRest(); // The card shows the stop banner from the saved report.
    else setReply(next);
  };

  const adjust = async ({ weightKg, reps }: CoachActionChip['payload']) => {
    const saved = await adjustNextSet(
      logId,
      exerciseId,
      {
        ...(typeof weightKg === 'number' && { weight: weightKg }),
        ...(typeof reps === 'number' && { reps }),
      },
      ref1RMKg,
    );
    if (saved) setApplied(true);
  };

  const showsTriage = open === 'pain' && !reply;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="حاسس بإيه؟" className="flex flex-wrap gap-2">
        {CHIPS.map((feeling) => (
          <ChoiceChip
            key={feeling}
            selected={open ? open === feeling : feelingTag === feeling}
            onClick={() => choose(feeling)}
            className="rounded-full px-3 text-sm"
          >
            {FEELINGS[feeling]}
          </ChoiceChip>
        ))}
      </div>
      {showsTriage && (
        <PainTriage
          stopReply={replyTo('pain', { symptomType: 'sharp_pain', area: 'knee', severity: 5 })}
          onSubmit={(answers) => void submitPain(answers)}
        />
      )}
      {reply && (
        <div role="status" data-coach-reply className="rounded-2xl rounded-ss-md bg-surface-raised p-3">
          <p className="font-semibold">{reply.titleAr}</p>
          {reply.linesAr.map((line) => (
            <p key={line} className="mt-1 leading-relaxed">
              {line}
            </p>
          ))}
          {applied ? (
            <p className="mt-2 font-semibold text-accent">تمام، المجموعة الجاية اتظبطت.</p>
          ) : (
            reply.actions.length > 0 && (
              <div className="mt-3">
                <CoachActions
                  actions={reply.actions}
                  onAdjustLoad={(payload) => void adjust(payload)}
                  onSwap={(payload) => onSwap(payload as unknown as SwapRequest)}
                />
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
