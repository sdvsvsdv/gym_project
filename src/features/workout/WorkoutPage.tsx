import { ChevronLeft, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ACTIVE_WORKOUT_PATH, PROGRAMS_PATH } from '../../app/navigation.ts';
import { Toast } from '../../components/Toast.tsx';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { WorkoutLog } from '../../db/types.ts';
import { setsLabel } from '../../engine/coachRules.ts';
import { sessionTotals } from '../../engine/workoutMath.ts';
import { formatDateTime, formatDay } from '../../utils/dates.ts';
import { LibraryLinkCard } from '../exercises/components/LibraryLinkCard.tsx';
import { useActiveProgram, usePrograms, useTodaySchedule } from '../programs/activeProgram.ts';
import { TodayPlanCard } from '../programs/TodayPlanCard.tsx';
import { useStartPlanned } from '../programs/useStartPlanned.ts';
import { StretchesLinkCard } from '../stretches/StretchesLinkCard.tsx';
import { TweaksLinkCard } from '../tweaks/components/TweaksLinkCard.tsx';
import { WeekLoadCard } from '../volume/WeekLoadCard.tsx';
import { LogSheet } from './components/LogSheet.tsx';
import { CnsBadge } from './components/SessionStats.tsx';
import { durationText } from './format.ts';
import { clearNotice, selectActive, startWorkout, useWorkouts } from './workoutStore.ts';

const PAGE_SIZE = 10;

function ResumeCard({ log }: { log: WorkoutLog }) {
  const { workingSets } = sessionTotals(log.exercises);
  return (
    <Link
      to={ACTIVE_WORKOUT_PATH}
      className="flex items-center gap-3 rounded-2xl bg-accent p-4 text-on-accent active:opacity-80"
    >
      <Play aria-hidden className="size-7 shrink-0 -scale-x-100" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">كمّل تمرينتك</span>
        <span className="block leading-relaxed wrap-anywhere">
          {log.titleAr} · {setsLabel(workingSets)} · بدأت {formatDateTime(log.startedAt)}
        </span>
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}

function HistoryRow({ log, onOpen }: { log: WorkoutLog; onOpen: () => void }) {
  const { workingSets } = sessionTotals(log.exercises);
  return (
    <button
      type="button"
      data-log={log.id}
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start active:bg-surface-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold wrap-anywhere">{log.titleAr}</span>
        <span className="block text-sm text-ink-muted tabular-nums">
          {[formatDay(log.date), durationText(log) ?? 'ماخلصتش', setsLabel(workingSets)].join(' · ')}
        </span>
      </span>
      {log.cnsLoadScore !== undefined && <CnsBadge score={log.cnsLoadScore} />}
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </button>
  );
}

/** Workout tab: start or resume a session, and look back at earlier ones. */
export function WorkoutPage() {
  const navigate = useNavigate();
  const startPlanned = useStartPlanned();
  const { status, logs, notice } = useWorkouts();
  const active = useWorkouts(selectActive);
  const unit = useProfile((state) => state.profile?.unit ?? 'kg');
  const { status: libraryStatus, exercises } = useExercises();
  const programStatus = usePrograms((state) => state.status);
  const program = useActiveProgram();
  const schedule = useTodaySchedule();
  const exerciseMap = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const [openId, setOpenId] = useState<string>();
  const [shown, setShown] = useState(PAGE_SIZE);

  // A few milliseconds; an empty history or a free session would flash.
  if (status === 'loading' || programStatus === 'loading' || (program && libraryStatus === 'loading')) return null;

  // A restored backup may hold a second unfinished session. It is listed here, so it can be deleted.
  const history = logs.filter((log) => log !== active);
  const opened = history.find(({ id }) => id === openId);

  const start = async () => {
    if (await startWorkout()) void navigate(ACTIVE_WORKOUT_PATH);
  };

  return (
    <>
      <div className="space-y-3">
        {status === 'unavailable' ? (
          <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
            المتصفح مانع حفظ البيانات، فمش هينفع تسجل تمرينة. لو فاتح تصفح خفي، افتح التطبيق من نافذة عادية.
          </p>
        ) : active ? (
          <ResumeCard log={active} />
        ) : (
          <>
            {program && schedule && (
              <TodayPlanCard
                program={program}
                schedule={schedule}
                exerciseMap={exerciseMap}
                onStart={(day, isCondensed) => void startPlanned(program, day, isCondensed)}
              />
            )}
            <div>
              <button
                type="button"
                onClick={() => void start()}
                className={`flex w-full items-center justify-center gap-3 rounded-2xl px-4 font-bold ${
                  schedule?.day
                    ? 'min-h-12 border border-line active:bg-surface-raised'
                    : 'min-h-16 bg-accent text-xl text-on-accent active:opacity-80'
                }`}
              >
                <Play aria-hidden className={`-scale-x-100 ${schedule?.day ? 'size-5' : 'size-6'}`} />
                ابدأ تمرينة حرة
              </button>
              {!program && (
                <p className="mt-2 px-1 text-sm leading-relaxed text-ink-muted">
                  اختار تمارينك وانت بتلعب، أو{' '}
                  <Link
                    to={PROGRAMS_PATH}
                    className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
                  >
                    فعّل برنامج
                  </Link>{' '}
                  وتمرينة كل يوم هتستناك هنا.
                </p>
              )}
            </div>
          </>
        )}

        <WeekLoadCard />
        <LibraryLinkCard>تكنيك وزوايا وبدايل لكل تمرينة، وضيف تمارينك من أي فيديو عجبك.</LibraryLinkCard>
        <TweaksLinkCard />
        <StretchesLinkCard />

        {status === 'ready' && (
          <section aria-labelledby="history-title">
            <h2 id="history-title" className="mt-5 mb-2 text-lg font-bold">
              تمريناتك اللي فاتت
            </h2>
            {history.length === 0 ? (
              <p className="leading-relaxed text-ink-muted">أول تمرينة تخلصها هتلاقيها هنا بكل أرقامها.</p>
            ) : (
              <ul className="space-y-2">
                {history.slice(0, shown).map((log) => (
                  <li key={log.id}>
                    <HistoryRow log={log} onOpen={() => setOpenId(log.id)} />
                  </li>
                ))}
              </ul>
            )}
            {history.length > shown && (
              <button
                type="button"
                onClick={() => setShown(shown + PAGE_SIZE)}
                className="mt-2 min-h-11 w-full rounded-xl border border-line font-semibold active:bg-surface-raised"
              >
                الأقدم
              </button>
            )}
          </section>
        )}
      </div>
      {opened && (
        <LogSheet
          key={opened.id}
          log={opened}
          exerciseMap={exerciseMap}
          unit={unit}
          onClose={() => setOpenId(undefined)}
        />
      )}
      <Toast notice={notice} onClose={clearNotice} />
    </>
  );
}
