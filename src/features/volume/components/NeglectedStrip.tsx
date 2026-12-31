import { useState } from 'react';
import { Link } from 'react-router-dom';
import { muscleExercisesPath } from '../../../app/navigation.ts';
import { MUSCLE_LABELS } from '../../../config/exerciseLabels.ts';
import type { MuscleVolume } from '../../../engine/volumeEngine.ts';
import { formatSets } from '../labels.ts';

const SHOWN = 6;

/** Muscles that got next to nothing. Each chip opens exercises for it. */
export function NeglectedStrip({ muscles }: { muscles: readonly MuscleVolume[] }) {
  const [showAll, setShowAll] = useState(false);
  if (muscles.length === 0) return null;
  return (
    <section aria-labelledby="neglected-title" className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="neglected-title" className="text-lg font-semibold">
        عضلات منسية
      </h2>
      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">
        مجموعتين تلاتة في الأسبوع بداية حلوة. دوس على عضلة تشوف تمارينها.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {muscles.slice(0, showAll ? undefined : SHOWN).map(({ muscle, totalEffectiveSets }) => (
          <Link
            key={muscle}
            to={muscleExercisesPath(muscle)}
            data-neglected={muscle}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium active:bg-surface-raised"
          >
            {MUSCLE_LABELS[muscle]}
            <span className="text-ink-muted tabular-nums">{formatSets(totalEffectiveSets)} مجموعة</span>
          </Link>
        ))}
        {muscles.length > SHOWN && !showAll && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="min-h-11 rounded-full px-4 text-sm font-semibold text-accent active:bg-surface-raised"
          >
            و{muscles.length - SHOWN} كمان
          </button>
        )}
      </div>
    </section>
  );
}
