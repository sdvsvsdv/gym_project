import { ChevronLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { muscleExercisesPath, VOLUME_PATH } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { PageIntro } from '../../components/PageIntro.tsx';
import { MUSCLE_LABELS } from '../../config/exerciseLabels.ts';
import { DISCIPLINE_LABELS } from '../../config/profileOptions.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { Discipline, MuscleGroup } from '../../db/types.ts';
import { DISCIPLINES, mainDiscipline } from '../../engine/goalMix.ts';
import { buildVolumeReport } from '../../engine/volumeEngine.ts';
import { isolateLatin } from '../../utils/text.ts';
import { useToday } from '../../utils/useToday.ts';
import { formatSets } from '../volume/labels.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { LinkChips } from './components.tsx';
import { AREAS_BY_DISCIPLINE, MINOR_AREAS } from './minorMuscles.ts';

/** Effective sets of the last seven days. `undefined` until both the log and the library are read. */
function useWeekSets(): ReadonlyMap<MuscleGroup, number> | undefined {
  const todayDate = useToday();
  const { status, logs } = useWorkouts();
  const { status: exerciseStatus, exercises } = useExercises();
  return useMemo(() => {
    if (status !== 'ready' || exerciseStatus === 'loading') return undefined;
    const { muscles } = buildVolumeReport({
      todayDate,
      now: Date.now(),
      window: 'last7',
      logs,
      exerciseMap: new Map(exercises.map((exercise) => [exercise.id, exercise])),
      attendance: [],
      painReports: [],
    });
    return new Map(muscles.map(({ muscle, totalEffectiveSets }) => [muscle, totalEffectiveSets]));
  }, [status, exerciseStatus, todayDate, logs, exercises]);
}

function MuscleRow({ muscle, sets }: { muscle: MuscleGroup; sets: number | undefined }) {
  return (
    <li className="flex items-center gap-2 rounded-xl bg-surface-raised py-1 ps-3 pe-1">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{isolateLatin(MUSCLE_LABELS[muscle])}</span>
        {sets !== undefined && (
          <span
            data-week-sets={muscle}
            className={`block text-sm tabular-nums ${sets > 0 ? 'text-accent' : 'text-ink-muted'}`}
          >
            {sets > 0 ? `${formatSets(sets)} مجموعة الأسبوع ده` : '0 الأسبوع ده'}
          </span>
        )}
      </span>
      <Link
        to={muscleExercisesPath(muscle)}
        aria-label={`شوف التمارين: ${MUSCLE_LABELS[muscle]}`}
        className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-accent active:bg-accent/10"
      >
        شوف التمارين
        <ChevronLeft aria-hidden className="size-4" />
      </Link>
    </li>
  );
}

/** Small muscles people skip, ordered by what the chosen discipline asks of them. */
export function MinorMusclesPage() {
  const { status, profile } = useProfile();
  const [picked, setPicked] = useState<Discipline>();
  const weekSets = useWeekSets();

  if (status === 'loading') return null; // A few milliseconds. The wrong filter would flash.
  const discipline = picked ?? (profile ? mainDiscipline(profile.goalMix) : 'hybrid');

  return (
    <>
      <PageIntro>عضلات صغيرة بتفرق في أرقامك وراحتك، مترتبة بالأهم لنوع تمرينك.</PageIntro>
      <div role="group" aria-label="نوع التمرين" className="mb-4 grid grid-cols-2 gap-2">
        {DISCIPLINES.map((option) => (
          <ChoiceChip
            key={option}
            selected={discipline === option}
            onClick={() => setPicked(option)}
            className="rounded-xl px-2"
          >
            {DISCIPLINE_LABELS[option].name}
          </ChoiceChip>
        ))}
      </div>
      <ul className="space-y-3">
        {AREAS_BY_DISCIPLINE[discipline].map(({ area, whyAr, doseAr }) => {
          const { titleAr, muscles, links } = MINOR_AREAS[area];
          return (
            <li key={area} data-area={area} className="space-y-3 rounded-2xl border border-line bg-surface p-4">
              <div>
                <h2 className="text-lg leading-snug font-bold">{isolateLatin(titleAr)}</h2>
                <p className="mt-1 leading-relaxed">{isolateLatin(whyAr)}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">في الأسبوع: {isolateLatin(doseAr)}</p>
              </div>
              {muscles.length > 0 && (
                <ul className="space-y-2">
                  {muscles.map((muscle) => (
                    <MuscleRow key={muscle} muscle={muscle} sets={weekSets?.get(muscle)} />
                  ))}
                </ul>
              )}
              {links && <LinkChips links={links} />}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 px-2 text-sm leading-relaxed text-ink-muted">
        العدّاد لآخر 7 أيام، والمجموعة اللي العضلة بتساعد فيها بتتحسب بجزء منها. الأرقام بداية للاسترشاد، مش قواعد.
      </p>
      <Link to={VOLUME_PATH} className="mt-1 flex min-h-11 items-center px-2 text-sm font-medium text-accent">
        شوف حمل الأسبوع كله
      </Link>
    </>
  );
}
