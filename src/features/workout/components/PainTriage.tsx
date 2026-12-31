import { useState } from 'react';
import { isPainRedFlag, type MidSetReply } from '../../../engine/coachRules.ts';
import type { PainAnswers } from '../workoutStore.ts';
import { PainQuestions } from './PainQuestions.tsx';
import { StopBanner } from './StopBanner.tsx';

interface PainTriageProps {
  /** Wording for the red flag, shown as soon as an answer raises it. */
  stopReply: MidSetReply;
  onSubmit: (answers: PainAnswers) => void;
}

/** Three quick questions that separate a red flag from ordinary soreness. */
export function PainTriage({ stopReply, onSubmit }: PainTriageProps) {
  const [answers, setAnswers] = useState<Partial<PainAnswers>>({});
  const { symptomType, area, severity } = answers;
  const isRedFlag = isPainRedFlag(symptomType, severity);

  return (
    <div role="group" aria-label="أسئلة الوجع" className="space-y-4 rounded-2xl bg-surface-raised p-3">
      {isRedFlag && <StopBanner reply={stopReply} />}
      <PainQuestions answers={answers} onChange={setAnswers} />
      <button
        type="button"
        disabled={!symptomType || !area || !severity}
        onClick={() => symptomType && area && severity && onSubmit({ symptomType, area, severity })}
        className="min-h-12 w-full rounded-xl bg-ink px-4 font-semibold text-canvas active:opacity-80 disabled:opacity-40"
      >
        {isRedFlag ? 'سجّل ووقّف التمرينة دي' : 'سجّل'}
      </button>
    </div>
  );
}
