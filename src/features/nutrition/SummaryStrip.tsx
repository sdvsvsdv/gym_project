import { Coffee } from 'lucide-react';
import {
  DAILY_CAFFEINE_CAUTION_MG,
  isLateForCaffeine,
  type CaffeineDay,
  type CaffeineTiming,
  type StackBudget,
} from '../../engine/nutritionEngine.ts';
import type { UserProfile } from '../../db/types.ts';
import { amount, caffeineStatus, money } from './labels.ts';
import { Meter } from './parts.tsx';

interface SummaryStripProps {
  stack: StackBudget;
  currency: UserProfile['currency'];
  caffeine: CaffeineDay;
  timing: CaffeineTiming;
  todayKcal: number;
}

/** Money, caffeine and hidden calories, on top of every tab. */
export function SummaryStrip({ stack, currency, caffeine, timing, todayKcal }: SummaryStripProps) {
  const isLate = isLateForCaffeine(timing);
  return (
    <section aria-label="ملخص سريع" className="rounded-2xl border border-line bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 text-sm">
        <p
          data-strip="budget"
          data-over={stack.isOverBudget}
          className={`rounded-xl px-3 py-2 ${stack.isOverBudget ? 'bg-caution/15' : 'bg-surface-raised'}`}
        >
          <span className="block text-xs text-ink-muted">مكملاتي في الشهر</span>
          <span className={`font-bold tabular-nums ${stack.isOverBudget ? 'text-caution' : ''}`}>
            {money(stack.stackMonthlyTotal, currency)}
          </span>
          <span className="block text-xs text-ink-muted tabular-nums">
            {stack.budget > 0 ? `من ${money(stack.budget, currency)}` : 'من غير ميزانية'}
          </span>
        </p>
        <p data-strip="kcal" className="rounded-xl bg-surface-raised px-3 py-2">
          <span className="block text-xs text-ink-muted">فتات النهارده</span>
          <span className="font-bold">{amount(todayKcal, 'kcal')}</span>
          <span className="block text-xs text-ink-muted">تقريباً</span>
        </p>
      </div>
      <div className="mt-3" data-strip="caffeine" data-late={isLate} data-over={caffeine.isOverDaily}>
        <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
          <Coffee aria-hidden className="size-4 shrink-0 text-ink-muted" />
          كافيين النهارده
          <span className={`ms-auto ${caffeine.isOverDaily ? 'text-caution' : ''}`}>
            <bdi dir="ltr" className="tabular-nums">
              {Math.round(caffeine.totalMg)} / {DAILY_CAFFEINE_CAUTION_MG} mg
            </bdi>
          </span>
        </p>
        <Meter value={caffeine.totalMg} max={DAILY_CAFFEINE_CAUTION_MG} />
        <p className={`mt-1.5 text-sm font-medium ${isLate ? 'text-caution' : 'text-ink-muted'}`}>
          {caffeineStatus(timing)}
        </p>
      </div>
    </section>
  );
}
