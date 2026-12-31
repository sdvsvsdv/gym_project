import { Check, ChevronLeft, Copy, Dumbbell, Play, Trash2, WandSparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ACTIVE_WORKOUT_PATH, NEW_PROGRAM_PATH, POWERLIFTING_PATH, programPath } from '../../app/navigation.ts';
import { PageIntro } from '../../components/PageIntro.tsx';
import { ConfirmSheet } from '../../components/Sheet.tsx';
import { Toast } from '../../components/Toast.tsx';
import { describeMix, WEEKDAYS } from '../../config/profileOptions.ts';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import type { TrainingProgram } from '../../db/types.ts';
import { nextDayLine } from '../../engine/coachRules.ts';
import { analyzePlannedProgram, daysLabel, STARTER_TEMPLATES } from '../../engine/programEngine.ts';
import { scheduledWeekdays } from '../../engine/programSchedule.ts';
import { programOnDate } from '../../engine/slotLoads.ts';
import { addDays, weekdayOf } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { clearNotice, selectActive, useWorkouts } from '../workout/workoutStore.ts';
import { usePrograms, useTodaySchedule } from './activeProgram.ts';
import { CommitmentCard } from './CommitmentCard.tsx';
import { PlanSummary } from './PlanAudit.tsx';
import {
  clearProgramNotice,
  deactivatePrograms,
  deleteProgram,
  duplicateProgram,
  setActiveProgram,
  useProgramNotice,
} from './programStore.ts';
import { useSwitchGuard } from './SwitchGuard.tsx';
import { useStartPlanned } from './useStartPlanned.ts';

const clearNotices = () => {
  clearProgramNotice();
  clearNotice();
};

