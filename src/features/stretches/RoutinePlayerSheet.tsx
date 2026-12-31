import { Check, ChevronDown, CircleCheck, Pause, Play } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Sheet } from '../../components/Sheet.tsx';
import type { StretchRoutine } from '../../db/types.ts';
import { estimateMinutes, minutesLabel, parseDose, SWITCH_SEC, type Side } from '../../engine/routineSteps.ts';
import { routineKind, type RoutineKind } from '../../engine/warmupEngine.ts';
import { clockText } from '../workout/format.ts';
import { alertLifter, unlockSound } from '../workout/restTimer.ts';
import { useWakeLock } from '../workout/useWakeLock.ts';
import { useWorkouts } from '../workout/workoutStore.ts';
import { useStretchVisuals } from './stretchVisuals.ts';

const SIDE_LABELS: Record<Side, string> = { right: 'جنب يمين', left: 'جنب شمال' };

const FINISHED: Record<RoutineKind, { title: string; note: string }> = {
  dynamic: { title: 'خلصت التسخين — جاهز تشيل!', note: 'ابدأ أول تمرينة بمجموعات التسخين المتدرجة.' },
  static: { title: 'عاش! الاستريتش خلص، اشرب ميّة وريّح', note: 'الأكل والنوم النهارده هيكمّلوا الباقي.' },
  snack: { title: 'عاش! خلصت الموبيلتي', note: 'كررها كذا مرة في الأسبوع وهتحس بالفرق.' },
};

const SAFETY: Record<RoutineKind, string> = {
  dynamic: 'حركة مستمرة من غير وقوف طويل في وضع واحد. أي وجع حاد: وقف.',
  static: 'شد خفيف مريح ونفس هادي. لو حسيت بوجع حاد أو تنميل: وقف.',
  snack: 'على قد المدى المريح. لو حسيت بوجع حاد أو تنميل: وقف.',
};

const primary =
  'flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-lg font-bold text-on-accent active:opacity-80';
/** Keeps the main buttons in reach however long the drawing and the cue are. */
const actions = 'sticky bottom-0 z-10 -mx-4 space-y-2 bg-surface px-4 py-2';
const secondary =
  'min-h-12 flex-1 rounded-xl border border-line px-3 font-semibold active:bg-surface-raised disabled:opacity-40';
/** The same buttons side by side during a step, which leaves more of a small screen to the drawing. */
const stepPrimary =
  'flex min-h-13 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-2 font-bold text-on-accent active:opacity-80';
const stepSecondary =
  'min-h-13 shrink-0 rounded-xl border border-line px-3 text-sm font-semibold active:bg-surface-raised disabled:opacity-40';

interface RoutinePlayerSheetProps {
  routine: StretchRoutine;
  /** Shown above the drill list until the routine starts. */
  intro?: ReactNode;
  /** Adds a way out next to the start button. */
  skipLabel?: string;
  onFinished?: () => void;
  onClose: () => void;
}

/** A routine from its overview, through each drill, to the end. */
export function RoutinePlayerSheet({ routine, onClose, ...rest }: RoutinePlayerSheetProps) {
  useWakeLock(true);
  return (
    <Sheet title={routine.titleAr} onClose={onClose}>
      {/* A different routine starts over, inside the same open sheet. */}
      {(close) => <Player key={routine.id} routine={routine} close={close} {...rest} />}
    </Sheet>
  );
}

type PlayerProps = Omit<RoutinePlayerSheetProps, 'onClose'> & { close: () => void };

