import { BookOpen, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../../app/navigation.ts';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { Sheet } from '../../../components/Sheet.tsx';
import { BIG3_LABELS, FULL_GYM, WEEKDAYS } from '../../../config/profileOptions.ts';
import { useExercises } from '../../../db/exerciseStore.ts';
import { useProfile } from '../../../db/profileStore.ts';
import type { Big3Family, Exercise, TrainingProgram } from '../../../db/types.ts';
import { exercisesLabel } from '../../../engine/coachRules.ts';
import {
  BIG3,
  getStickingPointRecommendations,
  STICKING_POINTS,
  type SlotDose,
  type StickingPoint,
} from '../../../engine/powerliftingEngine.ts';
import { useActiveProgram } from '../activeProgram.ts';
import { addSlotToDay } from '../programStore.ts';

interface Adding {
  exercise: Exercise;
  dose: SlotDose;
}

function DaySheet({ program, adding, relatedIds, onClose }: {
  program: TrainingProgram;
  adding: Adding;
  relatedIds: readonly string[];
  onClose: () => void;
}) {
  const { exercise, dose } = adding;
  return (
    <Sheet title={`تحط ${exercise.nameAr} في أنهي يوم؟`} onClose={onClose}>
      {(close) => (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-ink-muted">
            هتتضاف بعد الرفعة الأساسية. لو اليوم تقيل أصلاً، شيل مجموعة أو تمرينة مساعدة مكانها.
          </p>
          <ul className="space-y-2">
            {program.days.map((day) => {
              const isIn = day.slots.some(({ exerciseId }) => exerciseId === exercise.id);
              return (
                <li key={day.dayId}>
                  <button
                    type="button"
                    data-add-to-day={day.dayId}
                    disabled={isIn}
                    onClick={() => {
                      void addSlotToDay(program.id, day.dayId, { exerciseId: exercise.id, ...dose }, relatedIds);
                      close();
                    }}
                    className="min-h-14 w-full rounded-xl border border-line px-4 py-2 text-start active:bg-surface-raised disabled:opacity-50"
                  >
                    <span className="block font-semibold wrap-anywhere">
                      <bdi dir="rtl">{day.labelAr}</bdi>
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {isIn
                        ? 'موجودة في اليوم ده'
                        : [day.weekday !== undefined && WEEKDAYS[day.weekday], exercisesLabel(day.slots.length)].filter(Boolean).join(' · ')}
                    </span>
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

/** Where the bar slows down, and the variations that train exactly that place. */
export function StickingPointFinder() {
  const exercises = useExercises((state) => state.exercises);
  const equipment = useProfile((state) => state.profile?.availableEquipment) ?? FULL_GYM;
  const program = useActiveProgram();
  const [lift, setLift] = useState<Big3Family>('squat');
  const [point, setPoint] = useState<StickingPoint>();
  const [adding, setAdding] = useState<Adding>();
  const results = useMemo(
    () => (point ? getStickingPointRecommendations(lift, point, exercises, equipment) : []),
    [lift, point, exercises, equipment],
  );
  const relatedIds = useMemo(() => exercises.filter(({ big3Family }) => big3Family === lift).map(({ id }) => id), [exercises, lift]);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="الرفعة" className="grid grid-cols-3 gap-2">
        {BIG3.map((id) => (
          <ChoiceChip
            key={id}
            selected={lift === id}
            onClick={() => {
              setLift(id);
              setPoint(undefined);
            }}
            className="rounded-xl px-1 text-sm"
          >
            {BIG3_LABELS[id]}
          </ChoiceChip>
        ))}
      </div>
      <div role="group" aria-label="البار بيقف فين" className="space-y-2">
        <p className="font-semibold">البار بيبطّأ أو بيقف فين؟</p>
        {STICKING_POINTS[lift].map(({ id, labelAr, hintAr }) => (
          <ChoiceChip key={id} selected={point === id} onClick={() => setPoint(id)} className="w-full rounded-xl px-4 py-2 text-start">
            <span className="block font-semibold">{labelAr}</span>
            <span className="block text-sm text-ink-muted">{hintAr}</span>
          </ChoiceChip>
        ))}
      </div>

      {results.length > 0 && (
        <p className="text-sm leading-relaxed text-ink-muted">
          اختار واحدة بس، وكمّل عليها 4–6 أسابيع قبل ما تحكم. ولو في وجع مش مجرد ضعف، سيب الوزن واكشف الأول.
        </p>
      )}
      <ul className="space-y-3">
        {results.map(({ exercise, whyAr, cueAr, sets, reps, rpe, gearAr, fits, fallback, dose }) => {
          const usable = fits ? exercise : fallback;
          return (
            <li key={exercise.id} data-variation={exercise.id} className="space-y-2 rounded-2xl border border-line bg-surface p-4">
              <div>
                <h3 className="text-lg leading-snug font-bold wrap-anywhere">{exercise.nameAr}</h3>
                <bdi dir="ltr" className="block text-end text-sm text-ink-muted">
                  {exercise.nameEn}
                </bdi>
              </div>
              <p className="leading-relaxed">
                <span className="font-semibold">ليه دي؟ </span>
                {whyAr}
              </p>
              <p className="text-sm leading-relaxed">
                <bdi dir="ltr" className="font-semibold tabular-nums">
                  {sets}×{reps.replace('-', '–')} • RPE {rpe}
                </bdi>{' '}
                · {cueAr}
              </p>
              {gearAr && <p className="text-sm leading-relaxed text-ink-muted">{gearAr}</p>}
              {!fits && (
                <p data-no-gear className="rounded-xl bg-surface-raised p-3 text-sm leading-relaxed">
                  معداتك مش مغطياها. {fallback ? `أقرب حاجة عندك: ${fallback.nameAr}، بس مش هتضرب نفس النقطة بنفس الدقة.` : 'ومفيش بديل قريب بمعداتك.'}
                </p>
              )}
              <div className="flex gap-2">
                {program && usable && (
                  <button
                    type="button"
                    onClick={() =>
                      setAdding({ exercise: usable, dose: usable === exercise ? dose : { ...dose, notesAr: undefined } })
                    }
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-accent/60 px-3 font-semibold text-accent active:bg-accent/10"
                  >
                    <Plus aria-hidden className="size-5" />
                    حطها في جدولي
                  </button>
                )}
                <Link
                  to={exercisePath(exercise.id)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised"
                >
                  <BookOpen aria-hidden className="size-5" />
                  الشرح والرسم
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {point && !program && (
        <p className="text-sm leading-relaxed text-ink-muted">فعّل برنامج الأول، وهتقدر تحط أي واحدة منهم فيه بضغطة.</p>
      )}
      {adding && program && (
        <DaySheet program={program} adding={adding} relatedIds={relatedIds} onClose={() => setAdding(undefined)} />
      )}
    </div>
  );
}
