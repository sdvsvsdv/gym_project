import { Play } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../components/ChoiceChip.tsx';
import type { StretchRoutine } from '../../db/types.ts';
import { estimateMinutes, minutesLabel } from '../../engine/routineSteps.ts';
import { fitsFocus, routineKind, type DayFocus, type RoutineKind } from '../../engine/warmupEngine.ts';
import { FOCUS_CHIPS } from './focusChips.ts';
import { RoutinePlayerSheet } from './RoutinePlayerSheet.tsx';
import { useStretches } from './stretchStore.ts';

const TABS: readonly { kind: RoutineKind; label: string; note: string }[] = [
  { kind: 'dynamic', label: 'تسخين ديناميكي', note: 'قبل الحديد: حركة بتصحّي المفاصل والعضلات من غير شد طويل.' },
  { kind: 'static', label: 'استريتشات بعد التمرين', note: 'بعد آخر مجموعة: شد ثابت ونفس هادي.' },
  { kind: 'snack', label: 'موبيلتي سريعة', note: 'دقايق قليلة في أي وقت، حتى في يوم الراحة.' },
];

function RoutineCard({ routine, onOpen }: { routine: StretchRoutine; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-routine={routine.id}
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start active:bg-surface-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold wrap-anywhere">{routine.titleAr}</span>
        <span className="block text-sm leading-relaxed text-ink-muted">
          {minutesLabel(estimateMinutes(routine.drills))} · {routine.drills.length} خطوات
        </span>
      </span>
      <Play aria-hidden className="size-6 shrink-0 -scale-x-100 text-accent" />
    </button>
  );
}

/** Every warm-up, cool-down and mobility snack, playable without starting a workout. */
export function StretchesPage() {
  const { status, routines } = useStretches();
  const [kind, setKind] = useState<RoutineKind>('dynamic');
  const [focus, setFocus] = useState<DayFocus>();
  const [open, setOpen] = useState<StretchRoutine>();
  const shown = routines.filter(
    (routine) => routineKind(routine) === kind && (kind === 'snack' || !focus || fitsFocus(routine, focus)),
  );

  return (
    <>
      <div role="group" aria-label="نوع الروتين" className="grid grid-cols-3 gap-2">
        {TABS.map((tab) => (
          <ChoiceChip
            key={tab.kind}
            selected={kind === tab.kind}
            onClick={() => setKind(tab.kind)}
            className="min-h-14 rounded-xl px-1.5 text-sm leading-snug"
          >
            {tab.label}
          </ChoiceChip>
        ))}
      </div>
      <p className="my-3 leading-relaxed text-ink-muted">{TABS.find((tab) => tab.kind === kind)?.note}</p>
      {kind !== 'snack' && (
        <div role="group" aria-label="يوم إيه؟" className="mb-3 flex flex-wrap gap-1.5">
          <ChoiceChip selected={!focus} onClick={() => setFocus(undefined)} className="rounded-full px-3 text-sm">
            الكل
          </ChoiceChip>
          {FOCUS_CHIPS.map(([value, label]) => (
            <ChoiceChip
              key={value}
              selected={focus === value}
              onClick={() => setFocus(focus === value ? undefined : value)}
              className="rounded-full px-3 text-sm"
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
      )}
      <ul className="space-y-2">
        {shown.map((routine) => (
          <li key={routine.id}>
            <RoutineCard routine={routine} onOpen={() => setOpen(routine)} />
          </li>
        ))}
      </ul>
      {status === 'unavailable' && (
        <p role="status" className="leading-relaxed">
          الروتينات لسه ماتحملتش. افتح النت مرة واحدة، وبعدها هتشتغل من غيره.
        </p>
      )}
      {open && <RoutinePlayerSheet routine={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
