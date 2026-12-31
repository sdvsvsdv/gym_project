import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EDIT_PROFILE_PATH } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { TextField } from '../../components/fields.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import type { AppSettings, SupplementItem } from '../../db/types.ts';
import type { NutritionProfile, RankedSupplement, StackBudget } from '../../engine/nutritionEngine.ts';
import { parseNumber } from '../../utils/numbers.ts';
import { isolateLatin } from '../../utils/text.ts';
import { CURRENCY_LABELS, money } from './labels.ts';
import { setBudget, setInStack } from './nutritionStore.ts';
import { Caution, Meter, OUTLINE_BUTTON, PRIMARY_BUTTON, type Run } from './parts.tsx';
import { PriceSyncBar } from './PriceSyncBar.tsx';
import { SupplementCard } from './SupplementCard.tsx';
import { SupplementSheet } from './SupplementSheet.tsx';

const FILTERS: readonly { label: string; test: (entry: RankedSupplement) => boolean }[] = [
  { label: 'كل المكملات', test: () => true },
  { label: 'في مكملاتي', test: ({ item }) => item.isActiveInStack },
  { label: 'أساسي', test: ({ roi }) => roi.verdict === 'essential' },
  { label: 'ممكن تتأجل', test: ({ roi }) => roi.verdict === 'situational' || roi.verdict === 'skip' },
];

interface BudgetTabProps {
  stack: StackBudget;
  profile: NutritionProfile;
  settings: AppSettings;
  now: Date;
  run: Run;
}

function BudgetSheet({ profile, run, onClose }: Pick<BudgetTabProps, 'profile' | 'run'> & { onClose: () => void }) {
  const [value, setValue] = useState(profile.monthlySuppBudget > 0 ? String(profile.monthlySuppBudget) : '');
  const [error, setError] = useState<string>();
  const save = async (close: () => void) => {
    const budget = value.trim() === '' ? 0 : parseNumber(value);
    if (budget === undefined || budget > 1_000_000) {
      setError('اكتب مبلغ صحيح، أو سيبها فاضية لو مفيش ميزانية.');
      return;
    }
    if (await run(() => setBudget(budget), 'الميزانية اتحدّثت.')) close();
  };
  return (
    <Sheet title="ميزانية المكملات في الشهر" onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          <TextField
            label="المبلغ"
            value={value}
            onChange={setValue}
            error={error}
            unit={CURRENCY_LABELS[profile.currency]}
            placeholder="0"
          />
          <button type="button" onClick={() => void save(close)} className={PRIMARY_BUTTON}>
            احفظ
          </button>
          <Link to={EDIT_PROFILE_PATH} className={OUTLINE_BUTTON}>
            غيّر العملة أو هدفك من البروفايل
          </Link>
        </div>
      )}
    </Sheet>
  );
}

