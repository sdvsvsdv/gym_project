import { BellRing, Check, ChevronLeft, Circle, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SLOT_LABELS, SNOOZE_MINUTES, type SupplementReminder } from '../../engine/supplementSchedule.ts';
import { isolateLatin } from '../../utils/text.ts';
import { clockLabel } from './labels.ts';
import { markAllTaken, markTaken } from './nutritionStore.ts';
import { OUTLINE_BUTTON, type Run } from './parts.tsx';
import { snoozeSlots } from './scheduleStore.ts';

interface DueBannerProps {
  reminder: SupplementReminder;
  run: Run;
  /** On the home screen: a way to the full list. */
  withLink?: boolean;
}

/** What to take now, or what was missed today, with one tap to settle it. */
export function DueBanner({ reminder, run, withLink = false }: DueBannerProps) {
  const { kind, date, slots, items, hasLateCaffeine } = reminder;
  const isDue = kind === 'due';
  const first = slots[0]!;
  return (
    <section
      aria-label="معاد المكملات"
      data-due={kind}
      data-due-slots={slots.map(({ key }) => key).join(',')}
      className={`rounded-2xl border p-4 ${isDue ? 'border-accent/50 bg-accent/10' : 'border-caution/40 bg-caution/10'}`}
    >
      <h2 className="flex items-start gap-2 leading-snug font-bold">
        {isDue ? (
          <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
        ) : (
          <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-caution" />
        )}
        {isDue ? `إحنا في فترة ${SLOT_LABELS[first.slot]} دلوقتي (${clockLabel(first.time)})` : 'فيه مكملات فات معادها النهارده'}
      </h2>
      <p className="mt-1 leading-relaxed">
        {isDue ? 'خد مكملاتك دلوقتي: ' : 'لسه ماسجلتش: '}
        {items.length === 1 && isolateLatin(items[0]!.nameAr)}
      </p>
      {items.length > 1 && (
        <ul className="my-2 flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                data-due-item={item.id}
                aria-label={`خدت ${item.nameAr}`}
                onClick={() => void run(() => markTaken(item, date, new Date().toISOString()))}
                className={OUTLINE_BUTTON}
              >
                <Circle aria-hidden className="size-4 shrink-0 text-ink-muted" />
                {isolateLatin(item.nameAr)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!isDue && (
        <p className="text-sm leading-relaxed text-ink-muted">لو نسيتها خدها عادي، وماتضاعفش الجرعة عشان تعوّض.</p>
      )}
      {hasLateCaffeine && (
        <p data-due-late-caffeine className="mt-1 text-sm leading-relaxed text-caution">
          فيها كافيين قريب من نومك. لو نومك أهم النهارده، عدّيه.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void run(() => markAllTaken(items, date), 'تمام يا بطل، اتسجلت.')}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-2 text-sm font-semibold text-on-accent active:opacity-80"
        >
          {items.length > 1 ? 'خدته الكل' : 'خدته'}
          <Check aria-hidden className="size-4 shrink-0" />
        </button>
        <button
          type="button"
          onClick={() =>
            void run(
              () => snoozeSlots(date, slots.map(({ key }) => key)),
              `هنفكّرك بعد ${SNOOZE_MINUTES} دقيقة لو التطبيق مفتوح.`,
            )
          }
          className={OUTLINE_BUTTON}
        >
          أجّله {SNOOZE_MINUTES} د
        </button>
        {withLink && (
          <Link to="/nutrition" className={`${OUTLINE_BUTTON} col-span-2`}>
            شوف الجدول
            <ChevronLeft aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </section>
  );
}
