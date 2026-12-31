import { Flame } from 'lucide-react';
import { useMemo } from 'react';
import { ATTENDANCE_STATUSES } from '../../../config/attendanceOptions.ts';
import { useProfile } from '../../../db/profileStore.ts';
import type { ISODate } from '../../../db/types.ts';
import { computeAttendanceStats, type AttendanceDay } from '../../../engine/attendance.ts';
import { streakLabel } from '../../../engine/coachRules.ts';
import { formatDay } from '../../../utils/dates.ts';
import { useAttendance } from '../attendanceStore.ts';

const OPEN_MARKS = { scheduled: 'يوم تمرين لسه ماتسجلش', unlogged: 'مش متسجل' };
const NO_DAYS: readonly number[] = [];

function DayMark({ mark }: { mark: AttendanceDay['mark'] }) {
  if (mark === 'scheduled' || mark === 'unlogged') {
    return (
      <span
        aria-hidden
        className={`size-9 rounded-full border-2 border-dashed ${
          mark === 'scheduled' ? 'border-accent' : 'border-line'
        }`}
      />
    );
  }
  const { icon: Icon } = ATTENDANCE_STATUSES[mark];
  return (
    <span
      aria-hidden
      className={`grid size-9 place-items-center rounded-full ${
        mark === 'trained' ? 'bg-accent text-on-accent' : 'bg-surface-raised text-ink'
      }`}
    >
      <Icon className="size-5" />
    </span>
  );
}

/** Last seven days, the streak and a 30-day count. Tapping a day opens it for editing. */
export function WeekCard({ today, onPick }: { today: ISODate; onPick: (date: ISODate) => void }) {
  const entries = useAttendance((state) => state.entries);
  const preferredDays = useProfile((state) => state.profile?.preferredDays) ?? NO_DAYS;
  const { week, streak, month } = useMemo(
    () => computeAttendanceStats(entries, preferredDays, today),
    [entries, preferredDays, today],
  );
  const monthDetails = [
    `راحة ${month.rest}`,
    `استشفاء ${month.active_recovery}`,
    `فوّت ${month.missed}`,
  ].join(' · ');

  return (
    // No side padding: seven 44px targets only just fit a 360px screen.
    <section aria-labelledby="week-title" className="rounded-2xl border border-line bg-surface py-4">
      <div className="flex items-center justify-between gap-3 px-4">
        <h2 id="week-title" className="font-semibold">
          آخر 7 أيام
        </h2>
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
            streak > 0 ? 'bg-accent/15 text-accent' : 'bg-surface-raised text-ink-muted'
          }`}
        >
          <Flame aria-hidden className="size-4" />
          {streakLabel(streak)}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-7">
        {week.map(({ date, weekdayAr, mark, isToday }) => {
          const markLabel =
            mark === 'scheduled' || mark === 'unlogged' ? OPEN_MARKS[mark] : ATTENDANCE_STATUSES[mark].label;
          return (
            <li key={date}>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${weekdayAr} ${formatDay(date)}: ${markLabel}`}
                onClick={() => onPick(date)}
                className="flex w-full flex-col items-center gap-1.5 rounded-xl py-2 active:bg-surface-raised"
              >
                <span className={`text-xs ${isToday ? 'font-bold text-accent' : 'text-ink-muted'}`}>
                  {isToday ? 'اليوم' : weekdayAr}
                </span>
                <DayMark mark={mark} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 px-4 text-sm leading-relaxed text-ink-muted tabular-nums">
        <p>
          آخر 30 يوم: <span className="font-semibold text-ink">اتمرنت {month.trained}</span> · {monthDetails}
        </p>
        <p>نسيت يوم؟ دوس عليه وسجّله.</p>
      </div>
    </section>
  );
}
