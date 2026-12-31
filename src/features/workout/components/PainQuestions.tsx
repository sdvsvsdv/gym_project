import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { PAIN_AREA_LABELS } from '../../../config/exerciseLabels.ts';
import type { PainArea, PainReport } from '../../../db/types.ts';
import type { PainAnswers } from '../workoutStore.ts';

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

interface PainQuestionsProps {
  answers: Partial<PainAnswers>;
  onChange: (answers: Partial<PainAnswers>) => void;
}

/** The three triage questions, shared by the workout and the pain guide so both always ask the same. */
export function PainQuestions({ answers, onChange }: PainQuestionsProps) {
  const { symptomType, area, severity } = answers;
  return (
    <>
      <div role="group" aria-label="نوع الوجع">
        <p className="mb-2 font-medium">الوجع عامل إزاي؟</p>
        <div className="grid grid-cols-2 gap-2">
          {SYMPTOMS.map(({ type, label }) => (
            <ChoiceChip
              key={type}
              selected={symptomType === type}
              onClick={() => onChange({ ...answers, symptomType: type })}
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
              onClick={() => onChange({ ...answers, area: option })}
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
              onClick={() => onChange({ ...answers, severity: option })}
              className="rounded-xl tabular-nums"
            >
              {option}
            </ChoiceChip>
          ))}
        </div>
      </div>
    </>
  );
}
