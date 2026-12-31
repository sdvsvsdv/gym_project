import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { TextField } from '../../components/fields.tsx';
import { ConfirmSheet, Sheet } from '../../components/Sheet.tsx';
import type { FoodRule, SupplementItem, SupplementSlot } from '../../db/types.ts';
import { DEFAULT_WEEKLY_SERVINGS, type NutritionProfile } from '../../engine/nutritionEngine.ts';
import { priceSourceOf } from '../../engine/priceSync.ts';
import { ownTimeOf, SLOT_LABELS, SUPPLEMENT_SLOTS, timingOf } from '../../engine/supplementSchedule.ts';
import { toISODate } from '../../utils/dates.ts';
import { parseNumber } from '../../utils/numbers.ts';
import { CURRENCY_LABELS, FOOD_LABELS, marketHint } from './labels.ts';
import { deleteSupplement, saveSupplement } from './nutritionStore.ts';
import { OUTLINE_BUTTON, PRIMARY_BUTTON, TimeField, type Run } from './parts.tsx';
import { resetPrice } from './priceSyncStore.ts';

interface SupplementSheetProps {
  /** Missing: a new custom supplement. */
  item?: SupplementItem;
  profile: NutritionProfile;
  run: Run;
  onClose: () => void;
}

type Field = 'name' | 'price' | 'servings' | 'weekly' | 'caffeine';

const FOOD_RULES: readonly FoodRule[] = ['with_fat', 'with_food', 'empty_stomach', 'any'];

const show = (value: number | undefined) => (value === undefined ? '' : String(value));

function newSupplement(): SupplementItem {
  return {
    id: `custom_${crypto.randomUUID()}`,
    nameEn: '',
    nameAr: '',
    category: 'experimental',
    doseText: '',
    timingAr: '',
    monthlyCostEst: 0,
    evidenceGrade: 'weak', // Nobody has checked it yet. The card says so instead of showing a grade.
    roiScore: 0,
    roiVerdict: 'situational',
    reasonAr: '',
    isActiveInStack: true,
    isCustom: true,
  };
}

