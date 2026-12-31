import { CalendarClock } from 'lucide-react';
import type { ReactNode } from 'react';
import { WEEKDAYS } from '../../config/profileOptions.ts';
import { CNS_TIER_LABELS, setsLabel, WEEKLY_CNS_LABELS } from '../../engine/coachRules.ts';
import { neglectedNames, type ProgramAudit } from '../../engine/programEngine.ts';
import type { WeeklyCnsTier } from '../../engine/workoutMath.ts';
import { MuscleBreakdown } from '../volume/components/MuscleBreakdown.tsx';

export function PlanBadge({ caution = false, children }: { caution?: boolean; children: ReactNode }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
        caution ? 'bg-caution/15 text-caution' : 'bg-surface-raised'
      }`}
    >
      {children}
    </span>
  );
}

const isHigh = (tier: WeeklyCnsTier) => tier === 'high' || tier === 'deload';

/** The two headline numbers of a planned week. */
export function PlanSummary({ audit }: { audit: ProgramAudit }) {
  return (
    <span data-plan-summary className="flex flex-wrap gap-1.5">
      <PlanBadge>{setsLabel(audit.weeklySets)} في الأسبوع</PlanBadge>
      <PlanBadge caution={isHigh(audit.weeklyTier)}>CNS {WEEKLY_CNS_LABELS[audit.weeklyTier]}</PlanBadge>
    </span>
  );
}

const SHOWN_NEGLECTED = 6;

/** What a week of the plan adds up to: load per day, clashes and sets per muscle. */
export function PlanAudit({ audit }: { audit: ProgramAudit }) {
  const { days, overlaps, neglected, unknownSlots, assumesWeekdays } = audit;
  if (audit.weeklySets === 0) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-muted">
        ضيف تمارين الأول، وهتشوف هنا حجم كل عضلة وحمل كل يوم.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <section aria-labelledby="plan-week-title" className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="plan-week-title" className="text-lg font-semibold">
            حمل الأسبوع
          </h2>
          <PlanSummary audit={audit} />
        </div>
        <ul className="mt-2 divide-y divide-line">
          {days.map(({ dayId, labelAr, weekday, sets, minutes, tier }) => (
            <li key={dayId} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium wrap-anywhere">
                  <bdi dir="rtl">{labelAr}</bdi>
                </span>
                <span className="block text-sm text-ink-muted tabular-nums">
                  {sets === 0
                    ? 'من غير تمارين'
                    : [
                        weekday !== undefined && !assumesWeekdays && WEEKDAYS[weekday],
                        setsLabel(sets),
                        `حوالي ${minutes} دقيقة`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
              </span>
              {sets > 0 && <PlanBadge caution={tier === 'heavy'}>CNS {CNS_TIER_LABELS[tier]}</PlanBadge>}
            </li>
          ))}
        </ul>
      </section>

      {overlaps.map(({ from, to, textAr, fixAr }) => (
        <div
          key={`${from.dayId} ${to.dayId}`}
          data-plan-overlap
          className="flex gap-2.5 rounded-2xl border border-caution/40 bg-caution/10 p-3"
        >
          <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
          <div className="min-w-0 leading-relaxed">
            <h3 className="font-semibold wrap-anywhere">
              ورا بعض: <bdi dir="rtl">{from.labelAr}</bdi> وبعده <bdi dir="rtl">{to.labelAr}</bdi>
            </h3>
            <p>{textAr}</p>
            <p className="mt-1 text-ink-muted">{fixAr}</p>
          </div>
        </div>
      ))}

      <MuscleBreakdown isPlan muscles={audit.muscles} days={7} />

      {neglected.length > 0 && (
        <p data-plan-neglected className="rounded-2xl border border-line bg-surface p-4 leading-relaxed">
          <span className="font-semibold">عضلات البرنامج ناسيها: </span>
          {neglectedNames(audit, SHOWN_NEGLECTED)}
          {neglected.length > SHOWN_NEGLECTED && ` و${neglected.length - SHOWN_NEGLECTED} كمان`}.
        </p>
      )}
      <p className="px-2 text-sm leading-relaxed text-ink-muted">
        {unknownSlots > 0 && 'فيه تمارين اتمسحت من المكتبة، فمش محسوبة على العضلات. '}
        {assumesWeekdays && 'الأيام مش مربوطة بأيام الأسبوع، فحسبناها متوزعة بالتساوي. '}
        الأرقام للاسترشاد ومبنية على خليط أهدافك، مش قواعد.
      </p>
    </div>
  );
}
