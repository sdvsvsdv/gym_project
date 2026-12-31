import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { ConfirmSheet } from '../../components/Sheet.tsx';
import type { HiddenIntakeLog, ISODate } from '../../db/types.ts';
import {
  clockOf,
  DAILY_CAFFEINE_CAUTION_MG,
  evaluateCaffeineTiming,
  isLateForCaffeine,
  LATE_CAFFEINE_MIN_MG,
  toTimestamp,
  type CaffeineDay,
  type HiddenIntakeSummary,
} from '../../engine/nutritionEngine.ts';
import { addDays } from '../../utils/dates.ts';
import { isolateLatin } from '../../utils/text.ts';
import { PRESET_SECTIONS, type IntakePreset } from './hiddenPresets.ts';
import { IntakeSheet } from './IntakeSheet.tsx';
import { amount, caffeineStatus, clockLabel, dayLabel } from './labels.ts';
import { deleteIntake, saveIntake } from './nutritionStore.ts';
import { Badge, Caution, OUTLINE_BUTTON, TimeField, type Run } from './parts.tsx';
import { WeekSummary } from './WeekSummary.tsx';

const QUANTITIES = [0.5, 1, 2] as const;
const ICON_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface-raised';

interface IntakeTabProps {
  today: ISODate;
  now: Date;
  bedtimeHour: number;
  /** The 7 days ending today. */
  logs: readonly HiddenIntakeLog[];
  summary: HiddenIntakeSummary;
  caffeine: CaffeineDay;
  supplementCaffeineMg: number;
  run: Run;
}