/** Price, dose and timing of any supplement, and everything about a custom one. */
export function SupplementSheet({ item, profile, run, onClose }: SupplementSheetProps) {
  const [base] = useState(() => item ?? newSupplement());
  // A price in the other currency stays stored as it is: the field starts empty instead.
  const samePrice = base.priceCurrency === undefined || base.priceCurrency === profile.currency;
  const [draft, setDraft] = useState({
    name: base.nameAr,
    dose: base.doseText,
    timing: base.timingAr,
    price: samePrice ? show(base.packPrice) : '',
    servings: show(base.packServings),
    weekly: show(base.weeklyServings ?? DEFAULT_WEEKLY_SERVINGS),
    caffeine: show(base.caffeineMg),
    time: ownTimeOf(base) ?? '',
    // Missing until chosen, so a new supplement with caffeine still lands before training.
    slot: base.scheduleSlot as SupplementSlot | undefined,
    food: base.foodRule as FoodRule | undefined,
    reason: base.reasonAr,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [confirming, setConfirming] = useState(false);
  const timing = timingOf({
    ...base,
    scheduleSlot: draft.slot,
    foodRule: draft.food,
    caffeineMg: parseNumber(draft.caffeine),
  });
  const isUserPrice = item !== undefined && priceSourceOf(base) === 'user';
  const hint = marketHint(base);
  const update = (changes: Partial<typeof draft>) => setDraft({ ...draft, ...changes });

  const save = async (close: () => void) => {
    const problems: typeof errors = {};
    /** Empty is fine. Anything typed must be a number in range. */
    const read = (field: Exclude<Field, 'name'>, min: number, max: number) => {
      if (draft[field].trim() === '') return undefined;
      const value = parseNumber(draft[field]);
      if (value === undefined || value < min || value > max) {
        problems[field] = `اكتب رقم من ${min} لـ ${max.toLocaleString('en-US')}.`;
      }
      return value;
    };
    const price = read('price', 0, 1_000_000);
    const servings = read('servings', 1, 1000);
    const weekly = read('weekly', 1, 70);
    const caffeine = read('caffeine', 0, 1000);
    if (base.isCustom && draft.name.trim() === '') problems.name = 'اكتب اسم المكمل.';
    if (price && servings === undefined && !problems.servings) {
      problems.servings = 'اكتب العلبة فيها كام جرعة عشان نحسب تكلفة الشهر.';
    }
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    const {
      packPrice,
      priceCurrency,
      isPriceEstimate: _estimate,
      priceSource: _source,
      priceUpdatedAt,
      marketPriceNoteAr,
      caffeineMg: _caffeine,
      reminderTime: _reminder,
      customTime: _time,
      ...rest
    } = base;
    const priceTouched = !samePrice || price !== packPrice || servings !== base.packServings;
    const keepsOtherCurrency = !samePrice && !price;
    // A price typed here is the user's own from now on, and no feed may replace it.
    const source = priceTouched && !keepsOtherCurrency ? 'user' : priceSourceOf(base);
    const saved = await run(
      () =>
        saveSupplement(
          {
            ...rest,
            nameAr: base.isCustom ? draft.name.trim() : base.nameAr,
            doseText: draft.dose.trim(),
            timingAr: draft.timing.trim(),
            reasonAr: base.isCustom ? draft.reason.trim() : base.reasonAr,
            monthlyCostEst: 0,
            packServings: servings,
            weeklyServings: weekly ?? DEFAULT_WEEKLY_SERVINGS,
            ...(keepsOtherCurrency
              ? { packPrice, priceCurrency }
              : price
                ? { packPrice: price, priceCurrency: profile.currency }
                : {}),
            priceSource: source,
            isPriceEstimate: source === 'estimate',
            ...(!priceTouched || keepsOtherCurrency
              ? { priceUpdatedAt, marketPriceNoteAr }
              : { priceUpdatedAt: toISODate(new Date()) }),
            ...(caffeine ? { caffeineMg: caffeine } : {}),
            ...(draft.time ? { customTime: draft.time } : {}),
            ...(draft.slot ? { scheduleSlot: draft.slot } : {}),
            ...(draft.food ? { foodRule: draft.food } : {}),
            // The user's own words replace the built-in tip in the timeline too.
            ...(draft.timing.trim() !== base.timingAr ? { timingTipAr: draft.timing.trim() } : {}),
          },
          profile,
        ),
      item ? 'اتحفظ التعديل.' : 'المكمل اتضاف لمكملاتك.',
    );
    if (saved) close();
  };

  return (
    <Sheet title={item ? base.nameAr : 'مكمل جديد'} onClose={onClose}>
      {(close) => (
        <div className="space-y-4">
          {base.isCustom && (
            <>
              <TextField
                label="اسم المكمل"
                value={draft.name}
                onChange={(name) => update({ name })}
                error={errors.name}
                maxLength={60}
              />
              <TextField
                label="بتاخده ليه؟ (اختياري)"
                value={draft.reason}
                onChange={(reason) => update({ reason })}
                maxLength={120}
              />
            </>
          )}
          <div className="grid grid-cols-2 items-start gap-3">
            <TextField
              label="سعر العلبة"
              value={draft.price}
              onChange={(price) => update({ price })}
              error={errors.price}
              unit={CURRENCY_LABELS[profile.currency]}
            />
            <TextField
              label="جرعات العلبة"
              value={draft.servings}
              onChange={(servings) => update({ servings })}
              error={errors.servings}
              unit="جرعة"
            />
            <TextField
              label="بتاخده كام مرة"
              value={draft.weekly}
              onChange={(weekly) => update({ weekly })}
              error={errors.weekly}
              unit="في الأسبوع"
            />
            <TextField
              label="كافيين الجرعة"
              value={draft.caffeine}
              onChange={(caffeine) => update({ caffeine })}
              error={errors.caffeine}
              unit="mg"
            />
          </div>
          {!samePrice && (
            <p className="text-sm leading-relaxed text-ink-muted">
              السعر المحفوظ بالـ{CURRENCY_LABELS[base.priceCurrency!]} ومش بنحوّل عملات. اكتب السعر اللي بتشتري بيه بالـ
              {CURRENCY_LABELS[profile.currency]}.
            </p>
          )}
          {samePrice && priceSourceOf(base) === 'estimate' && (
            <p className="text-sm leading-relaxed text-ink-muted">السعر ده تقديري. عدّله حسب سعر السوق عندك.</p>
          )}
          {isUserPrice && (hint || !base.isCustom) && (
            <div className="space-y-2" data-user-price>
              <p className="text-sm leading-relaxed text-ink-muted">
                ده سعرك إنت، ومش هيتغيّر لوحده.{hint && ` ${hint}.`}
              </p>
              <button
                type="button"
                onClick={() =>
                  void run(
                    () => resetPrice(base.id),
                    base.marketQuote ? 'رجع لمتوسط السوق، وهيتحدّث لوحده.' : 'رجع للتقدير المبدئي لحد ما أسعار السوق تتوصل.',
                  ).then((done) => {
                    if (done) close();
                  })
                }
                className={`${OUTLINE_BUTTON} w-full`}
              >
                <RotateCcw aria-hidden className="size-4" />
                {base.marketQuote ? 'ارجع لمتوسط السوق' : 'ارجع للتقدير المبدئي'}
              </button>
            </div>
          )}
          <div role="group" aria-label="وقت المكمل">
            <p className="mb-1.5 font-medium">وقت المكمل</p>
            <div className="grid grid-cols-2 gap-2">
              {SUPPLEMENT_SLOTS.map((slot) => (
                <ChoiceChip
                  key={slot}
                  selected={timing.slot === slot}
                  onClick={() => update({ slot })}
                  className="rounded-xl px-2 text-sm"
                >
                  {SLOT_LABELS[slot]}
                </ChoiceChip>
              ))}
            </div>
          </div>
          <TimeField
            label="ساعة مخصصة (اختياري، بدل ساعة الفترة)"
            value={draft.time}
            onChange={(time) => update({ time })}
          />
          <div role="group" aria-label="طريقة الأكل">
            <p className="mb-1.5 font-medium">طريقة الأكل</p>
            <div className="grid grid-cols-2 gap-2">
              {FOOD_RULES.map((food) => (
                <ChoiceChip
                  key={food}
                  selected={timing.foodRule === food}
                  onClick={() => update({ food })}
                  className="rounded-xl px-2 text-sm"
                >
                  {FOOD_LABELS[food]}
                </ChoiceChip>
              ))}
            </div>
          </div>
          <TextField label="الجرعة" value={draft.dose} onChange={(dose) => update({ dose })} maxLength={80} />
          <TextField label="ملاحظة الميعاد" value={draft.timing} onChange={(timing) => update({ timing })} maxLength={120} />
          <button type="button" onClick={() => void save(close)} className={PRIMARY_BUTTON}>
            احفظ
          </button>
          {item?.isCustom && (
            <button type="button" onClick={() => setConfirming(true)} className={`${OUTLINE_BUTTON} w-full`}>
              <Trash2 aria-hidden className="size-4" />
              امسح المكمل ده
            </button>
          )}
          {confirming && (
            <ConfirmSheet
              title="تمسح المكمل ده؟"
              confirmLabel="امسحه"
              cancelLabel="سيبه"
              onConfirm={() =>
                void run(() => deleteSupplement(base.id), 'المكمل اتمسح.').then((deleted) => {
                  if (deleted) close();
                })
              }
              onClose={() => setConfirming(false)}
            >
              هيتمسح هو وكل الجرعات اللي سجلتها منه. لو عايز توقفه بس، شيله من مكملاتك.
            </ConfirmSheet>
          )}
        </div>
      )}
    </Sheet>
  );
}
