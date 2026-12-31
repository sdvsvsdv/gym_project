import { ChevronLeft } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../app/navigation.ts';
import { PageIntro } from '../../components/PageIntro.tsx';
import { BIG3_LABELS } from '../../config/profileOptions.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import type { Big3Family, Exercise } from '../../db/types.ts';
import { buildSweetSpotSnapshot, buildTweakQueue, newestFirst } from '../../engine/tweakQueue.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { SweetSpotNote } from './components/SweetSpotNote.tsx';
import { OPEN_LAB } from './components/TweaksLabSection.tsx';
import { useTweaks } from './tweakStore.ts';

const BIG3_LIFTS: [Big3Family, string][] = [
  ['squat', 'barbell_back_squat'],
  ['bench', 'bench_press'],
  ['deadlift', 'conventional_deadlift'],
];

function LabLink({ exercise, children }: { exercise: Exercise; children: ReactNode }) {
  return (
    <Link
      to={exercisePath(exercise.id)}
      state={OPEN_LAB}
      data-lab={exercise.id}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 active:bg-surface-raised"
    >
      <div className="min-w-0 flex-1">
        <p className="leading-snug font-semibold wrap-anywhere">{exercise.nameAr}</p>
        {children}
      </div>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}

/** Every exercise with a test queue under way or a setup already chosen. */
export function TweaksPage() {
  const { status, experiments } = useTweaks();
  const skipped = useWorkouts((state) => state.prefs.skippedTweakKnobs);
  const { status: libraryStatus, exercises } = useExercises();

  const labs = useMemo(() => {
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    // Most recently tested first. Tests of a deleted custom exercise have nowhere to lead.
    const ids = new Set([...experiments].sort(newestFirst).map(({ exerciseId }) => exerciseId));
    return [...ids].flatMap((id) => {
      const exercise = byId.get(id);
      if (!exercise) return [];
      return [
        {
          exercise,
          active: buildTweakQueue(exercise, experiments, skipped?.[id]).active,
          sweetSpots: buildSweetSpotSnapshot(experiments, id),
        },
      ];
    });
  }, [exercises, experiments, skipped]);

  if (status === 'loading' || libraryStatus === 'loading') return null;
  const inProgress = labs.filter(({ active }) => active !== undefined);
  const locked = labs.filter(({ sweetSpots }) => Object.keys(sweetSpots).length > 0);

  return (
    <>
      <PageIntro>غيّر حاجة واحدة كل مرة، وقارن، وثبّت الوضع اللي يريّحك.</PageIntro>
      <div className="space-y-6">
        {status === 'unavailable' && (
          <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
            المتصفح مانع حفظ البيانات، فمش هينفع تسجل تجارب.
          </p>
        )}
        <section aria-labelledby="big3-title">
          <h2 id="big3-title" className="mb-2 text-lg font-bold">
            ابدأ بالـ&nbsp;Big&nbsp;3
          </h2>
          <ul className="grid grid-cols-3 gap-2">
            {BIG3_LIFTS.map(([family, id]) => (
              <li key={id}>
                <Link
                  to={exercisePath(id)}
                  state={OPEN_LAB}
                  className="grid min-h-14 place-items-center rounded-2xl border border-accent/40 bg-accent/10 px-1 text-center text-sm font-semibold active:bg-accent/20"
                >
                  {BIG3_LABELS[family]}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="progress-title" data-section="progress">
          <h2 id="progress-title" className="mb-2 text-lg font-bold">
            تجارب شغالة
          </h2>
          {inProgress.length === 0 ? (
            <p className="leading-relaxed text-ink-muted">مفيش تجارب شغالة. افتح أي تمرينة وابدأ من معملها.</p>
          ) : (
            <ul className="space-y-2">
              {inProgress.map(({ exercise, active }) => (
                <li key={exercise.id}>
                  <LabLink exercise={exercise}>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      الدور على: {active?.knob.labelAr} • {active?.remainingSummary}
                    </p>
                  </LabLink>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="locked-title" data-section="locked">
          <h2 id="locked-title" className="mb-2 text-lg font-bold">
            إعداداتك المثبّتة
          </h2>
          {locked.length === 0 ? (
            <p className="leading-relaxed text-ink-muted">لما تثبّت Sweet Spot هتلاقيه هنا، وهيفكّرك بيه وانت بتلعب.</p>
          ) : (
            <ul className="space-y-2">
              {locked.map(({ exercise, sweetSpots }) => (
                <li key={exercise.id}>
                  <LabLink exercise={exercise}>
                    <SweetSpotNote exercise={exercise} snapshot={sweetSpots} />
                  </LabLink>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
