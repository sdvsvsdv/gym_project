import { Check, Circle, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import { ConfirmSheet } from '../../../components/Sheet.tsx';
import { useProfile } from '../../../db/profileStore.ts';
import type { Exercise, TweakExperiment } from '../../../db/types.ts';
import {
  newestFirst,
  nextKnobAfter,
  testedValue,
  type KnobState,
  type LastTested,
} from '../../../engine/tweakQueue.ts';
import { formatDay } from '../../../utils/dates.ts';
import {
  deleteExperiment,
  setSweetSpot,
  skipKnob,
  unskipKnob,
  useSweetSpots,
  useTweakQueue,
  useTweaks,
} from '../tweakStore.ts';
import { ExperimentCard } from './ExperimentCard.tsx';
import { SweetSpotNote } from './SweetSpotNote.tsx';
import { TweakLogSheet, type TweakLogRequest } from './TweakLogSheet.tsx';

const mainButton = 'min-h-12 w-full rounded-xl bg-accent px-3 font-semibold text-on-accent active:opacity-80';
const outlineButton = 'min-h-12 w-full rounded-xl border border-line px-3 font-semibold active:bg-surface-raised';

export const lastTestedText = ({ entries }: LastTested) =>
  entries.map(({ labelAr, comfortScore }) => `${labelAr} (${comfortScore} من 5)`).join('، ');

function Headline({ state, isActive }: { state: KnobState; isActive: boolean }) {
  const { knob, status, tried, remaining, sweetSpot } = state;
  const name = <strong className="font-bold">{knob.labelAr}</strong>;
  if (status === 'locked' && sweetSpot) {
    const label = tried.find(({ value }) => value === testedValue(sweetSpot))?.labelAr;
    return (
      <>
        ثبّت {name} على <bdi className="font-bold text-accent">{label}</bdi>
      </>
    );
  }
  if (status === 'done') return <>خلّصت كل أشكال {name}. قارن بينهم وثبّت اللي ريّحك.</>;
  if (status === 'skipped') return <>عدّيت {name} ومش في الطابور دلوقتي.</>;
  return (
    <>
      {isActive ? 'النهارده بنجرب' : 'تقدر تجرب'}: {name} — فاضل {remaining.length} من {knob.options.length} أشكال
    </>
  );
}

/** Test queue of one exercise: what to try now, what was tried, and what won. */
export function TweaksLab({ exercise }: { exercise: Exercise }) {
  const status = useTweaks((state) => state.status);
  const queue = useTweakQueue(exercise);
  const sweetSpots = useSweetSpots(exercise.id);
  const unit = useProfile((state) => state.profile?.unit ?? 'kg');
  /** Knob the user opened by hand. Without one the lab follows the queue. */
  const [openedKey, setOpenedKey] = useState<string>();
  const [request, setRequest] = useState<TweakLogRequest>();
  const [deleting, setDeleting] = useState<TweakExperiment>();
  const [failed, setFailed] = useState(false);

  if (status === 'loading') return null;
  const { active, awaitingChoice } = queue;
  const shown = queue.knobs.find(({ knob }) => knob.key === openedKey) ?? active ?? queue.knobs[0]!;
  const { knob, tried, best, lastTested } = shown;
  const next = nextKnobAfter(queue, knob.key);
  const rows = tried.flatMap(({ experiments }) => experiments).sort(newestFirst);
  const bestRow = best && rows.find((row) => testedValue(row) === best.value);
  const canSave = status === 'ready';

  const run = async (write: Promise<boolean>) => {
    const saved = await write;
    setFailed(!saved);
    return saved;
  };
  const skip = async () => {
    if (await run(skipKnob(exercise.id, knob.key))) setOpenedKey(undefined);
  };
  const lock = async (experiment: TweakExperiment, isSweetSpot: boolean) => {
    // Locking ends the knob. It stays on screen until the user moves on.
    if (await run(setSweetSpot(experiment, isSweetSpot))) setOpenedKey(knob.key);
  };
  // After a test in the queue's own knob the lab keeps following the queue, which is what moves it on.
  const showSaved = ({ changedVariable, isSweetSpot }: TweakExperiment) =>
    setOpenedKey(!isSweetSpot && changedVariable === active?.knob.key ? undefined : changedVariable);

  return (
    <div data-tweaks-lab className="space-y-3">
      <SweetSpotNote exercise={exercise} snapshot={sweetSpots} />

      <div role="group" aria-label="المتغيرات" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {queue.knobs.map(({ knob: option, status: knobStatus }) => (
          <ChoiceChip
            key={option.key}
            selected={option.key === knob.key}
            onClick={() => setOpenedKey(option.key)}
            className="shrink-0 rounded-xl px-3 text-sm whitespace-nowrap"
          >
            {option.labelAr}
            {(knobStatus === 'locked' || knobStatus === 'done') && ' ✓'}
          </ChoiceChip>
        ))}
      </div>

      <section
        aria-label={knob.labelAr}
        data-knob={knob.key}
        data-status={shown.status}
        className="space-y-3 rounded-2xl border border-accent/40 bg-accent/5 p-4"
      >
        {awaitingChoice && awaitingChoice !== shown && (
          <button
            type="button"
            data-awaiting-choice
            onClick={() => setOpenedKey(awaitingChoice.knob.key)}
            className="min-h-11 w-full rounded-xl bg-surface-raised px-3 py-2 text-start text-sm leading-relaxed"
          >
            خلّصت «{awaitingChoice.knob.labelAr}» ✓ <span className="font-semibold underline">قارن وثبّت الأحسن</span>
          </button>
        )}
        <p data-headline className="flex gap-2.5 text-lg leading-relaxed">
          <FlaskConical aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
          <span className="min-w-0">
            <Headline state={shown} isActive={shown === active} />
          </span>
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">{knob.effectAr}</p>

        <ul className="flex flex-wrap gap-2">
          {[...knob.options, ...tried.filter(({ value }) => !knob.options.some((option) => option.value === value))].map(
            ({ value, labelAr }) => {
              const isTried = tried.some((entry) => entry.value === value);
              const Icon = isTried ? Check : Circle;
              return (
                <li key={value} className="max-w-full">
                  <button
                    type="button"
                    data-option={value}
                    data-tried={isTried}
                    disabled={!canSave}
                    onClick={() => setRequest({ knobKey: knob.key, value })}
                    className={`flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-start text-sm font-medium wrap-anywhere active:bg-surface-raised ${
                      isTried ? 'border-line text-ink-muted' : 'border-accent/60 bg-surface'
                    }`}
                  >
                    <Icon aria-hidden className={`size-4 shrink-0 ${isTried ? 'text-accent' : 'text-ink-muted'}`} />
                    <bdi>{labelAr}</bdi>
                    <span className="sr-only">{isTried ? 'اتجرّب' : 'لسه'}</span>
                    {value === knob.baseline && tried.length === 0 && (
                      <span className="text-xs text-accent">ابدأ بده</span>
                    )}
                  </button>
                </li>
              );
            },
          )}
        </ul>

        <div className="space-y-1 text-sm leading-relaxed empty:hidden">
          {lastTested && (
            <p data-last-tested>
              <span className="text-ink-muted">آخر مرة جربنا ({formatDay(lastTested.date)}):</span>{' '}
              {lastTestedText(lastTested)}
            </p>
          )}
          {best && (
            <p data-best>
              <span className="text-ink-muted">أفضل تجربة لحد دلوقتي:</span>{' '}
              <bdi className="font-semibold">{best.labelAr}</bdi>
              {best.readyToLock && shown.status !== 'locked' && ' — ريّحتك أكتر من مرة، تقدر تثبّتها.'}
            </p>
          )}
          {next && (
            <p data-next>
              <span className="text-ink-muted">اللي بعد كده:</span> {next.knob.labelAr}
            </p>
          )}
          {!active && <p>خلّصت طابور التمرينة دي كله. تقدر تعيد أي تجربة وقت ما تحب.</p>}
        </div>

        {canSave ? (
          <div className="space-y-2">
            {shown.status === 'skipped' ? (
              <button type="button" onClick={() => void run(unskipKnob(exercise.id, knob.key))} className={mainButton}>
                رجّعه للطابور
              </button>
            ) : shown.status === 'pending' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const first = shown.remaining.find(({ value }) => value === knob.baseline) ?? shown.remaining[0];
                    setRequest({ knobKey: knob.key, ...(first && { value: first.value }) });
                  }}
                  className={mainButton}
                >
                  جرّب شكل دلوقتي
                </button>
                <button type="button" onClick={() => void skip()} className={outlineButton}>
                  عدّي للمتغير اللي بعده
                </button>
              </>
            ) : (
              next && (
                <button type="button" onClick={() => setOpenedKey(undefined)} className={mainButton}>
                  كمّل للمتغير اللي بعده
                </button>
              )
            )}
          </div>
        ) : (
          <p className="text-sm leading-relaxed">المتصفح مانع حفظ البيانات، فمش هينفع تسجل تجارب.</p>
        )}
        {failed && (
          <p role="alert" className="font-medium">
            آخر حاجة عملتها ماتحفظتش. جرّب تاني.
          </p>
        )}
      </section>

      {rows.length > 0 && (
        <div>
          <h4 className="mb-2 font-semibold">قارن تجارب {knob.labelAr}</h4>
          <ul className="space-y-2">
            {rows.map((experiment) => (
              <ExperimentCard
                key={experiment.id}
                exercise={exercise}
                experiment={experiment}
                unit={unit}
                isBest={experiment === bestRow}
                onLock={(isSweetSpot) => void lock(experiment, isSweetSpot)}
                onEdit={() => setRequest({ editing: experiment })}
                onDelete={() => setDeleting(experiment)}
              />
            ))}
          </ul>
        </div>
      )}

      {request && (
        <TweakLogSheet
          exercise={exercise}
          queue={queue}
          request={request}
          onSaved={showSaved}
          onClose={() => setRequest(undefined)}
        />
      )}
      {deleting && (
        <ConfirmSheet
          title="تمسح التجربة دي؟"
          confirmLabel="امسحها"
          cancelLabel="سيبها"
          onConfirm={() => void run(deleteExperiment(deleting))}
          onClose={() => setDeleting(undefined)}
        >
          الشكل ده هيرجع للطابور لو ماجربتهوش غير المرة دي، والتجربة مش هترجع غير من نسخة احتياطية.
        </ConfirmSheet>
      )}
    </div>
  );
}