/** Program in use: its week, what is done of it, and the way into today's session. */
function ActiveProgramCard({ program }: { program: TrainingProgram }) {
  const today = useToday();
  const schedule = useTodaySchedule();
  const startPlanned = useStartPlanned();
  const logs = useWorkouts((state) => state.logs);
  const openSession = useWorkouts(selectActive);
  const exercises = useExercises((state) => state.exercises);
  const profile = useProfile((state) => state.profile);
  const audit = useMemo(() => analyzePlannedProgram(programOnDate(program, today), exercises, profile), [program, today, exercises, profile]);
  const weekdays = scheduledWeekdays(program);
  const sunday = addDays(today, -weekdayOf(today));
  const doneIds = new Set(
    logs
      .filter(({ programId, endedAt, date }) => programId === program.id && endedAt !== undefined && date >= sunday)
      .map(({ programDayId }) => programDayId),
  );
  const day = schedule?.day;

  return (
    <section
      aria-labelledby="active-program-title"
      data-active-program={program.id}
      className="rounded-2xl border border-accent/60 bg-surface p-4"
    >
      <p className="text-sm font-semibold text-accent">برنامجك الشغال</p>
      <h2 id="active-program-title" className="text-xl leading-snug font-bold wrap-anywhere">
        <bdi dir="rtl">{program.name}</bdi>
      </h2>
      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">
        {daysLabel(program.days.length)} · <bdi dir="rtl">{describeMix(program.goalMixSnapshot)}</bdi>
      </p>
      <ul aria-label="أيام البرنامج" className="mt-3 flex flex-wrap gap-2">
        {program.days.map((entry) => {
          const isToday = entry.dayId === day?.dayId;
          const isDone = doneIds.has(entry.dayId);
          const weekday = weekdays?.get(entry);
          return (
            <li
              key={entry.dayId}
              data-day-pill={isDone ? 'done' : isToday ? 'today' : 'open'}
              className={`flex min-w-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                isToday ? 'border-accent bg-accent/15 font-semibold text-accent' : 'border-line'
              }`}
            >
              {isDone && <Check aria-label="خلصت" className="size-4 shrink-0 text-accent" />}
              {isToday && <span className="sr-only">النهارده:</span>}
              <span className="min-w-0 wrap-anywhere">
                {weekday !== undefined && `${WEEKDAYS[weekday]} · `}
                <bdi dir="rtl">{entry.labelAr}</bdi>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <PlanSummary audit={audit} />
      </div>
      {!day && schedule?.next && <p className="mt-3 leading-relaxed">{nextDayLine(schedule.next, today)}</p>}
      <div className="mt-3 flex gap-2">
        {openSession ? (
          <Link
            to={ACTIVE_WORKOUT_PATH}
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-accent px-3 font-bold text-on-accent active:opacity-80"
          >
            كمّل تمرينتك
          </Link>
        ) : (
          day && (
            <button
              type="button"
              onClick={() => void startPlanned(program, day, schedule.isCondensed)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-on-accent active:opacity-80"
            >
              <Play aria-hidden className="size-5 -scale-x-100" />
              ابدأ تمرينة اليوم
            </button>
          )
        )}
        <Link
          to={programPath(program.id)}
          className="flex min-h-12 min-w-24 items-center justify-center rounded-xl border border-line px-4 font-semibold active:bg-surface-raised"
        >
          تعديل
        </Link>
      </div>
      <CommitmentCard program={program} />
    </section>
  );
}

interface SavedProgramProps {
  program: TrainingProgram;
  onActivate: () => void;
  onDelete: () => void;
}

function SavedProgram({ program, onActivate, onDelete }: SavedProgramProps) {
  const iconButton = 'grid size-11 shrink-0 place-items-center rounded-xl border border-line active:bg-surface-raised';
  const textButton = 'flex min-h-11 flex-1 items-center justify-center rounded-xl border px-2 text-sm font-semibold';
  return (
    <li data-program={program.id} className="rounded-2xl border border-line bg-surface p-4">
      <h3 className="leading-snug font-semibold wrap-anywhere">
        <bdi dir="rtl">{program.name}</bdi>
      </h3>
      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">
        {program.isActive && <span className="font-semibold text-accent">شغال دلوقتي · </span>}
        {daysLabel(program.days.length)} · <bdi dir="rtl">{describeMix(program.goalMixSnapshot)}</bdi>
      </p>
      {program.notesAr && <p className="mt-1 text-sm leading-relaxed wrap-anywhere">{program.notesAr}</p>}
      <div className="mt-3 flex gap-2">
        {program.isActive ? (
          <button
            type="button"
            onClick={() => void deactivatePrograms()}
            className={`${textButton} border-line active:bg-surface-raised`}
          >
            وقّفه
          </button>
        ) : (
          <button
            type="button"
            onClick={onActivate}
            className={`${textButton} border-accent/60 text-accent active:bg-accent/10`}
          >
            فعّله
          </button>
        )}
        <Link to={programPath(program.id)} className={`${textButton} border-line active:bg-surface-raised`}>
          عدّل
        </Link>
        <button
          type="button"
          aria-label={`اعمل نسخة من ${program.name}`}
          onClick={() => void duplicateProgram(program)}
          className={iconButton}
        >
          <Copy aria-hidden className="size-5" />
        </button>
        <button type="button" aria-label={`امسح ${program.name}`} onClick={onDelete} className={`${iconButton} text-ink-muted`}>
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>
    </li>
  );
}

/** Programs tab: the one in use, a new one to design, templates and everything saved. */
export function ProgramsPage() {
  const { status, programs } = usePrograms();
  const libraryStatus = useExercises((state) => state.status);
  const programNotice = useProgramNotice((state) => state.notice);
  // Starting a session from here reports through the workout store.
  const workoutNotice = useWorkouts((state) => state.notice);
  const guard = useSwitchGuard();
  const [deleting, setDeleting] = useState<TrainingProgram>();
  if (status === 'loading' || libraryStatus === 'loading') return null; // A few milliseconds.

  if (status === 'unavailable' || libraryStatus === 'unavailable') {
    return (
      <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
        المتصفح مانع حفظ البيانات، فمش هينفع تعمل برنامج. لو فاتح تصفح خفي، افتح التطبيق من نافذة عادية.
      </p>
    );
  }
  const active = programs.find(({ isActive }) => isActive);

  return (
    <>
      <div className="space-y-3">
        {active ? (
          <ActiveProgramCard program={active} />
        ) : (
          <PageIntro>أسبوعك كله مترتب على هدفك وأيامك ومعداتك، وكل يوم تلاقي تمرينتك جاهزة.</PageIntro>
        )}
        <Link
          to={NEW_PROGRAM_PATH}
          className={`flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 ${
            active ? 'border border-line bg-surface active:bg-surface-raised' : 'bg-accent text-on-accent active:opacity-80'
          }`}
        >
          <WandSparkles aria-hidden className={`size-6 shrink-0 ${active ? 'text-accent' : ''}`} />
          <span className="min-w-0 flex-1 text-lg font-bold">صمّم برنامج على مقاسك</span>
          <ChevronLeft aria-hidden className="size-5 shrink-0" />
        </Link>

        <Link
          to={POWERLIFTING_PATH}
          data-powerlifting-entry
          className="flex min-h-16 items-center gap-3 rounded-2xl border border-accent/60 bg-surface px-4 py-3 active:bg-surface-raised"
        >
          <Dumbbell aria-hidden className="size-6 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">ركن الـ&nbsp;Powerlifting</span>
            <span className="block text-sm leading-relaxed text-ink-muted">
              9 أنظمة مشهورة، حاسبة الـ&nbsp;1RM، وحل للنقطة اللي بتقف فيها.
            </span>
          </span>
          <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
        </Link>

        {programs.length > 0 && (
          <section aria-labelledby="saved-title">
            <h2 id="saved-title" className="mt-5 mb-2 text-lg font-bold">
              برامجك
            </h2>
            <ul className="space-y-2">
              {programs.map((program) => (
                <SavedProgram
                  key={program.id}
                  program={program}
                  onActivate={() => guard.ask(() => void setActiveProgram(program.id))}
                  onDelete={() => setDeleting(program)}
                />
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="templates-title">
          <h2 id="templates-title" className="mt-5 mb-2 text-lg font-bold">
            ابدأ من قالب جاهز
          </h2>
          <ul className="space-y-2">
            {STARTER_TEMPLATES.map(({ id, name, descriptionAr, goalMix }) => (
              <li key={id}>
                <Link
                  to={`${NEW_PROGRAM_PATH}?template=${id}`}
                  data-template={id}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 active:bg-surface-raised"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-anywhere">
                      <bdi dir="rtl">{name}</bdi>
                    </span>
                    <span className="block text-sm leading-relaxed">{descriptionAr}</span>
                    <span className="block text-sm text-ink-muted">
                      <bdi dir="rtl">{describeMix(goalMix)}</bdi>
                    </span>
                  </span>
                  <ChevronLeft aria-hidden className="size-5 shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {guard.sheet}
      {deleting && (
        <ConfirmSheet
          title="تمسح البرنامج؟"
          confirmLabel="امسحه"
          cancelLabel="سيبه"
          onConfirm={() => void deleteProgram(deleting.id)}
          onClose={() => setDeleting(undefined)}
        >
          «<bdi dir="rtl">{deleting.name}</bdi>» هيتمسح ومش هيرجع{deleting.isActive && '، وهترجع للتمرين الحر'}. تمريناتك المسجلة هتفضل زي ما هي.
        </ConfirmSheet>
      )}
      <Toast
        notice={programNotice ?? workoutNotice}
        onClose={clearNotices}
      />
    </>
  );
}
