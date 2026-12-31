import { lazy, Suspense, useCallback, useState } from 'react';
import { Toast, type Notice } from '../../components/Toast.tsx';
import type { ISODate } from '../../db/types.ts';
import { useToday } from '../../utils/useToday.ts';
import { ProfileCard } from '../settings/ProfileCard.tsx';
import { CommitmentHint } from '../programs/CommitmentHint.tsx';
import { WeekLoadCard } from '../volume/WeekLoadCard.tsx';
import { useAttendance } from './attendanceStore.ts';
import { BriefingCard } from './components/BriefingCard.tsx';
import { CheckInForm } from './components/CheckInForm.tsx';
import { DaySheet } from './components/DaySheet.tsx';
import { WeekCard } from './components/WeekCard.tsx';

// Extras: if one cannot load, the screen goes on without it.
const LateCaffeineNote = lazy(() =>
  import('../nutrition/LateCaffeineNote.tsx').then(
    ({ LateCaffeineNote: Note }) => ({ default: Note }),
    () => ({ default: () => null }),
  ),
);

const DueSupplementNote = lazy(() =>
  import('../nutrition/DueSupplementNote.tsx').then(
    ({ DueSupplementNote: Note }) => ({ default: Note }),
    () => ({ default: () => null }),
  ),
);

/** Today at a glance: the coach's briefing, the check-in and the week's rhythm. */
export function DashboardPage() {
  const today = useToday();
  const { status, entries } = useAttendance();
  const [notice, setNotice] = useState<Notice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const [openDay, setOpenDay] = useState<ISODate>();

  if (status === 'loading') return null; // A few milliseconds; "nothing logged" would flash.
  const entry = entries.find(({ date }) => date === today);

  return (
    <>
      <div className="space-y-3">
        <BriefingCard showWarmup={!entry} />
        {status === 'ready' && (
          <Suspense fallback={null}>
            <DueSupplementNote onNotice={setNotice} />
            <LateCaffeineNote />
          </Suspense>
        )}

        {status === 'ready' ? (
          <>
            <section aria-labelledby="check-in-title" className="rounded-2xl border border-line bg-surface p-4">
              <h2 id="check-in-title" className="mb-2 text-lg font-semibold">
                روحت الجيم النهارده ولا لأ؟
              </h2>
              <CheckInForm key={today} date={today} entry={entry} onNotice={setNotice} />
            </section>
            <CommitmentHint />
            <WeekLoadCard />
            <WeekCard today={today} onPick={setOpenDay} />
          </>
        ) : (
          <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
            التطبيق شغال، بس المتصفح مانع الحفظ فمش هينفع تسجل حضورك. لو فاتح تصفح خفي، افتحه من نافذة عادية.
          </p>
        )}

        <ProfileCard compact />
      </div>
      {openDay && <DaySheet key={openDay} date={openDay} onClose={() => setOpenDay(undefined)} />}
      <Toast notice={notice} onClose={closeNotice} />
    </>
  );
}
