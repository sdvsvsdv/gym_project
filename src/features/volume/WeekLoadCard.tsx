import { ChartNoAxesColumn, ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VOLUME_PATH } from '../../app/navigation.ts';
import { setsLabel, WEEKLY_CNS_LABELS } from '../../engine/coachRules.ts';
import { useWeekLoad } from './useWeekLoad.ts';

/** Slim way into the weekly load screen, with its two headline numbers. */
export function WeekLoadCard() {
  const load = useWeekLoad();
  const isHigh = load?.tier === 'high' || load?.tier === 'deload';
  return (
    <Link
      to={VOLUME_PATH}
      data-week-load
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 active:bg-surface-raised"
    >
      <ChartNoAxesColumn aria-hidden className="size-6 shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">حمل الأسبوع والـ&nbsp;CNS</span>
        {load ? (
          <span className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold tabular-nums">
            <span
              className={`rounded-full px-2.5 py-0.5 ${isHigh ? 'bg-caution/15 text-caution' : 'bg-surface-raised'}`}
            >
              CNS {WEEKLY_CNS_LABELS[load.tier]}
            </span>
            <span className="rounded-full bg-surface-raised px-2.5 py-0.5">{setsLabel(load.workingSets)}</span>
          </span>
        ) : (
          <span className="block text-sm text-ink-muted">هيظهر بعد أول تمرينة تخلصها.</span>
        )}
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}
