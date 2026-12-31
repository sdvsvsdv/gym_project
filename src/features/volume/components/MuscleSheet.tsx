import { Link } from 'react-router-dom';
import { muscleExercisesPath } from '../../../app/navigation.ts';
import { Sheet } from '../../../components/Sheet.tsx';
import { MUSCLE_LABELS } from '../../../config/exerciseLabels.ts';
import { setsLabel } from '../../../engine/coachRules.ts';
import type { MuscleVolume } from '../../../engine/volumeEngine.ts';
import { formatDay } from '../../../utils/dates.ts';
import { daysAgoLabel, formatSets, READINESS_LABELS, STATUS_COLORS, STATUS_LABELS } from '../labels.ts';

interface MuscleSheetProps {
  volume: MuscleVolume;
  /** The sets are planned, so there is no last time and no recovery to show. */
  isPlan?: boolean;
  onClose: () => void;
}

/** Where the sets of one muscle came from, and how it is now. */
export function MuscleSheet({ volume, isPlan = false, onClose }: MuscleSheetProps) {
  const { muscle, directSets, synergistSets, stabilizerSets, target, status, contributingExercises } = volume;
  const parts = [
    directSets > 0 && `${formatSets(directSets)} مباشر`,
    synergistSets > 0 && `${formatSets(synergistSets)} مساعد`,
    stabilizerSets > 0 && `${formatSets(stabilizerSets)} مثبّت`,
  ].filter((part) => typeof part === 'string');
  const range = { label: 'المدى الإرشادي', value: `من ${target.min} لـ ${target.max}` };
  const facts = isPlan ? [range] : [
    {
      label: 'آخر مرة',
      value:
        volume.lastTrainedDate && volume.daysSinceLastHit !== undefined
          ? `${formatDay(volume.lastTrainedDate)} (${daysAgoLabel(volume.daysSinceLastHit)})`
          : 'لسه ماتلعبتش',
    },
    { label: 'حالتها دلوقتي', value: READINESS_LABELS[volume.readiness] },
    range,
    { label: 'الفترة اللي قبلها', value: `${formatSets(volume.previousEffectiveSets)} مجموعة` },
  ];

  return (
    <Sheet title={MUSCLE_LABELS[muscle]} onClose={onClose}>
      <p className="text-lg font-semibold tabular-nums">
        {formatSets(volume.totalEffectiveSets)} مجموعة{' '}
        <span className={`text-sm font-medium ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>
      </p>
      {parts.length > 0 && (
        <p data-breakdown className="text-ink-muted tabular-nums">
          {parts.join(' + ')}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {facts.map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-surface-raised px-3 py-2">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 font-semibold">جت منين؟</h3>
      {contributingExercises.length === 0 ? (
        <p className="mt-1 leading-relaxed text-ink-muted">{isPlan ? 'مفيش تمرينة في البرنامج بتشغّلها.' : 'مفيش تمرينة شغّلتها في الفترة دي.'}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {contributingExercises.map(({ exerciseId, nameAr, factor, sets, effectiveSets }) => (
            <li key={exerciseId} data-contributor={exerciseId} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block wrap-anywhere">{nameAr}</span>
                <span className="block text-sm text-ink-muted tabular-nums">
                  {setsLabel(sets)} × {factor}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatSets(effectiveSets)}</span>
            </li>
          ))}
        </ul>
      )}
      {!isPlan && (
        <Link
          to={muscleExercisesPath(muscle)}
          className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 font-bold text-on-accent active:opacity-80"
        >
          شوف تمارينها
        </Link>
      )}
    </Sheet>
  );
}