/** The catalog ranked by value for this user, against what they can spend. */
export function BudgetTab({ stack, profile, settings, now, run }: BudgetTabProps) {
  const [filter, setFilter] = useState(0);
  const [editing, setEditing] = useState<SupplementItem | 'new'>();
  const [editingBudget, setEditingBudget] = useState(false);
  const { currency } = profile;
  const { ranked, budget, stackMonthlyTotal, budgetRemaining, isOverBudget } = stack;
  const names = (ids: readonly string[]) =>
    ids.map((id) => isolateLatin(ranked.find(({ item }) => item.id === id)!.item.nameAr)).join('، ');
  const shown = ranked.filter(FILTERS[filter]!.test);
  const trimSavings = ranked
    .filter(({ item }) => stack.suggestedTrimIds.includes(item.id))
    .reduce((sum, { roi }) => sum + (roi.monthlyCost ?? 0), 0);

  return (
    <div className="space-y-3">
      <section aria-labelledby="budget-title" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="budget-title" className="font-semibold">
            ميزانية الشهر
          </h2>
          <button type="button" onClick={() => setEditingBudget(true)} className={OUTLINE_BUTTON}>
            <Pencil aria-hidden className="size-4" />
            عدّلها
          </button>
        </div>
        <p className="tabular-nums" data-budget-total={stackMonthlyTotal}>
          <span className={`text-2xl font-bold ${isOverBudget ? 'text-caution' : ''}`}>
            {money(stackMonthlyTotal, currency)}
          </span>{' '}
          <span className="text-ink-muted">
            {budget > 0 ? `من ${money(budget, currency)}` : 'ومفيش ميزانية متحددة'}
          </span>
        </p>
        <Meter value={stackMonthlyTotal} max={budget} />
        {isOverBudget ? (
          <Caution name="over-budget">
            <p className="font-semibold">
              {budget > 0 ? `فوق ميزانيتك بـ ${money(-budgetRemaining, currency)}` : 'مكملاتك ليها تكلفة ومفيش ميزانية ليها'}
            </p>
            {stack.suggestedTrimIds.length > 0 ? (
              <p>
                ممكن توفّر {money(trimSavings, currency)} لو أجّلت: {names(stack.suggestedTrimIds)}.
              </p>
            ) : (
              <p>ده أهم مكمل عندك، فممكن تجيب علبة أصغر أو تقسم تمنها على شهرين.</p>
            )}
          </Caution>
        ) : (
          budget > 0 &&
          stackMonthlyTotal > 0 && (
            <p className="text-sm text-ink-muted tabular-nums">فاضل {money(budgetRemaining, currency)} من ميزانيتك.</p>
          )
        )}
        {stack.unpricedIds.length > 0 && (
          <p data-unpriced className="text-sm leading-relaxed text-ink-muted">
            مش محسوب لأنه من غير سعر بالـ{CURRENCY_LABELS[currency]}: {names(stack.unpricedIds)}.
          </p>
        )}
        {stack.startWithIds.length > 0 && !isOverBudget && (
          <p data-start-with={stack.startWithIds.slice(0, 2).join(',')} className="leading-relaxed">
            <span className="font-semibold text-accent">ابدأ بـ: </span>
            {names(stack.startWithIds.slice(0, 2))}. الباقي بعد ما أكلك وبروتينك يتظبطوا.
          </p>
        )}
        <p className="text-sm leading-relaxed text-ink-muted">
          {currency === 'EGP'
            ? 'الأسعار تقديرية — عدّلها حسب سعر السوق.'
            : 'مش بنحوّل عملات. اكتب سعر كل مكمل بالدولار زي ما بتشتريه.'}
        </p>
      </section>

      <PriceSyncBar settings={settings} now={now} run={run} />

      <div role="group" aria-label="فلتر المكملات" className="grid grid-cols-2 gap-2">
        {FILTERS.map(({ label }, index) => (
          <ChoiceChip
            key={label}
            selected={filter === index}
            onClick={() => setFilter(index)}
            className="rounded-xl px-2 text-sm"
          >
            {label}
          </ChoiceChip>
        ))}
      </div>
      <button type="button" onClick={() => setEditing('new')} className={`${OUTLINE_BUTTON} w-full border-dashed`}>
        <Plus aria-hidden className="size-5" />
        مكمل جديد
      </button>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-muted">
          مفيش مكملات هنا. اختار فلتر تاني، أو ضيف مكمل من «كل المكملات».
        </p>
      ) : (
        <ul className="space-y-3">
          {shown.map(({ item, roi }) => (
            <SupplementCard
              key={item.id}
              item={item}
              roi={roi}
              currency={currency}
              onToggleStack={() => void run(() => setInStack(item, !item.isActiveInStack))}
              onEdit={() => setEditing(item)}
            />
          ))}
        </ul>
      )}

      {editing && (
        <SupplementSheet
          item={editing === 'new' ? undefined : editing}
          profile={profile}
          run={run}
          onClose={() => setEditing(undefined)}
        />
      )}
      {editingBudget && <BudgetSheet profile={profile} run={run} onClose={() => setEditingBudget(false)} />}
    </div>
  );
}