function Player({ routine, intro, skipLabel, onFinished, close }: PlayerProps) {
  const { drills } = routine;
  /** `undefined` on the overview, `drills.length` at the end. */
  const [index, setIndex] = useState<number>();
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const kind = routineKind(routine);
  /** The step whose drawing is open on the overview. */
  const [preview, setPreview] = useState<number>();
  const visuals = useStretchVisuals();

  const move = (to: number) => {
    setIndex(to);
    if (to >= drills.length) onFinished?.();
  };

  if (index === undefined) {
    return (
      <div className="space-y-4">
        {intro}
        <p className="text-sm text-ink-muted">
          {minutesLabel(estimateMinutes(drills))} تقريباً · {drills.length} خطوات
        </p>
        {visuals && <p className="text-sm text-ink-muted">اضغط على أي خطوة تشوف رسمتها قبل ما تبدأ.</p>}
        <ol className="space-y-1.5">
          {drills.map((drill, step) => (
            <DrillRow
              key={drill.nameAr}
              routineId={routine.id}
              drill={drill}
              open={preview === step}
              onToggle={() => setPreview(preview === step ? undefined : step)}
            />
          ))}
        </ol>
        <p className="text-sm leading-relaxed text-ink-muted">{SAFETY[kind]}</p>
        <div className={actions}>
          <button
            type="button"
            onClick={() => {
              unlockSound(); // Only a tap may allow the chime.
              move(0);
            }}
            className={primary}
          >
            <Play aria-hidden className="size-5 -scale-x-100" />
            يلا نبدأ
          </button>
          {skipLabel && (
            <button type="button" onClick={close} className={`${secondary} w-full`}>
              {skipLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  const drill = drills[index];
  if (!drill) {
    return (
      <div role="status" data-routine-finished className="space-y-4 py-2 text-center">
        <CircleCheck aria-hidden className="mx-auto size-14 text-accent" />
        <div>
          <p className="text-xl leading-snug font-bold">
            {done.size > 0 ? FINISHED[kind].title : 'عدّيت كل الخطوات المرة دي'}
          </p>
          <p className="mt-1 leading-relaxed text-ink-muted">
            {done.size > 0 ? FINISHED[kind].note : 'ولا يهمك، ارجعلها وقت ما تحب.'}
          </p>
          {done.size > 0 && done.size < drills.length && (
            <p className="mt-1 text-sm text-ink-muted">
              عملت {done.size} من {drills.length} خطوات.
            </p>
          )}
        </div>
        <button type="button" onClick={close} className={primary}>
          تمام
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p data-routine-progress className="mb-1.5 text-sm font-semibold text-ink-muted tabular-nums">
          {index + 1} من {drills.length}
        </p>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent" style={{ width: `${((index + 1) / drills.length) * 100}%` }} />
        </div>
      </div>
      <DrillStep
        key={index}
        routineId={routine.id}
        drill={drill}
        isFirst={index === 0}
        onBack={() => move(index - 1)}
        onSkip={() => {
          setDone((before) => new Set([...before].filter((step) => step !== index)));
          move(index + 1);
        }}
        onDone={() => {
          setDone((before) => new Set(before).add(index));
          move(index + 1);
        }}
      />
    </div>
  );
}

interface DrillRowProps {
  routineId: string;
  drill: StretchRoutine['drills'][number];
  open: boolean;
  onToggle: () => void;
}

/** One step on the overview. It opens its drawing in place. */
function DrillRow({ routineId, drill, open, onToggle }: DrillRowProps) {
  const visuals = useStretchVisuals();
  const guide = visuals?.guideFor(routineId, drill.nameAr);
  const name = (
    <>
      <span className="min-w-0 flex-1 font-medium wrap-anywhere">
        <bdi>{drill.nameAr}</bdi>
      </span>
      <span className="max-w-28 shrink-0 text-end text-sm text-ink-muted">{drill.durationOrReps}</span>
    </>
  );
  // Without a drawing, such as a step from another version of the app, the row is plain text.
  if (!visuals || !guide) return <li className="flex min-h-14 items-center gap-3">{name}</li>;
  return (
    <li className="overflow-hidden rounded-xl bg-surface-raised">
      <button
        type="button"
        data-drill-row
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center gap-2.5 px-2 py-1 text-start active:opacity-80"
      >
        <visuals.StretchFigure visualId={guide.visualId} thumbnail className="h-12 w-16 shrink-0 rounded-lg bg-surface" />
        {name}
        <ChevronDown aria-hidden className={`size-5 shrink-0 text-ink-muted ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="p-2 pt-1">
          <visuals.StepGuide guide={guide} name={drill.nameAr} />
        </div>
      )}
    </li>
  );
}

type Clock =
  | { state: 'idle' | 'finished'; phase: number }
  /** A deadline stays right when the browser slows timers down. */
  | { state: 'running'; phase: number; endsAt: number }
  | { state: 'paused'; phase: number; leftMs: number };

interface DrillStepProps {
  routineId: string;
  drill: StretchRoutine['drills'][number];
  isFirst: boolean;
  onBack: () => void;
  onSkip: () => void;
  onDone: () => void;
}

function DrillStep({ routineId, drill, isFirst, onBack, onSkip, onDone }: DrillStepProps) {
  const [{ timed, rounds, phases }] = useState(() => parseDose(drill.durationOrReps));
  const [clock, setClock] = useState<Clock>({ state: 'idle', phase: 0 });
  const [now, setNow] = useState(() => Date.now());
  const sound = useWorkouts(({ prefs }) => prefs.sound);
  const visuals = useStretchVisuals();
  const guide = visuals?.guideFor(routineId, drill.nameAr);
  const { side, round, seconds = 0 } = phases[clock.phase]!;

  useEffect(() => {
    if (clock.state !== 'running') return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time < clock.endsAt) return;
      alertLifter(sound);
      const next = clock.phase + 1;
      const following = phases[next];
      setClock(
        following
          ? { state: 'running', phase: next, endsAt: time + ((following.seconds ?? 0) + SWITCH_SEC) * 1000 }
          : { state: 'finished', phase: clock.phase },
      );
    };
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [clock, phases, sound]);

  const start = (ms: number) => {
    unlockSound();
    const time = Date.now();
    setNow(time);
    setClock({ state: 'running', phase: clock.phase, endsAt: time + ms });
  };

  const leftMs =
    clock.state === 'running' ? Math.max(0, clock.endsAt - now)
    : clock.state === 'paused' ? clock.leftMs
    : clock.state === 'finished' ? 0
    : seconds * 1000;
  /** Seconds before this phase starts, while the user changes sides. */
  const switching = Math.max(0, Math.ceil(leftMs / 1000) - seconds);

  return (
    <div data-drill className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-2xl leading-snug font-bold wrap-anywhere">
          <bdi>{drill.nameAr}</bdi>
        </h3>
        <p className="text-sm text-ink-muted">{drill.targetAr}</p>
        {!guide && <p className="pt-1 leading-relaxed">{drill.cueAr}</p>}
      </div>

      {visuals && guide && <visuals.StepGuide guide={guide} name={drill.nameAr} tip={drill.cueAr} />}

      <div className={actions}>
        <div className="flex min-h-16 items-center justify-between gap-3 rounded-2xl bg-surface-raised px-4 py-1.5">
          {timed ? (
            <>
              <div className="min-w-0">
                {(side || rounds > 1) && (
                  <p aria-live="polite" data-side className="font-semibold text-accent">
                    {[side && SIDE_LABELS[side], rounds > 1 && `جولة ${round} من ${rounds}`].filter(Boolean).join(' · ')}
                  </p>
                )}
                <p className="text-sm text-ink-muted">
                  {clock.state === 'finished'
                    ? 'تمام، خلصت الخطوة دي.'
                    : switching > 0
                      ? `ظبّط وضعك، هنبدأ بعد ${switching}`
                      : clock.state === 'paused'
                        ? 'واقف مؤقتاً'
                        : drill.durationOrReps}
                </p>
              </div>
              <bdi dir="ltr" role="timer" className="shrink-0 text-4xl leading-tight font-bold tabular-nums">
                {clockText(Math.min(seconds, Math.ceil(leftMs / 1000)) * 1000)}
              </bdi>
            </>
          ) : (
            <>
              <p className="text-xl leading-snug font-bold">{drill.durationOrReps}</p>
              {side && <p className="text-sm text-ink-muted">يمين، وبعده شمال.</p>}
            </>
          )}
        </div>
        <div className="flex gap-2">
          {!timed || clock.state === 'finished' ? (
            <button type="button" onClick={onDone} className={stepPrimary}>
              <Check aria-hidden className="size-5" />
              {timed ? 'اللي بعده' : 'عملتها، اللي بعده'}
            </button>
          ) : clock.state === 'running' ? (
            <button
              type="button"
              onClick={() =>
                setClock({ state: 'paused', phase: clock.phase, leftMs: Math.max(0, clock.endsAt - Date.now()) })
              }
              className={stepPrimary}
            >
              <Pause aria-hidden className="size-5" />
              إيقاف مؤقت
            </button>
          ) : (
            <button type="button" onClick={() => start(clock.state === 'idle' ? leftMs + SWITCH_SEC * 1000 : leftMs)} className={stepPrimary}>
              <Play aria-hidden className="size-5 -scale-x-100" />
              {clock.state === 'paused' ? 'كمّل' : 'ابدأ'}
            </button>
          )}
          <button type="button" disabled={isFirst} onClick={onBack} className={stepSecondary}>
            السابق
          </button>
          <button type="button" onClick={onSkip} className={stepSecondary}>
            تخطي
          </button>
        </div>
      </div>
    </div>
  );
}
