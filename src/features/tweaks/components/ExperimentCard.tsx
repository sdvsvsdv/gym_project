import { Pencil, Star, Trash2 } from 'lucide-react';
import { PERF_TAG_LABELS } from '../../../config/exerciseLabels.ts';
import type { Exercise, TweakExperiment } from '../../../db/types.ts';
import { describeSetting } from '../../../engine/tweakCatalog.ts';
import { testedValue } from '../../../engine/tweakQueue.ts';
import { formatDay } from '../../../utils/dates.ts';
import type { WeightUnit } from '../../../utils/numbers.ts';
import { UNIT_LABELS, weightText } from '../../workout/format.ts';

interface ExperimentCardProps {
  exercise: Exercise;
  experiment: TweakExperiment;
  unit: WeightUnit;
  isBest: boolean;
  onLock: (isSweetSpot: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One saved test, laid out the same way every time so a column of them compares at a glance. */
export function ExperimentCard(props: ExperimentCardProps) {
  const { exercise, experiment, unit, isBest, onLock, onEdit, onDelete } = props;
  const { changedVariable, date, comfortScore, perfTags, barFeelNotesAr, photoNote, isSweetSpot, bestE1RM, avgRpe } =
    experiment;
  const { valueAr } = describeSetting(exercise, changedVariable, testedValue(experiment));
  const numbers = [
    bestE1RM !== undefined && `e1RM ${weightText(bestE1RM, unit)} ${UNIT_LABELS[unit]}`,
    avgRpe !== undefined && `RPE ${avgRpe}`,
  ].filter((part) => part !== false);

  return (
    <li
      data-experiment={testedValue(experiment)}
      className={`rounded-2xl border bg-canvas p-3 ${isSweetSpot ? 'border-accent/60' : 'border-line'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="leading-snug font-semibold wrap-anywhere">
            <bdi>{valueAr}</bdi>
          </p>
          <p className="text-sm text-ink-muted">{formatDay(date)}</p>
        </div>
        <p className="shrink-0 text-sm text-ink-muted">
          الراحة <span className="text-lg font-bold text-ink tabular-nums">{comfortScore}</span> من 5
        </p>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-medium empty:hidden">
        {isSweetSpot && (
          <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-on-accent">
            <Star aria-hidden className="size-3 fill-current" />
            Sweet Spot
          </span>
        )}
        {isBest && (
          <span className="rounded-full border border-accent/50 bg-accent/10 px-2 py-0.5 text-accent">أفضل تجربة</span>
        )}
        {perfTags?.map((tag) => (
          <span key={tag} className="rounded-full border border-line px-2 py-0.5 text-ink-muted">
            {PERF_TAG_LABELS[tag]}
          </span>
        ))}
      </div>
      {numbers.length > 0 && <p className="mt-1.5 text-sm tabular-nums">{numbers.join(' · ')}</p>}
      {[barFeelNotesAr, photoNote].filter(Boolean).map((note) => (
        <p key={note} className="mt-1.5 text-sm leading-relaxed wrap-anywhere text-ink-muted">
          {note}
        </p>
      ))}
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => onLock(!isSweetSpot)}
          className="min-h-11 flex-1 rounded-xl border border-line px-2 text-sm font-semibold active:bg-surface-raised"
        >
          {isSweetSpot ? 'فك التثبيت' : 'ثبّت دي Sweet Spot'}
        </button>
        <button
          type="button"
          aria-label={`عدّل تجربة ${valueAr}`}
          onClick={onEdit}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-line active:bg-surface-raised"
        >
          <Pencil aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          aria-label={`امسح تجربة ${valueAr}`}
          onClick={onDelete}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-ink-muted active:bg-surface-raised"
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>
    </li>
  );
}
