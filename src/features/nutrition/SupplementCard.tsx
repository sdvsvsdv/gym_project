import { Check, ChevronDown, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import type { SupplementItem, UserProfile } from '../../db/types.ts';
import type { SupplementRoi } from '../../engine/nutritionEngine.ts';
import { SLOT_LABELS, timingOf } from '../../engine/supplementSchedule.ts';
import { isolateLatin } from '../../utils/text.ts';
import {
  amount,
  CURRENCY_LABELS,
  evidenceLabel,
  FOOD_LABELS,
  goalNote,
  marketHint,
  money,
  priceBadge,
  VERDICT_LABELS,
  VERDICT_STYLES,
} from './labels.ts';
import { Badge, OUTLINE_BUTTON } from './parts.tsx';

interface SupplementCardProps {
  item: SupplementItem;
  roi: SupplementRoi;
  currency: UserProfile['currency'];
  onToggleStack: () => void;
  onEdit: () => void;
}

function Detail({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="leading-relaxed text-ink-muted">{isolateLatin(children)}</dd>
    </div>
  );
}

export function SupplementCard({ item, roi, currency, onToggleStack, onEdit }: SupplementCardProps) {
  const [open, setOpen] = useState(false);
  const inStack = item.isActiveInStack;
  const badge = priceBadge(item);
  const hint = marketHint(item);
  const { slot, foodRule } = timingOf(item);
  return (
    <li
      data-supplement={item.id}
      data-score={roi.score}
      data-verdict={roi.verdict}
      className={`rounded-2xl border bg-surface p-4 ${inStack ? 'border-accent/50' : 'border-line'}`}
    >
      <h3 className="text-lg leading-snug font-bold wrap-anywhere">{isolateLatin(item.nameAr)}</h3>
      {item.nameEn && item.nameEn !== item.nameAr && (
        <bdi dir="ltr" className="block text-end text-sm text-ink-muted wrap-anywhere">
          {item.nameEn}
        </bdi>
      )}
      <p className="mt-2 flex flex-wrap gap-1.5">
        <Badge className={VERDICT_STYLES[roi.verdict]}>{VERDICT_LABELS[roi.verdict]}</Badge>
        <Badge>{evidenceLabel(item)}</Badge>
      </p>
      <p className="mt-2 text-sm leading-relaxed" data-cost>
        {roi.monthlyCost === undefined ? (
          <span className="text-ink-muted">لسه من غير سعر بالـ{CURRENCY_LABELS[currency]}</span>
        ) : (
          <>
            <span className="font-bold tabular-nums">{money(roi.monthlyCost, currency)}</span> في الشهر
          </>
        )}
        <span className="text-ink-muted"> · {isolateLatin(goalNote(roi))}</span>
      </p>
      {badge && (
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted" data-price-source={badge.label}>
          <Badge className={badge.style}>{badge.label}</Badge>
          {item.marketPriceNoteAr && isolateLatin(item.marketPriceNoteAr)}
        </p>
      )}
      {hint && (
        <p className="mt-1 text-sm leading-relaxed text-ink-muted" data-market-hint>
          {hint}
        </p>
      )}
      {item.reasonAr && <p className="mt-1 leading-relaxed">{isolateLatin(item.reasonAr)}</p>}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mt-1 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent"
      >
        الجرعة والبديل والاحتياطات
        <ChevronDown aria-hidden className={`size-4 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <dl className="mb-3 space-y-2.5">
          {item.doseText && <Detail label="الجرعة">{item.doseText}</Detail>}
          <Detail label="فترة اليوم">{`${SLOT_LABELS[slot]} · ${FOOD_LABELS[foodRule]}`}</Detail>
          {item.timingAr && <Detail label="الميعاد">{item.timingAr}</Detail>}
          {item.caffeineMg && <Detail label="الكافيين في الجرعة">{amount(item.caffeineMg, 'mg')}</Detail>}
          {item.foodFirstAr && <Detail label="البديل من الأكل">{item.foodFirstAr}</Detail>}
          {item.notesAr && <Detail label="خد بالك">{item.notesAr}</Detail>}
          {item.cautionAr && (
            <div className="rounded-xl border border-caution/40 bg-caution/10 p-3">
              <dt className="text-sm font-semibold text-caution">احتياطات</dt>
              <dd className="leading-relaxed">{isolateLatin(item.cautionAr)}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={inStack}
          onClick={onToggleStack}
          className={
            inStack
              ? `${OUTLINE_BUTTON} border-accent/50 text-accent`
              : 'flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-2 text-sm font-semibold text-on-accent active:opacity-80'
          }
        >
          {inStack ? <Check aria-hidden className="size-4 shrink-0" /> : <Plus aria-hidden className="size-4 shrink-0" />}
          {inStack ? 'في مكملاتي · شيل' : 'ضيف لـ مكملاتي'}
        </button>
        <button type="button" onClick={onEdit} className={OUTLINE_BUTTON}>
          <Pencil aria-hidden className="size-4 shrink-0" />
          السعر والميعاد
        </button>
      </div>
    </li>
  );
}
