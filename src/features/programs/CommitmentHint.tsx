import { CalendarRange, ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PROGRAMS_PATH } from '../../app/navigation.ts';
import { programWeek } from '../../engine/slotLoads.ts';
import { useToday } from '../../utils/useToday.ts';
import { useActiveProgram } from './activeProgram.ts';

/** One line about the agreed weeks. Nothing without an agreement. */
export function CommitmentHint() {
  const today = useToday();
  const program = useActiveProgram();
  if (!program?.commitmentWeeks) return null;
  const agreed = program.commitmentWeeks;
  // `currentWeek` only shifts the cycle of the waves, never the agreement.
  const week = programWeek({ ...program, currentWeek: 1 }, today);
  return (
    <Link
      to={PROGRAMS_PATH}
      data-commitment-hint
      className="flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2 text-sm active:bg-surface-raised"
    >
      <CalendarRange aria-hidden className="size-5 shrink-0 text-accent" />
      <span className="min-w-0 flex-1 truncate tabular-nums">
        {week > agreed ? 'خلصت المدة اللي اتفقت عليها' : `الأسبوع ${week} من ${agreed}`} · <bdi dir="rtl">{program.name}</bdi>
      </span>
      <ChevronLeft aria-hidden className="size-4 shrink-0 text-ink-muted" />
    </Link>
  );
}
