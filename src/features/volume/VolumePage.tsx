import { Dumbbell } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { useExercises } from '../../db/exerciseStore.ts';
import { useProfile } from '../../db/profileStore.ts';
import { setsLabel } from '../../engine/coachRules.ts';
import { buildVolumeReport, PAIN_REPORT_DAYS, VOLUME_WINDOWS, type VolumeWindow } from '../../engine/volumeEngine.ts';
import { addDays, formatDay } from '../../utils/dates.ts';
import { useToday } from '../../utils/useToday.ts';
import { useAttendance } from '../dashboard/attendanceStore.ts';
import { usePainReports } from '../workout/usePainReports.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { Alerts } from './components/Alerts.tsx';
import { JointCards } from './components/JointCards.tsx';
import { MuscleBreakdown } from './components/MuscleBreakdown.tsx';
import { NeglectedStrip } from './components/NeglectedStrip.tsx';
import { PillarCards } from './components/PillarCards.tsx';
import { WINDOW_LABELS } from './labels.ts';

function EmptyState() {
  return (
    <section data-empty className="rounded-2xl border border-line bg-surface p-6 text-center">
      <Dumbbell aria-hidden className="mx-auto size-10 text-accent" />
      <h2 className="mt-3 text-xl font-bold">لسه مفيش تمارين نحسبها</h2>
      <p className="mt-1 leading-relaxed text-ink-muted">
        خلّص أول تمرينة، وهتلاقي هنا كل عضلة أخدت كام مجموعة، وجهازك العصبي ومفاصلك شايلين قد إيه.
      </p>
      <Link
        to="/workout"
        className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 font-bold text-on-accent active:opacity-80"
      >
        يلا نبدأ
      </Link>
    </section>
  );
}

/** Weekly sets per muscle, with muscles, nervous system and joints kept apart. */
export function VolumePage() {
  const today = useToday();
  const { status, logs } = useWorkouts();
  const { status: exerciseStatus, exercises } = useExercises();
  const profile = useProfile((state) => state.profile);
  const attendance = useAttendance((state) => state.entries);
  const painReports = usePainReports(addDays(today, 1 - PAIN_REPORT_DAYS));
  const [window, setWindow] = useState<VolumeWindow>('last7');

  const report = useMemo(
    () =>
      buildVolumeReport({
        todayDate: today,
        now: Date.now(),
        window,
        logs,
        exerciseMap: new Map(exercises.map((exercise) => [exercise.id, exercise])),
        attendance,
        painReports: painReports ?? [],
        profile,
      }),
    [today, window, logs, exercises, attendance, painReports, profile],
  );

  if (status === 'unavailable') {
    return (
      <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
        المتصفح مانع حفظ البيانات، فمفيش تمارين نحسبها. لو فاتح تصفح خفي، افتح التطبيق من نافذة عادية.
      </p>
    );
  }
  // A few milliseconds; zeros or a missing red flag would flash.
  if (status === 'loading' || exerciseStatus === 'loading' || !painReports) return null;
  if (!report.hasHistory) return <EmptyState />;

  const { range, sessions, workingSets, unknownSets } = report;
  return (
    <div className="space-y-3">
      <div>
        <div role="group" aria-label="الفترة" className="grid grid-cols-3 gap-2">
          {VOLUME_WINDOWS.map((option) => (
            <ChoiceChip
              key={option}
              selected={window === option}
              onClick={() => setWindow(option)}
              className="rounded-xl px-1 text-sm"
            >
              {WINDOW_LABELS[option]}
            </ChoiceChip>
          ))}
        </div>
        <p role="status" className="mt-2 px-1 text-sm text-ink-muted tabular-nums">
          من {formatDay(range.from)} لـ {formatDay(range.to)} ·{' '}
          {sessions === 0 ? 'مفيش تمارين في الفترة دي' : `${setsLabel(workingSets)} شغل`}
        </p>
      </div>
      <PillarCards report={report} />
      <Alerts report={report} />
      {sessions > 0 && (
        <>
          <MuscleBreakdown muscles={report.muscles} days={range.days} />
          <NeglectedStrip muscles={report.neglected} />
        </>
      )}
      <JointCards joints={report.joints} />
      <p className="px-2 text-sm leading-relaxed text-ink-muted">
        {unknownSets > 0 && `${setsLabel(unknownSets)} من تمارين اتمسحت من المكتبة، فمش محسوبة على العضلات. `}
        الأرقام دي للاسترشاد ومبنية على خليط أهدافك، مش قواعد.
      </p>
    </div>
  );
}
