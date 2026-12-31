import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sheet } from '../../../components/Sheet.tsx';
import { MUSCLE_LABELS } from '../../../config/exerciseLabels.ts';
import { useExercises } from '../../../db/exerciseStore.ts';
import type { Exercise } from '../../../db/types.ts';
import { filterExercises } from '../../../engine/exerciseSearch.ts';

interface ExercisePickerProps {
  /** Already in the session. */
  addedIds: readonly string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

export function ExercisePicker({ addedIds, onPick, onClose }: ExercisePickerProps) {
  const exercises = useExercises((state) => state.exercises);
  const [query, setQuery] = useState('');
  const results = useMemo(() => filterExercises(exercises, { query, group: 'all' }), [exercises, query]);

  return (
    <Sheet title="ضيف تمرينة" onClose={onClose}>
      {(close) => (
        // Fixed height, so the sheet does not jump while typing.
        <div className="h-[75dvh]">
          <div className="sticky top-15 z-10 bg-surface pb-3">
            <div className="flex min-h-12 items-center rounded-xl border border-line bg-canvas ps-4 focus-within:border-accent">
              <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
              <input
                type="text"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="دوّر على تمرينة"
                placeholder="سكوات، bench، sa7b…"
                value={query}
                maxLength={60}
                onChange={(event) => setQuery(event.target.value)}
                className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-ink-muted"
              />
            </div>
          </div>
          {results.length === 0 && (
            <p className="py-4 leading-relaxed text-ink-muted">
              مالقيناش تمرينة بالاسم ده. جرّب اسم تاني، أو ضيفها من مكتبة التمارين.
            </p>
          )}
          <ul className="divide-y divide-line">
            {results.map((exercise) => {
              const added = addedIds.includes(exercise.id);
              const main = exercise.muscleWeights.find(({ factor }) => factor === 1);
              return (
                <li key={exercise.id}>
                  <button
                    type="button"
                    disabled={added}
                    data-pick={exercise.id}
                    onClick={() => {
                      onPick(exercise);
                      close();
                    }}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-start active:bg-surface-raised disabled:opacity-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug font-semibold wrap-anywhere">{exercise.nameAr}</span>
                      <bdi dir="ltr" className="block text-end text-sm wrap-anywhere text-ink-muted">
                        {exercise.nameEn}
                      </bdi>
                    </span>
                    {added ? (
                      <Check aria-label="مضافة" className="size-5 shrink-0 text-accent" />
                    ) : (
                      main && (
                        <span className="max-w-24 shrink-0 text-end text-xs text-ink-muted">
                          {MUSCLE_LABELS[main.muscle]}
                        </span>
                      )
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
