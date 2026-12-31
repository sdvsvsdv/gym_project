import { Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { NEW_EXERCISE_PATH } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { MUSCLE_LABELS, PATTERN_LABELS, PATTERNS } from '../../config/exerciseLabels.ts';
import { EQUIPMENT_LABELS, FULL_GYM } from '../../config/profileOptions.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import type { MuscleGroup } from '../../db/types.ts';
import { filterExercises, LIBRARY_GROUPS, type LibraryGroup } from '../../engine/exerciseSearch.ts';
import { ExerciseCard } from './components/ExerciseCard.tsx';
import { exerciseCountLabel } from './countLabel.ts';

const GROUP_LABELS: Record<LibraryGroup, string> = {
  all: 'الكل',
  big3: 'Big 3',
  core: 'Core',
  supported: 'مسنودة',
  minor: 'عضلات منسية',
  custom: 'من عندي',
};

const MUSCLES = Object.keys(MUSCLE_LABELS) as MuscleGroup[];

const member = <T extends string>(options: readonly T[], value: string | null) =>
  options.find((option) => option === value);

interface FilterSelectProps<T extends string> {
  label: string;
  allLabel: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T | undefined;
  onChange: (value: string) => void;
}

function FilterSelect<T extends string>({ label, allLabel, options, labels, value, onChange }: FilterSelectProps<T>) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      className={`min-h-11 w-full min-w-0 rounded-xl border bg-surface px-3 text-sm font-medium ${
        value ? 'border-accent text-accent' : 'border-line'
      }`}
    >
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {labels[option]}
        </option>
      ))}
    </select>
  );
}

/** Search and filters live in the URL, so going back from an exercise finds them as they were. */
export function ExerciseLibraryPage() {
  const { status, exercises } = useExercises();
  const [params, setParams] = useSearchParams();

  // Typed text is kept here as well: the router updates late, and a field that lags drops letters.
  const [query, setQuery] = useState(params.get('q') ?? '');
  const group = member(LIBRARY_GROUPS, params.get('group')) ?? 'all';
  const pattern = member(PATTERNS, params.get('pattern'));
  const equipment = member(FULL_GYM, params.get('gear'));
  const muscle = member(MUSCLES, params.get('muscle')); // Set by links from the weekly volume screen.

  const results = useMemo(
    () => filterExercises(exercises, { query, group, pattern, equipment, muscle }),
    [exercises, query, group, pattern, equipment, muscle],
  );

  const setFilter = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  const search = (text: string) => {
    setQuery(text);
    setFilter('q', text);
  };

  const filtered =
    query !== '' || group !== 'all' || pattern !== undefined || equipment !== undefined || muscle !== undefined;

  return (
    <>
      <div className="flex min-h-12 items-center rounded-xl border border-line bg-surface ps-4 focus-within:border-accent">
        <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <input
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="دوّر على تمرينة"
          placeholder="سكوات، bench، sa7b…"
          value={query}
          maxLength={60}
          onChange={(event) => search(event.target.value)}
          className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-ink-muted"
        />
        {query && (
          <button
            type="button"
            aria-label="امسح البحث"
            onClick={() => search('')}
            className="grid size-12 shrink-0 place-items-center text-ink-muted"
          >
            <X aria-hidden className="size-5" />
          </button>
        )}
      </div>

      <div role="group" aria-label="نوع التمارين" className="mt-3 flex flex-wrap gap-2">
        {LIBRARY_GROUPS.map((option) => (
          <ChoiceChip
            key={option}
            selected={group === option}
            onClick={() => setFilter('group', option === 'all' ? '' : option)}
            className="rounded-full px-4 text-sm"
          >
            {GROUP_LABELS[option]}
          </ChoiceChip>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <FilterSelect
          label="نوع الحركة"
          allLabel="كل الحركات"
          options={PATTERNS}
          labels={PATTERN_LABELS}
          value={pattern}
          onChange={(value) => setFilter('pattern', value)}
        />
        <FilterSelect
          label="المعدات"
          allLabel="كل المعدات"
          options={FULL_GYM}
          labels={EQUIPMENT_LABELS}
          value={equipment}
          onChange={(value) => setFilter('gear', value)}
        />
      </div>

      {muscle && (
        <button
          type="button"
          aria-label={`شيل فلتر العضلة: ${MUSCLE_LABELS[muscle]}`}
          onClick={() => setFilter('muscle', '')}
          className="mt-3 flex min-h-11 items-center gap-2 rounded-full border border-accent bg-accent/15 px-4 text-sm font-medium text-accent"
        >
          العضلة: {MUSCLE_LABELS[muscle]}
          <X aria-hidden className="size-4" />
        </button>
      )}

      {status === 'ready' && (
        <Link
          to={NEW_EXERCISE_PATH}
          className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-accent/60 px-4 font-semibold text-accent active:bg-accent/10"
        >
          <Plus aria-hidden className="size-5" />
          تمرينة جديدة
        </Link>
      )}
      {status === 'unavailable' && (
        <p className="mt-3 rounded-xl bg-surface-raised p-3 text-sm leading-relaxed">
          المتصفح مانع حفظ البيانات، فالمكتبة للقراية بس ومش هينفع تضيف تمارينك.
        </p>
      )}

      {status !== 'loading' && (
        <>
          <div className="mt-2 flex min-h-11 items-center justify-between text-sm text-ink-muted">
            <p role="status" className="tabular-nums">
              {exerciseCountLabel(results.length)}
            </p>
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setParams({}, { replace: true });
                }}
                className="min-h-11 px-2 font-medium text-ink"
              >
                شيل الفلاتر
              </button>
            )}
          </div>

          {results.length > 0 ? (
            <ul className="space-y-2">
              {results.map((exercise) => (
                <li key={exercise.id}>
                  <ExerciseCard exercise={exercise} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-muted">
              {group === 'custom' && !query && !pattern && !equipment && !muscle
                ? 'لسه ماضفتش تمارين من عندك. شوفت تمرينة في فيديو؟ الصق اللينك والكابشن وهنجهزهالك.'
                : 'مالقيناش حاجة بالمواصفات دي. جرّب اسم تاني، أو شيل فلتر، أو ضيفها من عندك.'}
            </p>
          )}
        </>
      )}
    </>
  );
}
