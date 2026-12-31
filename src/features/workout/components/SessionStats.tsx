import type { WorkoutLog } from '../../../db/types.ts';
import { CNS_TIER_LABELS } from '../../../engine/coachRules.ts';
import { cnsTier, sessionTotals } from '../../../engine/workoutMath.ts';
import { fromKg, type WeightUnit } from '../../../utils/numbers.ts';
import { durationText, UNIT_LABELS } from '../format.ts';

const TIER_COLORS = { light: 'text-ink', moderate: 'text-ink', heavy: 'text-caution' };

/** Short label for the load on the nervous system. Amber means fatigue. */
export function CnsBadge({ score }: { score: number }) {
  const tier = cnsTier(score);
  return (
    <span className={`rounded-full bg-surface-raised px-2.5 py-0.5 text-xs font-medium ${TIER_COLORS[tier]}`}>
      CNS {CNS_TIER_LABELS[tier]}
    </span>
  );
}

interface SessionStatsProps {
  log: WorkoutLog;
  cnsLoad: number | undefined;
  unit: WeightUnit;
}

export function SessionStats({ log, cnsLoad, unit }: SessionStatsProps) {
  const { workingSets, volumeKg } = sessionTotals(log.exercises);
  const stats = [
    { label: 'المدة', value: durationText(log) ?? '—' },
    { label: 'مجموعات الشغل', value: String(workingSets) },
    { label: `الحجم (${UNIT_LABELS[unit]})`, value: Math.round(fromKg(volumeKg, unit)).toLocaleString('en-US') },
    {
      label: 'الحمل العصبي',
      value: cnsLoad === undefined ? '—' : `${CNS_TIER_LABELS[cnsTier(cnsLoad)]} (${cnsLoad})`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {stats.map(({ label, value }) => (
        <div key={label} className="rounded-xl bg-surface-raised px-3 py-2">
          <dt className="text-sm text-ink-muted">{label}</dt>
          <dd className="text-lg font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
