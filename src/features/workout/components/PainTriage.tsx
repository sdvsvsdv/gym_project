import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { PAIN_AREA_LABELS } from '../../../config/exerciseLabels.ts';
import type { PainArea, PainReport } from '../../../db/types.ts';
import { isPainRedFlag, type MidSetReply } from '../../../engine/coachRules.ts';
import type { PainAnswers } from '../workoutStore.ts';
import { StopBanner } from './StopBanner.tsx';

const SYMPTOMS: readonly { type: PainReport['symptomType']; label: string }[] = [
  { type: 'sharp_pain', label: 'حاد أو بيضرب' },
  { type: 'numbness', label: 'تنميل أو كهربا' },
  { type: 'instability', label: 'المفصل بيخون' },
  { type: 'pop_swelling', label: 'طقّة أو ورم' },
  { type: 'soreness', label: 'وجع عضلة' },
  { type: 'tightness', label: 'شد' },
];
const AREAS = Object.entries(PAIN_AREA_LABELS) as [PainArea, string][];
const SEVERITIES = [1, 2, 3, 4, 5] as const;

interface PainTriageProps {
  /** Wording for the red flag, shown as soon as an answer raises it. */
  stopReply: MidSetReply;
  onSubmit: (answers: PainAnswers) => void;
}

/** Three quick questions that separate a red flag from ordinary soreness. */
export function PainTriage({ stopReply, onSubmit }: PainTriageProps) {
  const [symptomType, setSymptom] = useState<PainReport['symptomType']>();
  const [area, setArea] = useState<PainArea>();
  const [severity, setSeverity] = useState<PainReport['severity']>();
  const isRedFlag = isPainRedFlag(symptomType, severity);

  return (
    <div role="group" aria-label="أسئلة الوجع" className="space-y-4 rounded-2xl bg-surface-raised p-3">
      {isRedFlag && <StopBanner reply={stopReply} />}
      <div role="group" aria-label="نوع الوجع">
        <p className="mb-2 font-medium">الوجع عامل إزاي؟</p>
        <div className="grid grid-cols-2 gap-2">
          {SYMPTOMS.map(({ type, label }) => (
            <ChoiceChip
              key={type}
              selected={symptomType === type}
              onClick={() => setSymptom(type)}
              className="rounded-xl px-2 text-sm"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
      </div>
      <div role="group" aria-label="مكان الوجع">
        <p className="mb-2 font-medium">فين؟</p>
        <div className="grid grid-cols-4 gap-2">
          {AREAS.map(([option, label]) => (
            <ChoiceChip
              key={option}
              selected={area === option}
              onClick={() => setArea(option)}
              className="rounded-xl px-1 text-sm"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
      </div>
      <div role="group" aria-label="شدة الوجع">
        <p className="mb-2 flex justify-between gap-3">
          <span className="font-medium">قد إيه؟</span>
          <span className="text-sm text-ink-muted">1 خفيف · 5 شديد</span>
        </p>
        <div className="grid grid-cols-5 gap-2">
          {SEVERITIES.map((option) => (
            <ChoiceChip
              key={option}
              selected={severity === option}
              onClick={() => setSeverity(option)}
              className="rounded-xl tabular-nums"
            >
              {option}
            </ChoiceChip>
          ))}
        </div>
      </div>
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
