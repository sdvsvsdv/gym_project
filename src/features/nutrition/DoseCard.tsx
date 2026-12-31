import { Check, Flame } from 'lucide-react';
import type { ISODate, SupplementItem, SupplementLog } from '../../db/types.ts';
import {
  clockOf,
  evaluateCaffeineTiming,
  isLateForCaffeine,
  SUMMARY_DAYS,
  toTimestamp,
  type SupplementAdherence,
} from '../../engine/nutritionEngine.ts';
import { isSomeDays, timingOf } from '../../engine/supplementSchedule.ts';
import { isolateLatin } from '../../utils/text.ts';
import { amount, clockLabel, daysLabel, durationLabel, FOOD_LABELS } from './labels.ts';
import { markTaken, setTakenAt, unmarkTaken } from './nutritionStore.ts';
import { Badge, Caution, TimeField, type Run } from './parts.tsx';

interface DoseCardProps {
  item: SupplementItem;
  /** The day being ticked. */
  date: ISODate;
  isToday: boolean;
  log?: SupplementLog;
  adherence: SupplementAdherence;
  bedtimeHour: number;
  /** Short amber labels of the spacing cautions it is part of. */
  flags: readonly string[];
  /** Calendar date of a clock time in this day's list, which runs past midnight. */
  dateOf: (time: string) => ISODate;
  run: Run;
}

/** One supplement of the day: tick it, and see how steady it has been. */
export function DoseCard({ item, date, isToday, log, adherence, bedtimeHour, flags, dateOf, run }: DoseCardProps) {
  const { takenCount: count, targetCount, streak } = adherence;
  const { foodRule, tipAr } = timingOf(item);
  const time = log?.takenAt && clockOf(log.takenAt).time;
  const timing = time ? evaluateCaffeineTiming(time, bedtimeHour) : undefined;
  const isLate = Boolean(log?.caffeineMg && timing && isLateForCaffeine(timing));
  return (
    <li data-dose={item.id} className="rounded-2xl border border-line bg-surface p-3">
      <button
        type="button"
        aria-pressed={log !== undefined}
        onClick={() =>
          void run(() =>
            log ? unmarkTaken(log.id) : markTaken(item, date, isToday ? new Date().toISOString() : undefined),
          )
        }
        className="flex min-h-14 w-full items-center gap-3 rounded-xl text-start active:bg-surface-raised"
      >
        <span
          aria-hidden
          className={`grid size-11 shrink-0 place-items-center rounded-full border-2 ${
            log ? 'border-accent bg-accent text-on-accent' : 'border-line'
          }`}
        >
          {log && <Check className="size-6" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-bold wrap-anywhere">{isolateLatin(item.nameAr)}</span>
          <span className="block text-sm leading-relaxed text-ink-muted">{isolateLatin(item.doseText)}</span>
        </span>
        <span className={`shrink-0 text-sm font-semibold ${log ? 'text-accent' : 'text-ink-muted'}`}>
          {log ? (isToday ? 'خدته النهارده' : 'خدته') : 'لسه'}
        </span>
      </button>
      {tipAr && <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{isolateLatin(tipAr)}</p>}
      <p className="mt-2 flex flex-wrap items-center gap-1.5" data-adherence={`${count}/${targetCount}`}>
        {foodRule !== 'any' && <Badge className="bg-guide/15 text-guide">{FOOD_LABELS[foodRule]}</Badge>}
        {isSomeDays(item) && <Badge>أيام التمرين</Badge>}
        {flags.map((flag) => (
          <Badge key={flag} className="bg-caution/15 text-caution">
            {flag}
          </Badge>
        ))}
        <Badge className={count >= targetCount ? 'bg-accent/15 text-accent' : 'bg-surface-raised'}>
          {count} من {targetCount} آخر أسبوع
        </Badge>
        {targetCount === SUMMARY_DAYS && streak > 1 && (
          <Badge className="inline-flex items-center gap-1 bg-accent/15 text-accent">
            <Flame aria-hidden className="size-3.5" />
            {daysLabel(streak)} ورا بعض
          </Badge>
        )}
        {item.caffeineMg && <Badge>كافيين {amount(item.caffeineMg, 'mg')}</Badge>}
      </p>
      {item.id === 'creatine' && count < targetCount && (
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          الكرياتين مفعوله من الانتظام. لو نسيت يوم، كمّل عادي من غير ما تعوّض.
        </p>
      )}
      {log?.caffeineMg && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          <TimeField
            label="خدته الساعة كام؟"
            value={time ?? ''}
            onChange={(value) => {
              if (value) void run(() => setTakenAt(log.id, toTimestamp(dateOf(value), value)));
            }}
          />
          {isLate && timing && (
            <Caution name="late-dose">
              <p className="font-semibold">
                {timing.isPastBedtime
                  ? 'كافيين في وقت نومك'
                  : `كافيين قبل نومك بـ ${durationLabel(timing.minutesUntilBedtime)} بس`}
              </p>
              <p>ممكن يأخر نومك ويقلل الريكافري. المرة الجاية خده قبل {clockLabel(`${timing.cutoffHour}:00`)}.</p>
            </Caution>
          )}
        </div>
      )}
    </li>
  );
}
