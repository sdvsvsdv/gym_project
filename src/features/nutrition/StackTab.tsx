import { Check, Flame, Pill } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import type { ISODate, SupplementItem, SupplementLog } from '../../db/types.ts';
import {
  clockOf,
  computeSupplementAdherence,
  DAILY_CAFFEINE_CAUTION_MG,
  evaluateCaffeineTiming,
  isLateForCaffeine,
  summarizeCaffeineDay,
  SUMMARY_DAYS,
  toTimestamp,
  type CaffeineEntry,
} from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';
import { isolateLatin } from '../../utils/text.ts';
import { amount, clockLabel, dayLabel, daysLabel, durationLabel } from './labels.ts';
import { markTaken, setTakenAt, unmarkTaken } from './nutritionStore.ts';
import { Badge, Caution, PRIMARY_BUTTON, TimeField, type Run } from './parts.tsx';

interface StackTabProps {
  today: ISODate;
  bedtimeHour: number;
  /** In the stack, best value first. */
  stack: readonly SupplementItem[];
  logs: readonly SupplementLog[];
  caffeine: readonly CaffeineEntry[];
  run: Run;
  onOpenCatalog: () => void;
}

/** What to take, ticked off day by day. */
export function StackTab({ today, bedtimeHour, stack, logs, caffeine, run, onOpenCatalog }: StackTabProps) {
  // Days ago rather than a date, so "today" stays today after midnight.
  const [daysAgo, setDaysAgo] = useState(0);
  const date = addDays(today, -daysAgo);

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
  // Timed ones first, in the order of the day. The sort is stable, so the rest keep their ranking.
  const ordered = [...stack].sort((a, b) => (a.reminderTime ?? '99').localeCompare(b.reminderTime ?? '99'));
  const logOf = (id: string) => logs.find((log) => log.date === date && log.supplementId === id && log.taken);
  const takenCount = ordered.filter(({ id }) => logOf(id)).length;
  const day = summarizeCaffeineDay(caffeine, date, bedtimeHour);

  return (
    <div className="space-y-3">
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

      <p role="status" className="font-semibold tabular-nums">
        {takenCount === ordered.length ? 'خدت كل مكملاتك ✓' : `خدت ${takenCount} من ${ordered.length}`}
      </p>
      {day.isOverDaily && (
        <Caution name="daily">
          <p>
            الكافيين وصل {amount(day.totalMg, 'mg')}، يعني فوق {amount(DAILY_CAFFEINE_CAUTION_MG, 'mg')}. ده حد عام مش قاعدة
            طبية، وكل واحد حساسيته مختلفة.
          </p>
        </Caution>
      )}

      <ul className="space-y-2">
        {ordered.map((item) => {
          const log = logOf(item.id);
          const { takenCount: count, targetCount, streak } = adherence[item.id]!;
          const time = log?.takenAt && clockOf(log.takenAt).time;
          const timing = time ? evaluateCaffeineTiming(time, bedtimeHour) : undefined;
          const isLate = Boolean(log?.caffeineMg && timing && isLateForCaffeine(timing));
          return (
            <li key={item.id} data-dose={item.id} className="rounded-2xl border border-line bg-surface p-3">
              <button
                type="button"
                aria-pressed={log !== undefined}
                onClick={() =>
                  void run(() =>
                    log
                      ? unmarkTaken(log.id)
                      : markTaken(item, date, daysAgo === 0 ? new Date().toISOString() : undefined),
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
                  <span className="block text-sm leading-relaxed text-ink-muted">
                    {item.reminderTime && `${clockLabel(item.reminderTime)} · `}
                    {isolateLatin(item.doseText)}
                  </span>
                </span>
                <span className={`shrink-0 text-sm font-semibold ${log ? 'text-accent' : 'text-ink-muted'}`}>
                  {log ? (daysAgo === 0 ? 'خدته النهارده' : 'خدته') : 'لسه'}
                </span>
              </button>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{isolateLatin(item.timingAr)}</p>
              <p className="mt-2 flex flex-wrap items-center gap-1.5" data-adherence={`${count}/${targetCount}`}>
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
                      if (value) void run(() => setTakenAt(log.id, toTimestamp(date, value)));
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
        })}
      </ul>
    </div>
  );
}
