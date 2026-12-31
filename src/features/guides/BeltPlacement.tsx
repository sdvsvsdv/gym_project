import { FlaskConical } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { exercisePath } from '../../app/navigation.ts';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import { BIG3_LABELS } from '../../config/profileOptions.ts';
import type { Big3Family } from '../../db/types.ts';
import { isolateLatin } from '../../utils/text.ts';
import { OPEN_LAB } from '../tweaks/components/TweaksLabSection.tsx';
import { BELT_ADVICE, BELT_LIFTS } from './visual/beltLifts.ts';

const BeltPlacementSvg = lazy(async () => ({
  default: (await import('./visual/BeltPlacementSvg.tsx')).BeltPlacementSvg,
}));

/** Where the belt goes, how tight and how to brace: one lift at a time. */
export function BeltPlacement({ lift, onLift }: { lift: Big3Family; onLift: (lift: Big3Family) => void }) {
  const advice = BELT_ADVICE[lift];
  const rows = [
    ['المكان', advice.placementAr],
    ['الشدة', advice.tightnessAr],
    ['النفس', advice.bracingAr],
    ['خد بالك', advice.watchOutAr],
  ] as const;

  return (
    <section aria-labelledby="belt-lift-title" className="space-y-3">
      <h3 id="belt-lift-title" className="font-semibold">
        مكانه في كل تمرينة
      </h3>
      <div role="group" aria-label="التمرينة" className="grid grid-cols-3 gap-2">
        {BELT_LIFTS.map((option) => (
          <ChoiceChip key={option} selected={lift === option} onClick={() => onLift(option)} className="rounded-xl px-1 text-sm">
            {BIG3_LABELS[option]}
          </ChoiceChip>
        ))}
      </div>
      <div className="rounded-xl bg-canvas p-2">
        <Suspense fallback={<div className="aspect-[340/320]" />}>
          <BeltPlacementSvg lift={lift} label={`مكان الحزام في ${BIG3_LABELS[lift]}: ${advice.placementAr}`} />
        </Suspense>
      </div>
      <dl className="space-y-2">
        {rows.map(([term, text]) => (
          <div key={term} className="grid grid-cols-[4rem_1fr] gap-2 leading-relaxed">
            <dt className="text-ink-muted">{term}</dt>
            <dd className="min-w-0">{isolateLatin(text)}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-xl bg-surface-raised p-3">
        <p className="leading-relaxed">
          المكان المثالي بيفرق كام سم حسب طول جذعك — جرّب وسجّل الأنسب ليك في معمل التريكات.
        </p>
        <Link
          to={exercisePath(advice.exerciseId)}
          state={OPEN_LAB}
          className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-accent/50 px-3 font-semibold text-accent active:bg-accent/10"
        >
          <FlaskConical aria-hidden className="size-5" />
          <span>افتح معمل {isolateLatin(BIG3_LABELS[lift])}</span>
        </Link>
      </div>
    </section>
  );
}
