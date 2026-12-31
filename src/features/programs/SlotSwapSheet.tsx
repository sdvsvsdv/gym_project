import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { FULL_GYM } from '../../config/profileOptions.ts';
import type { EquipmentTag, Exercise } from '../../db/types.ts';
import { filterExercises } from '../../engine/exerciseSearch.ts';
import { rankSwapCandidates } from '../../engine/swapEngine.ts';

const SHOWN = 20;

interface SlotSwapSheetProps {
  source: Exercise;
  exercises: readonly Exercise[];
  /** Already in the day. */
  dayIds: readonly string[];
  availableEquipment: readonly EquipmentTag[] | undefined;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

/** Ranked replacements for a planned exercise. The sets and reps of the slot stay as they are. */
export function SlotSwapSheet(props: SlotSwapSheetProps) {
  const { source, exercises, dayIds, availableEquipment = FULL_GYM, onPick, onClose } = props;
  const [supportedOnly, setSupportedOnly] = useState(false);
  const [respectEquipment, setRespectEquipment] = useState(true);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const ranked = rankSwapCandidates({
      sourceExercise: source,
      allExercises: exercises,
      availableEquipment,
      options: { reason: 'preference', supportedOnly, respectEquipment, alreadyInSessionIds: dayIds },
    }).filter(({ isInSession }) => !isInSession);
    if (query.trim() === '') return ranked.filter(({ isRelevant }) => isRelevant);
    const found = new Set(filterExercises(exercises, { query, group: 'all' }).map(({ id }) => id));
    return ranked.filter(({ exercise }) => found.has(exercise.id));
  }, [source, exercises, dayIds, availableEquipment, supportedOnly, respectEquipment, query]);

  return (
    <Sheet title={`بديل لـ ${source.nameAr}`} onClose={onClose}>
      {(close) => (
        <div className="min-h-[60dvh] space-y-3">
          <div role="group" aria-label="فلاتر" className="flex flex-wrap gap-2">
            <ChoiceChip
              selected={supportedOnly}
              onClick={() => setSupportedOnly(!supportedOnly)}
              className="rounded-full px-3 text-sm"
            >
              مدعوم / ضهرك مسنود
            </ChoiceChip>
            <ChoiceChip
              selected={respectEquipment}
              onClick={() => setRespectEquipment(!respectEquipment)}
              className="rounded-full px-3 text-sm"
            >
              معدات جيمي فقط
            </ChoiceChip>
          </div>
          <div className="flex min-h-12 items-center rounded-xl border border-line bg-canvas ps-4 focus-within:border-accent">
            <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
            <input
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="دوّر على بديل"
              placeholder="دوّر بالاسم…"
              value={query}
              maxLength={60}
              onChange={(event) => setQuery(event.target.value)}
              className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-ink-muted"
            />
          </div>
          {results.length === 0 && (
            <p className="leading-relaxed text-ink-muted">مفيش بديل بالاختيارات دي. شيل فلتر أو غيّر البحث.</p>
          )}
          <ul className="divide-y divide-line">
            {results.slice(0, SHOWN).map(({ exercise, matchPercent, reasonsAr }) => (
              <li key={exercise.id}>
                <button
                  type="button"
                  data-swap-to={exercise.id}
                  onClick={() => {
                    onPick(exercise);
                    close();
                  }}
                  className="flex min-h-14 w-full items-start gap-3 py-2.5 text-start active:bg-surface-raised"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-semibold wrap-anywhere">{exercise.nameAr}</span>
                    <bdi dir="ltr" className="block text-end text-sm wrap-anywhere text-ink-muted">
                      {exercise.nameEn}
                    </bdi>
                    <span className="block text-sm leading-relaxed">{reasonsAr.join(' · ')}</span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-sm text-ink-muted tabular-nums">تطابق {matchPercent}%</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
