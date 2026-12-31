import { INTAKE_GROUPS, SUMMARY_DAYS, type HiddenIntakeSummary } from '../../engine/nutritionEngine.ts';
import type { ISODate } from '../../db/types.ts';
import { amount, dayLabel, daysLabel, GROUP_LABELS } from './labels.ts';

interface WeekSummaryProps {
  summary: HiddenIntakeSummary;
  /** Caffeine from supplements over the same days. */
  supplementCaffeineMg: number;
  today: ISODate;
}

/** What the small things add up to over 7 days. Information, never blame. */
export function WeekSummary({ summary, supplementCaffeineMg, today }: WeekSummaryProps) {
  const { week, weekByGroup, days, coveredDays, projectedWeeklyKcal } = summary;
  const topDay = Math.max(...days.map(({ totals }) => totals.kcal));
  const groups = INTAKE_GROUPS.filter((group) => Object.values(weekByGroup[group]).some((value) => value > 0)).sort(
    (a, b) => weekByGroup[b].kcal - weekByGroup[a].kcal,
  );
  const topGroup = groups[0] ? weekByGroup[groups[0]].kcal : 0;

  return (
    <section aria-labelledby="week-title" data-week className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="week-title" className="text-lg font-bold">
        التراكمي الأسبوعي
      </h2>
      {coveredDays === 0 ? (
        <p className="mt-1 leading-relaxed text-ink-muted">مفيش حاجة متسجلة في آخر 7 أيام. دوس على أي حاجة فوق وهتتجمع هنا.</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['السعرات المخفية', amount(week.kcal, 'kcal'), 'kcal'],
                ['السكر', amount(week.sugarG, 'g'), 'sugar'],
                ['الكافيين', amount(week.caffeineMg, 'mg'), 'caffeine'],
              ] as const
            ).map(([label, value, name]) => (
              <div key={name} className="flex flex-col-reverse justify-end rounded-xl bg-surface-raised px-1 py-2.5">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd data-week-total={name} className="font-bold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {supplementCaffeineMg > 0 && (
            <p className="mt-2 text-sm text-ink-muted">وفوقهم {amount(supplementCaffeineMg, 'mg')} كافيين من المكملات.</p>
          )}

          <h3 className="mt-4 mb-2 text-sm font-semibold">السعرات كل يوم</h3>
          <ol className="grid grid-cols-7 gap-1.5 text-center">
            {days.map(({ date, totals }) => (
              <li key={date} className="min-w-0">
                <span className="block text-xs text-ink-muted tabular-nums">{Math.round(totals.kcal)}</span>
                <span aria-hidden className="mt-1 flex h-16 items-end rounded-md bg-surface-raised">
                  <span
                    className="w-full rounded-md bg-accent"
                    style={{ height: topDay > 0 ? `${(totals.kcal / topDay) * 100}%` : 0 }}
                  />
                </span>
                <span className="mt-1 block text-[0.6875rem] text-ink-muted">{dayLabel(date, today)}</span>
              </li>
            ))}
          </ol>

          <h3 className="mt-4 mb-2 text-sm font-semibold">جاية منين؟</h3>
          <ul className="space-y-2.5">
            {groups.map((group) => (
              <li key={group} data-group={group} className="text-sm">
                <p className="mb-1 flex justify-between gap-3">
                  <span>{GROUP_LABELS[group]}</span>
                  <span className="font-semibold tabular-nums">{amount(weekByGroup[group].kcal, 'kcal')}</span>
                </p>
                <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-raised">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${topGroup > 0 ? (weekByGroup[group].kcal / topGroup) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          {projectedWeeklyKcal > 0 && (
            <p data-projection={projectedWeeklyKcal} className="mt-4 leading-relaxed">
              {coveredDays < SUMMARY_DAYS && `محسوبة على ${daysLabel(coveredDays)} بس. `}
              بنفس المعدل ده، ده حوالي {amount(projectedWeeklyKcal, 'kcal')} زيادة في الأسبوع. لو عايز تقلل، ابدأ بأكتر حاجة
              بتتكرر.
            </p>
          )}
        </>
      )}
    </section>
  );
}
