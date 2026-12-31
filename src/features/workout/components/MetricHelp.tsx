import { CircleQuestionMark } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Sheet } from '../../../components/Sheet.tsx';
import type { WeightUnit } from '../../../utils/numbers.ts';
import { UNIT_LABELS } from '../format.ts';

export type Metric = 'rpe' | 'rir' | 'e1rm' | 'percent';

const NAMES: Record<Metric, string> = { rpe: 'RPE', rir: 'RIR', e1rm: 'e1RM', percent: '%1RM' };

interface Help {
  titleAr: string;
  meaning: ReactNode;
  example: ReactNode;
  showScale?: boolean;
}

/** Keeps a Latin term or a formula in one piece inside Arabic text. */
const En = ({ children }: { children: ReactNode }) => (
  <bdi dir="ltr" className="font-semibold whitespace-nowrap">
    {children}
  </bdi>
);

function helpFor(metric: Metric, unit: string): Help {
  switch (metric) {
    case 'rpe':
      return {
        titleAr: 'المجموعة كانت صعبة قد إيه؟',
        meaning: (
          <>
            رقم لحد 10 بتقول بيه المجموعة تعبتك قد إيه. <En>RPE 10</En> يعني جبت آخرك ومفيش ولا عدة كمان.
          </>
        ),
        example: (
          <>
            لعبت 8 عدات سكوات وحاسس تقدر تجيب عدتين كمان لو اضطريت؟ دي <En>RPE 8</En>، وهي نفسها <En>RIR 2</En>.
          </>
        ),
        showScale: true,
      };
    case 'rir':
      return {
        titleAr: 'فاضلك كام عدة في الخزنة؟',
        meaning: (
          <>
            عدد العدات اللي كنت تقدر تكملها قبل ما تفشل. هي نفس فكرة الـ&nbsp;RPE بس بالعكس: <En>RIR = 10 − RPE</En>.
          </>
        ),
        example: (
          <>
            وقفت عند 10 عدات بنش وكنت تقدر تجيب واحدة كمان بس؟ دي <En>RIR 1</En>، يعني <En>RPE 9</En>.
          </>
        ),
        showScale: true,
      };
    case 'e1rm':
      return {
        titleAr: 'أقصى وزن متوقع لعدة واحدة',
        meaning: 'بنحسبه من وزنك وعداتك من غير ما تجرّب أقصى رفعة فعلاً. دقيق من 1 لـ 10 عدات، وفوق كده بنخبّيه عشان بيبالغ.',
        example: (
          <>
            لعبت 80 {unit} في 8 عدات: <En>80 × (1 + 8 ÷ 30) ≈ 101.3</En> {unit}. لو الرقم ده بيزيد مع الأسابيع، فانت
            بتقوى.
          </>
        ),
      };
    case 'percent':
      return {
        titleAr: 'وزنك كنسبة من أقصى رفعة ليك',
        meaning: 'بيقولك وزن المجموعة قريب قد إيه من أقصاك. بناخد أقصاك من ملفك للـ Big 3، أو من أحسن e1RM في تمريناتك اللي فاتت.',
        example: (
          <>
            أقصى سكوات ليك 140 {unit} وبتلعب بـ 105؟ يبقى انت على <En>75%</En>، وده وزن مناسب لشغل الحجم والتكنيك.
          </>
        ),
      };
  }
}

const SCALE = [
  { rpe: 10, rir: 0, feelAr: 'آخرك، مفيش ولا عدة' },
  { rpe: 9, rir: 1, feelAr: 'فاضل عدة واحدة' },
  { rpe: 8, rir: 2, feelAr: 'فاضل عدتين' },
  { rpe: 7, rir: 3, feelAr: 'فاضل 3، والبار سريع' },
  { rpe: 6, rir: 4, feelAr: 'سهلة، زي تسخين تقيل' },
];

function EffortTable() {
  return (
    <table className="mt-4 w-full text-sm tabular-nums">
      <thead className="text-ink-muted">
        <tr className="border-b border-line">
          <th scope="col" className="w-16 py-2 text-start font-medium">
            RPE
          </th>
          <th scope="col" className="w-16 py-2 text-start font-medium">
            RIR
          </th>
          <th scope="col" className="py-2 text-start font-medium">
            إحساسك
          </th>
        </tr>
      </thead>
      <tbody>
        {SCALE.map(({ rpe, rir, feelAr }) => (
          <tr key={rpe} className="border-b border-line last:border-0">
            <td className="py-2 font-semibold">{rpe}</td>
            <td className="py-2 font-semibold">{rir}</td>
            <td className="py-2">{feelAr}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface MetricHelpProps {
  metric: Metric;
  /** Current value, or `undefined` when there is none yet. */
  value: string | undefined;
  unit: WeightUnit;
}

/** A metric with its live value and a `?`. The whole tile is the tap target. */
export function MetricHelp({ metric, value, unit }: MetricHelpProps) {
  const [open, setOpen] = useState(false);
  const name = NAMES[metric];
  const help = open ? helpFor(metric, UNIT_LABELS[unit]) : undefined;

  return (
    <>
      <button
        type="button"
        aria-label={`${name}: ${value ?? 'لسه مفيش'}. يعني إيه؟`}
        aria-haspopup="dialog"
        data-metric={metric}
        onClick={() => setOpen(true)}
        className="min-h-13 min-w-0 rounded-xl bg-surface-raised px-1 py-1.5 text-center active:bg-line"
      >
        <span dir="ltr" className="flex items-center justify-center gap-1 text-xs text-ink-muted">
          {name}
          <CircleQuestionMark aria-hidden className="size-4 text-accent" />
        </span>
        <span dir="ltr" className={`block font-semibold tabular-nums ${value === undefined ? 'text-ink-muted' : ''}`}>
          {value ?? '—'}
        </span>
      </button>
      {help && (
        <Sheet title={`${name} يعني إيه؟`} onClose={() => setOpen(false)}>
          <p className="font-semibold">{help.titleAr}</p>
          <p className="mt-1 leading-relaxed">{help.meaning}</p>
          <p className="mt-3 rounded-xl bg-surface-raised p-3 leading-relaxed">
            <span className="font-semibold text-accent">مثال: </span>
            {help.example}
          </p>
          {help.showScale && <EffortTable />}
        </Sheet>
      )}
    </>
  );
}
