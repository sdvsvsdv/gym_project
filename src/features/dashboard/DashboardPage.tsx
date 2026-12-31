import { useCallback, useState } from 'react';
import { Toast, type Notice } from '../../components/Toast.tsx';
import type { ISODate } from '../../db/types.ts';
import { useToday } from '../../utils/useToday.ts';
import { ProfileCard } from '../settings/ProfileCard.tsx';
import { WeekLoadCard } from '../volume/WeekLoadCard.tsx';
import { useAttendance } from './attendanceStore.ts';
import { BriefingCard } from './components/BriefingCard.tsx';
import { CheckInForm } from './components/CheckInForm.tsx';
import { DaySheet } from './components/DaySheet.tsx';
import { WeekCard } from './components/WeekCard.tsx';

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

        {status === 'ready' ? (
          <>
            <section aria-labelledby="check-in-title" className="rounded-2xl border border-line bg-surface p-4">
              <h2 id="check-in-title" className="mb-2 text-lg font-semibold">
                روحت الجيم النهارده ولا لأ؟
              </h2>
              <CheckInForm key={today} date={today} entry={entry} onNotice={setNotice} />
            </section>
            <WeekLoadCard />
            <WeekCard today={today} onPick={setOpenDay} />
          </>
        ) : (
          <p role="status" className="rounded-2xl border border-line bg-surface-raised p-4 leading-relaxed">
            التطبيق شغال، بس المتصفح مانع الحفظ فمش هينفع تسجل حضورك. لو فاتح تصفح خفي، افتحه من نافذة عادية.
          </p>
        )}

        <ProfileCard compact />
        <p className="px-2 text-center text-sm leading-relaxed text-ink-muted">
          الجاي هنا: تمارين يومك من برنامجك.
        </p>
      </div>
      {openDay && <DaySheet key={openDay} date={openDay} onClose={() => setOpenDay(undefined)} />}
      <Toast notice={notice} onClose={closeNotice} />
    </>
  );
}
