import { memo } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../../app/navigation.ts';
import { MUSCLE_LABELS } from '../../../config/exerciseLabels.ts';
import type { Exercise } from '../../../db/types.ts';
import { ExerciseDiagram } from './svgTemplates.tsx';

/** One row of the library: small diagram, both names and the main muscles. */
export const ExerciseCard = memo(function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const direct = exercise.muscleWeights.filter(({ factor }) => factor === 1);

  return (
    <Link
      to={exercisePath(exercise.id)}
      className="flex min-h-24 items-center gap-3 rounded-2xl border border-line bg-surface p-2 pe-4 [contain-intrinsic-size:auto_6rem] [content-visibility:auto] active:bg-surface-raised"
    >
      <ExerciseDiagram exercise={exercise} thumbnail className="h-20 w-22 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold wrap-anywhere">{exercise.nameAr}</span>
        <bdi dir="ltr" className="block text-end text-sm wrap-anywhere text-ink-muted">
          {exercise.nameEn}
        </bdi>
        <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
          {[
            ...(exercise.isCustom ? ['من عندك'] : []),
            ...(exercise.isSupported ? ['مسنودة'] : []),
            ...direct.map(({ muscle }) => MUSCLE_LABELS[muscle]),
          ].join(' · ')}
        </span>
      </span>
    </Link>
  );
});