/** One tap for the small things nobody counts. */
export function IntakeTab(props: IntakeTabProps) {
  const { today, now, bedtimeHour, logs, summary, caffeine, supplementCaffeineMg, run } = props;
  const [quantity, setQuantity] = useState<number>(1);
  const [isYesterday, setIsYesterday] = useState(false);
  const [pickedTime, setPickedTime] = useState<string>(); // Missing: follows the clock
  const [editing, setEditing] = useState<HiddenIntakeLog | 'new'>();
  const [deleting, setDeleting] = useState<HiddenIntakeLog>();

  const date = isYesterday ? addDays(today, -1) : today;
  const time = pickedTime ?? clockOf(now).time;
  const isFuture = pickedTime !== undefined && Date.parse(toTimestamp(date, pickedTime)) > now.getTime();
  const timing = evaluateCaffeineTiming(time, bedtimeHour);
  const isLate = isLateForCaffeine(timing);

  const log = ({ labelAr, category, kcal, sugarG, caffeineMg }: IntakePreset) => {
    const isLateDrink = isLate && caffeineMg * quantity >= LATE_CAFFEINE_MIN_MG;
    void run(
      () =>
        saveIntake({
          date,
          timestamp: pickedTime || isYesterday ? toTimestamp(date, time) : new Date().toISOString(),
          category,
          labelAr,
          estKcal: kcal,
          estSugarG: sugarG,
          estCaffeineMg: caffeineMg,
          servings: quantity,
        }),
      isLateDrink ? `اتسجل: ${labelAr}. الكافيين ده قريب من نومك.` : `اتسجل: ${labelAr}`,
    );
  };

  const newestFirst = [...logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const dates = [...new Set(newestFirst.map((entry) => entry.date))].sort().reverse();

  return (
    <div className="space-y-3">
      {(caffeine.lateMg > 0 || caffeine.isOverDaily || isLate) && (
        <Caution name="caffeine">
          {isLate && <p className="font-semibold">{caffeineStatus(timing)}</p>}
          {caffeine.lateMg > 0 && (
            <p data-late-mg={caffeine.lateMg}>
              سجلت {amount(caffeine.lateMg, 'mg')} كافيين النهارده بعد {clockLabel(`${timing.cutoffHour}:00`)}. ممكن يأخر نومك
              ويقلل الريكافري.
            </p>
          )}
          {caffeine.isOverDaily && (
            <p data-over-daily>
              مجموع النهارده {amount(caffeine.totalMg, 'mg')}، فوق {amount(DAILY_CAFFEINE_CAUTION_MG, 'mg')}. ده حد عام مش
              قاعدة طبية، وكل واحد حساسيته مختلفة.
            </p>
          )}
        </Caution>
      )}

      <section aria-labelledby="quick-title" className="rounded-2xl border border-line bg-surface p-4">
        <h2 id="quick-title" className="text-lg font-bold">
          سجّل بضغطة
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">القيم تقريبية للتوعية ومش حساب دايت بالجرام.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div role="group" aria-label="الكمية">
            <p className="mb-1.5 font-medium">الكمية</p>
            <div className="grid grid-cols-3 gap-1.5">
              {QUANTITIES.map((value) => (
                <ChoiceChip
                  key={value}
                  selected={quantity === value}
                  onClick={() => setQuantity(value)}
                  className="min-h-12 rounded-xl px-0 text-sm"
                >
                  <bdi dir="ltr">×{value}</bdi>
                </ChoiceChip>
              ))}
            </div>
          </div>
          <TimeField label="الساعة" value={time} onChange={(value) => setPickedTime(value || undefined)} />
        </div>
        <div role="group" aria-label="اليوم" className="mt-2 grid grid-cols-3 gap-2">
          <ChoiceChip selected={!isYesterday} onClick={() => setIsYesterday(false)} className="rounded-xl px-1 text-sm">
            النهارده
          </ChoiceChip>
          <ChoiceChip selected={isYesterday} onClick={() => setIsYesterday(true)} className="rounded-xl px-1 text-sm">
            امبارح
          </ChoiceChip>
          {pickedTime && (
            <button type="button" onClick={() => setPickedTime(undefined)} className={OUTLINE_BUTTON}>
              دلوقتي
            </button>
          )}
        </div>
        {isFuture && (
          <p role="alert" className="mt-2 text-sm leading-relaxed">
            الوقت ده لسه ماجاش. اختار وقت فات، أو دوس «امبارح».
          </p>
        )}

        {PRESET_SECTIONS.map(({ titleAr, presets }) => (
          <div key={titleAr} className="mt-4">
            <h3 className="mb-2 text-sm font-semibold text-ink-muted">{titleAr}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {presets.map((preset) => (
                <li key={preset.id}>
                  <button
                    type="button"
                    data-preset={preset.id}
                    disabled={isFuture}
                    onClick={() => log(preset)}
                    className="flex h-full min-h-16 w-full flex-col justify-center rounded-xl border border-line bg-surface-raised px-3 py-2 text-start active:border-accent disabled:opacity-50"
                  >
                    <span className="text-sm leading-snug font-semibold">{isolateLatin(preset.labelAr)}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-ink-muted tabular-nums">
                      <span>{amount(preset.kcal, 'kcal')}</span>
                      {preset.sugarG >= 5 && <span>سكر {amount(preset.sugarG, 'g')}</span>}
                      {preset.caffeineMg >= LATE_CAFFEINE_MIN_MG && <span>كافيين {amount(preset.caffeineMg, 'mg')}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <button type="button" onClick={() => setEditing('new')} className={`${OUTLINE_BUTTON} mt-4 w-full border-dashed`}>
          <Plus aria-hidden className="size-5" />
          حاجة تانية
        </button>
      </section>

      <WeekSummary summary={summary} supplementCaffeineMg={supplementCaffeineMg} today={today} />

      {dates.length > 0 && (
        <section aria-labelledby="log-title" className="rounded-2xl border border-line bg-surface p-4">
          <h2 id="log-title" className="text-lg font-bold">
            اللي سجلته
          </h2>
          {dates.map((day) => (
            <div key={day} className="mt-3">
              <h3 className="text-sm font-semibold text-ink-muted">{dayLabel(day, today)}</h3>
              <ul className="divide-y divide-line">
                {newestFirst
                  .filter((entry) => entry.date === day)
                  .map((entry) => {
                    const at = clockOf(entry.timestamp).time;
                    const mg = entry.estCaffeineMg * entry.servings;
                    const isLateEntry =
                      mg >= LATE_CAFFEINE_MIN_MG && isLateForCaffeine(evaluateCaffeineTiming(at, bedtimeHour));
                    return (
                      <li key={entry.id} data-intake={entry.id} data-late={isLateEntry} className="flex items-center py-2">
                        <div className="min-w-0 flex-1">
                          <p className="leading-snug font-medium wrap-anywhere">
                            {isolateLatin(entry.labelAr)}
                            {entry.servings !== 1 && (
                              <>
                                {' '}
                                <bdi dir="ltr">×{entry.servings}</bdi>
                              </>
                            )}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
                            <span>{clockLabel(at)}</span>
                            <span>{amount(entry.estKcal * entry.servings, 'kcal')}</span>
                            {mg > 0 && <span>{amount(mg, 'mg')}</span>}
                            {isLateEntry && <Badge className="bg-caution/15 text-caution">قريب من النوم</Badge>}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`عدّل ${entry.labelAr}`}
                          onClick={() => setEditing(entry)}
                          className={ICON_BUTTON}
                        >
                          <Pencil aria-hidden className="size-5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`امسح ${entry.labelAr}`}
                          onClick={() => setDeleting(entry)}
                          className={ICON_BUTTON}
                        >
                          <Trash2 aria-hidden className="size-5" />
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </section>
      )}

      {editing && (
        <IntakeSheet
          log={editing === 'new' ? undefined : editing}
          today={today}
          run={run}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <ConfirmSheet
          title="تمسح التسجيل ده؟"
          confirmLabel="امسحه"
          cancelLabel="سيبه"
          onConfirm={() => void run(() => deleteIntake(deleting.id), 'اتمسح.')}
          onClose={() => setDeleting(undefined)}
        >
          «{isolateLatin(deleting.labelAr)}» هيتشال من مجموع اليوم والأسبوع.
        </ConfirmSheet>
      )}
    </div>
  );
}
