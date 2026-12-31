import { Dumbbell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ACTIVE_WORKOUT_PATH } from '../../../app/navigation.ts';
import { useProfile } from '../../../db/profileStore.ts';
import type { Exercise } from '../../../db/types.ts';
import { openWithExercise, selectActive, useWorkouts } from '../workoutStore.ts';

/** From an exercise page straight into the session, starting one when needed. */
export function TrainThisButton({ exercise }: { exercise: Exercise }) {
  const navigate = useNavigate();
  const ready = useWorkouts((state) => state.status === 'ready');
  const active = useWorkouts(selectActive);
  const estimated1RM = useProfile((state) => state.profile?.estimated1RM);
  if (!ready) return null;
  const added = active?.exercises.some(({ exerciseId }) => exerciseId === exercise.id);

  return (
    <button
      type="button"
      onClick={() =>
        void openWithExercise(exercise, estimated1RM).then((opened) => {
          if (opened) void navigate(ACTIVE_WORKOUT_PATH);
        })
      }
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-accent/50 bg-accent/10 px-4 font-semibold text-accent active:bg-accent/25"
    >
      <Dumbbell aria-hidden className="size-5" />
      {added ? 'ارجع لتمرينتك' : active ? 'ضيفها لتمرينتك دلوقتي' : 'تمرّن التمرينة دي'}
    </button>
  );
}
