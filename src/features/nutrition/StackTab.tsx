import { CalendarPlus, Pill, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import type { SupplementItem, SupplementLog, SupplementSchedulePrefs } from '../../db/types.ts';
import {
  clockOf,
  computeSupplementAdherence,
  DAILY_CAFFEINE_CAUTION_MG,
  summarizeCaffeineDay,
  SUMMARY_DAYS,
  type CaffeineEntry,
} from '../../engine/nutritionEngine.ts';
import {
  BEFORE_BED_MINUTES,
  buildDailySupplementSchedule,
  calendarDateOf,
  detectTimingConflicts,
  generateSupplementICS,
  ICS_FILE_NAME,
  pickReminder,
  scheduleDate,
  SLOT_LABELS,
  type ScheduleSlot,
} from '../../engine/supplementSchedule.ts';
import { addDays } from '../../utils/dates.ts';
import { DoseCard } from './DoseCard.tsx';
import { DueBanner } from './DueBanner.tsx';
import { amount, clockLabel, CONFLICT_FLAGS, conflictText, countdownLabel, dayLabel } from './labels.ts';
import { Badge, Caution, OUTLINE_BUTTON, PRIMARY_BUTTON, type Run } from './parts.tsx';
import { ScheduleSheet } from './ScheduleSheet.tsx';

interface StackTabProps {
  now: Date;
  bedtimeHour: number;
  prefs: SupplementSchedulePrefs;
  nickname?: string;
  /** In the stack, best value first. */
  stack: readonly SupplementItem[];
  logs: readonly SupplementLog[];
  caffeine: readonly CaffeineEntry[];
  run: Run;
  onOpenCatalog: () => void;
}

function downloadCalendar(slots: readonly ScheduleSlot[], nickname?: string): void {
  const file = generateSupplementICS(slots, nickname);
  if (!file) return;
  const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = ICS_FILE_NAME;
  link.click();
  // Safari still reads the URL after `click()` returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const STATE_BADGES: Partial<Record<ScheduleSlot['state'], { label: string; style: string }>> = {
  done: { label: 'خلصت ✓', style: 'bg-accent/15 text-accent' },
  due: { label: 'دلوقتي', style: 'bg-accent text-on-accent' },
  overdue: { label: 'فات معادها', style: 'bg-caution/15 text-caution' },
};

/** The day as a timeline: what to take, when, and what is due right now. */
export function StackTab(props: StackTabProps) {
  const { now, bedtimeHour, prefs, nickname, stack, logs, caffeine, run, onOpenCatalog } = props;
  // Days ago rather than a date, so "today" stays today after midnight.
  const [daysAgo, setDaysAgo] = useState(0);
  const [adjusting, setAdjusting] = useState(false);
  const { slotTimes, snoozedUntil } = prefs;
  // Not always the calendar's: the list of the day stays open until after bedtime.
  const today = scheduleDate(now, bedtimeHour, slotTimes);
  const date = addDays(today, -daysAgo);
  const isToday = daysAgo === 0;

  if (stack.length === 0) {
    return (
      <section data-empty="stack" className="rounded-2xl border border-line bg-surface p-6 text-center">
        <Pill aria-hidden className="mx-auto size-10 text-accent" />
        <h2 className="mt-3 text-xl font-bold">لسه ماضفتش مكملات</h2>
        <p className="mt-1 mb-4 leading-relaxed text-ink-muted">
          اختار مكملاتك من تاب الميزانية والـ&nbsp;ROI. ولو مش بتاخد حاجة، الأكل والنوم أهم.
        </p>
        <button type="button" onClick={onOpenCatalog} className={PRIMARY_BUTTON}>
          افتح المكملات
        </button>
      </section>
    );
  }

  const adherence = computeSupplementAdherence(logs, stack, today);
  const dayLogs = logs.filter((log) => log.date === date && log.taken);
  const logOf = (id: string) => dayLogs.find((log) => log.supplementId === id);
  const schedule = buildDailySupplementSchedule(stack, dayLogs, clockOf(now).time, bedtimeHour, slotTimes);
  const reminder = isToday ? pickReminder(schedule, date, now, snoozedUntil) : undefined;
  const conflicts = detectTimingConflicts(stack, slotTimes, bedtimeHour);
  const nameOf = (id: string) => stack.find((item) => item.id === id)?.nameAr ?? id;
  const takenCount = stack.filter(({ id }) => logOf(id)).length;
  const day = summarizeCaffeineDay(caffeine, date, bedtimeHour);
  const { nextSlot } = schedule;

  return (
    <div className="space-y-3">
      {reminder && <DueBanner reminder={reminder} run={run} />}

      <div role="group" aria-label="اليوم" className="grid grid-cols-4 gap-2">
        {Array.from({ length: SUMMARY_DAYS }, (_, ago) => (
          <ChoiceChip
            key={ago}
            selected={daysAgo === ago}
            onClick={() => setDaysAgo(ago)}
            className="rounded-xl px-1 text-sm"
          >
            {dayLabel(addDays(today, -ago), today)}
          </ChoiceChip>
        ))}
      </div>
      {isToday && today !== clockOf(now).date && (
        <p data-late-night className="text-sm leading-relaxed text-ink-muted">
          عدّينا نص الليل، بس ده لسه جدول اليوم اللي ماخلصش. الجديد بيبدأ بعد ميعاد نومك.
        </p>
      )}

      <div>
        <p role="status" className="font-semibold tabular-nums">
          {takenCount === stack.length ? 'خدت كل مكملاتك ✓' : `خدت ${takenCount} من ${stack.length}`}
        </p>
        {isToday && nextSlot && (
          <p data-next-slot={nextSlot.key} className="text-sm leading-relaxed text-ink-muted tabular-nums">
            الجاي: {SLOT_LABELS[nextSlot.slot]} الساعة {clockLabel(nextSlot.time)}، بعد{' '}
            {countdownLabel(nextSlot.minutesUntil)}.
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <button type="button" onClick={() => setAdjusting(true)} className={OUTLINE_BUTTON}>
          <SlidersHorizontal aria-hidden className="size-4 shrink-0" />
          ظبط المواعيد والإشعارات
        </button>
        <button
          type="button"
          onClick={() =>
            void run(
              async () => downloadCalendar(schedule.slots, nickname),
              'الملف نزل. افتحه من التنزيلات واختار التقويم، وهيضيف تنبيه يومي متكرر لكل معاد.',
            )
          }
          className={OUTLINE_BUTTON}
        >
          <CalendarPlus aria-hidden className="size-4 shrink-0" />
          ضيفها لتقويم الموبايل (.ics)
        </button>
        <p className="text-sm leading-relaxed text-ink-muted">
          التقويم بينبّهك حتى والتطبيق مقفول. لو غيّرت المواعيد، امسح القديمة من التقويم وضيف الملف تاني.
        </p>
      </div>

      {conflicts.map((conflict) => {
        const { title, text } = conflictText(conflict, nameOf);
        return (
          <Caution key={conflict.kind} name={conflict.kind}>
            <p className="font-semibold">{title}</p>
            <p>{text}</p>
          </Caution>
        );
      })}
      {day.isOverDaily && (
        <Caution name="daily">
          <p>
            الكافيين وصل {amount(day.totalMg, 'mg')}، يعني فوق {amount(DAILY_CAFFEINE_CAUTION_MG, 'mg')}. ده حد عام مش قاعدة
            طبية، وكل واحد حساسيته مختلفة.
          </p>
        </Caution>
      )}

      <ol className="space-y-4">
        {schedule.slots.map((entry) => {
          const badge = isToday || entry.state === 'done' ? STATE_BADGES[entry.state] : undefined;
          return (
            <li key={entry.key} data-slot={entry.key} data-state={entry.state}>
              <h3 className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold tabular-nums">{clockLabel(entry.time)}</span>
                <span className="font-semibold">{SLOT_LABELS[entry.slot]}</span>
                {entry.key === 'before_bed' && !slotTimes?.before_bed && (
                  <Badge className="bg-guide/15 text-guide">قبل نومك بـ {BEFORE_BED_MINUTES} د</Badge>
                )}
                {badge && <Badge className={badge.style}>{badge.label}</Badge>}
              </h3>
              <ul className="space-y-2">
                {entry.items.map((item) => (
                  <DoseCard
                    key={item.id}
                    item={item}
                    date={date}
                    isToday={isToday}
                    log={logOf(item.id)}
                    adherence={adherence[item.id]!}
                    bedtimeHour={bedtimeHour}
                    flags={conflicts
                      .filter(({ itemIds }) => itemIds.includes(item.id))
                      .map(({ kind }) => CONFLICT_FLAGS[kind])}
                    dateOf={(time) => calendarDateOf(date, time, bedtimeHour, slotTimes)}
                    run={run}
                  />
                ))}
              </ul>
            </li>
          );
        })}
      </ol>

      {adjusting && (
        <ScheduleSheet prefs={prefs} bedtimeHour={bedtimeHour} run={run} onClose={() => setAdjusting(false)} />
      )}
    </div>
  );
}
