import { CalendarCheck, ChevronLeft, MoonStar, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { programPath } from '../../app/navigation.ts';
import type { Exercise, ProgramDay, TrainingProgram } from '../../db/types.ts';
import { exercisesLabel, nextDayLine, outcomeLine } from '../../engine/coachRules.ts';
import { condenseDay, type TodaySchedule } from '../../engine/programSchedule.ts';
import { useToday } from '../../utils/useToday.ts';
import { SlotTarget } from './SlotTarget.tsx';

const SHOWN = 4;

const TITLES: Record<TodaySchedule['kind'], string> = {
  training: 'تمرينة اليوم من جدولك',
  done: 'خلصت تمرينة النهارده',
  rest: 'النهارده راحة حسب جدولك',
  missed: 'فوّت النهارده، ولا يهمك',
  empty: 'برنامجك لسه فاضي',
};

interface TodayPlanCardProps {
  program: TrainingProgram;
  schedule: TodaySchedule;
  exerciseMap: ReadonlyMap<string, Exercise>;
  /** Receives the day as it will be trained: already shortened when condensed. */
  onStart: (day: ProgramDay, isCondensed: boolean) => void;
}

function SlotList({ day, exerciseMap }: { day: ProgramDay; exerciseMap: TodayPlanCardProps['exerciseMap'] }) {
  return (
    <ul className="mt-2 space-y-1">
      {day.slots.slice(0, SHOWN).map((slot) => (
        <li key={slot.slotId} className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 wrap-anywhere">{exerciseMap.get(slot.exerciseId)?.nameAr ?? 'تمرينة ممسوحة'}</span>
          <span className="shrink-0 text-sm text-ink-muted">
            <SlotTarget short slot={slot} />
          </span>
        </li>
      ))}
      {day.slots.length > SHOWN && (
        <li className="text-sm text-ink-muted">و{exercisesLabel(day.slots.length - SHOWN)} كمان</li>
      )}
    </ul>
  );
}

/** What the active program asks for today, one tap away from starting it. */
export function TodayPlanCard({ program, schedule, exerciseMap, onStart }: TodayPlanCardProps) {
  const today = useToday();
  const { kind, day, isCondensed, trimmed, next } = schedule;
  const moved = kind === 'done' ? undefined : outcomeLine(schedule);
  const dropped = trimmed.filter((slot) => slot.dropped).length;
  const Icon = kind === 'training' || kind === 'done' ? CalendarCheck : MoonStar;

  /** The next day, as it would be trained on its own date. */
  const startNext = () => {
    if (next) onStart(next.isCondensed ? condenseDay(next.day, exerciseMap).day : next.day, next.isCondensed);
  };

  return (
    <section
      aria-labelledby="today-plan-title"
      data-plan={kind}
      className={`rounded-2xl border bg-surface p-4 ${day ? 'border-accent/60' : 'border-line'}`}
    >
      <div className="flex items-center gap-2">
        <Icon aria-hidden className={`size-5 shrink-0 ${day || kind === 'done' ? 'text-accent' : 'text-ink-muted'}`} />
        <h2 id="today-plan-title" className="min-w-0 flex-1 font-semibold">
          {TITLES[kind]}
        </h2>
        {isCondensed && (
          <span data-condensed className="shrink-0 rounded-full bg-caution/15 px-2.5 py-0.5 text-xs font-semibold text-caution">
            مختصرة
          </span>
        )}
      </div>

      {day && (
        <>
          <p className="mt-1 text-xl leading-snug font-bold wrap-anywhere">
            <bdi dir="rtl">{day.labelAr}</bdi>
          </p>
          {moved && (
            <p data-outcome className="mt-1 text-sm leading-relaxed text-ink-muted">
              {moved}
              {dropped > 0 && ` شلنا ${exercisesLabel(dropped)}.`}
            </p>
          )}
          <SlotList day={day} exerciseMap={exerciseMap} />
          <button
            type="button"
            onClick={() => onStart(day, isCondensed)}
            className="mt-3 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-accent px-4 text-lg font-bold text-on-accent active:opacity-80"
          >
            <Play aria-hidden className="size-6 -scale-x-100" />
            ابدأ تمرينة اليوم
          </button>
        </>
      )}

      {!day && next && (
        <>
          {moved && (
            <p data-outcome className="mt-1 leading-relaxed">
              {moved}
            </p>
          )}
          <p className="mt-1 leading-relaxed text-ink-muted">{nextDayLine(next, today)}</p>
          {kind === 'rest' && (
            <button
              type="button"
              onClick={startNext}
              className="mt-3 min-h-12 w-full rounded-xl border border-line px-3 font-semibold active:bg-surface-raised"
            >
              اتمرن اليوم الجاي بدري
            </button>
          )}
        </>
      )}

      <Link
        to={programPath(program.id)}
        className="mt-1 -mb-2 flex min-h-11 items-center gap-1 text-sm font-medium text-ink-muted"
      >
        <span className="min-w-0 truncate">
          <bdi dir="rtl">{program.name}</bdi>
        </span>
        <ChevronLeft aria-hidden className="size-4 shrink-0" />
      </Link>
    </section>
  );
}
