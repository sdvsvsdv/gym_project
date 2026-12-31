import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { systemPath } from '../../../app/navigation.ts';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { POWERLIFTING_SYSTEMS, weeksLabel, type LifterLevel, type PowerliftingSystem } from '../../../engine/powerliftingEngine.ts';
import { daysLabel } from '../../../engine/programEngine.ts';
import { isolateLatin } from '../../../utils/text.ts';
import { useActiveProgram } from '../activeProgram.ts';

export const LEVEL_LABELS: Record<LifterLevel, string> = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' };

const LEVELS: readonly LifterLevel[] = ['beginner', 'intermediate', 'advanced'];
const DAY_FILTERS = [
  { id: 'three', label: '3 أيام', test: (days: number) => days === 3 },
  { id: 'more', label: '4 أيام+', test: (days: number) => days >= 4 },
] as const;

/** Reps, intensity and frequency: the three numbers that tell systems apart. */
export function Signature({ system }: { system: PowerliftingSystem }) {
  return (
    <dl className="space-y-1 text-sm leading-relaxed">
      {(
        [
          ['العدات', system.repsAr],
          ['الشدة', system.intensityAr],
          ['التكرار', system.frequencyAr],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="flex gap-2">
          <dt className="w-14 shrink-0 text-ink-muted">{label}</dt>
          <dd className="min-w-0">{isolateLatin(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SystemsExplorer() {
  const activeSystem = useActiveProgram()?.programSystem;
  const [level, setLevel] = useState<LifterLevel>();
  const [days, setDays] = useState<(typeof DAY_FILTERS)[number]['id']>();
  const dayFilter = DAY_FILTERS.find(({ id }) => id === days);
  const shown = POWERLIFTING_SYSTEMS.filter(
    (system) => (!level || system.level === level) && (!dayFilter || dayFilter.test(system.daysPerWeek)),
  );
  return (
    <div className="space-y-3">
      <p className="leading-relaxed">
        ناس كتير وصلت Deadlift 200 كجم بأنظمة عكس بعض تماماً. اللي بينهم مشترك: حجم وشدة وتكرار مناسبين ليهم، والتزام
        شهور. مفيش جدول سحري، فيه نظام تقدر تكمّل عليه.
      </p>
      <div role="group" aria-label="فلاتر الأنظمة" className="flex flex-wrap gap-2">
        {LEVELS.map((id) => (
          <ChoiceChip key={id} selected={level === id} onClick={() => setLevel(level === id ? undefined : id)} className="rounded-full px-3 text-sm">
            {LEVEL_LABELS[id]}
          </ChoiceChip>
        ))}
        {DAY_FILTERS.map(({ id, label }) => (
          <ChoiceChip key={id} selected={days === id} onClick={() => setDays(days === id ? undefined : id)} className="rounded-full px-3 text-sm">
            {label}
          </ChoiceChip>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-muted">
          مفيش نظام بالاختيارات دي. شيل فلتر منهم.
        </p>
      )}
      <ul className="space-y-2">
        {shown.map((system) => (
          <li key={system.id}>
            <Link
              to={systemPath(system.id)}
              data-system={system.id}
              className="block rounded-2xl border border-line bg-surface p-4 active:bg-surface-raised"
            >
              <span className="flex items-start gap-2">
                <span className="min-w-0 flex-1">
                  <bdi dir="ltr" className="block text-end text-lg leading-snug font-bold wrap-anywhere">
                    {system.titleEn}
                  </bdi>
                  <span className="block text-sm text-ink-muted">{system.titleAr}</span>
                </span>
                {system.id === activeSystem && (
                  <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">شغال</span>
                )}
                <ChevronLeft aria-hidden className="mt-1 size-5 shrink-0 text-ink-muted" />
              </span>
              <span className="my-2 flex flex-wrap gap-1.5 text-xs font-semibold tabular-nums">
                {[LEVEL_LABELS[system.level], daysLabel(system.daysPerWeek), weeksLabel(system.commitmentWeeks.suggested)].map((text) => (
                  <span key={text} className="rounded-full bg-surface-raised px-2.5 py-0.5">
                    {text}
                  </span>
                ))}
              </span>
              <Signature system={system} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
