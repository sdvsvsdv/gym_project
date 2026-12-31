import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { editExercisePath, EXERCISES_PATH } from '../../app/navigation.ts';
import {
  CNS_LABELS,
  knobOptionLabel,
  MUSCLE_LABELS,
  PAIN_AREA_LABELS,
  PATTERN_LABELS,
} from '../../config/exerciseLabels.ts';
import { BIG3_LABELS, EQUIPMENT_LABELS } from '../../config/profileOptions.ts';
import { deleteCustomExercise, useExercises } from '../../db/exerciseStore.ts';
import type { Exercise } from '../../db/types.ts';
import { safeHttpUrl, siteName } from '../../utils/urls.ts';
import { TrainThisButton } from '../workout/components/TrainThisButton.tsx';
import { DeleteSheet } from './components/DeleteSheet.tsx';
import { ExerciseCard } from './components/ExerciseCard.tsx';
import { ExerciseVisual } from './components/ExerciseVisual.tsx';

const MUSCLE_ROLES = [
  { factor: 1, label: 'أساسية', number: '1.0', className: 'bg-accent text-on-accent' },
  { factor: 0.5, label: 'مساعدة', number: '0.5', className: 'bg-[#5f8a1c]/40 text-ink' },
  { factor: 0.25, label: 'تثبيت', number: '0.25', className: 'bg-surface-raised text-ink-muted' },
] as const;

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-lg font-bold">{title}</h3>
      {note && <p className="text-sm leading-relaxed text-ink-muted">{note}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return <li className="rounded-full bg-surface-raised px-3 py-1 text-sm">{children}</li>;
}

function Muscles({ exercise }: { exercise: Exercise }) {
  return (
    <dl className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      {MUSCLE_ROLES.map(({ factor, label, number, className }) => {
        const muscles = exercise.muscleWeights.filter((weight) => weight.factor === factor);
        if (muscles.length === 0) return null;
        return (
          <div key={factor} className="flex gap-3">
            <dt className="w-18 shrink-0 pt-1 text-sm text-ink-muted">
              {label} <span className="tabular-nums">{number}</span>
            </dt>
            <dd className="flex flex-1 flex-wrap gap-1.5">
              {muscles.map(({ muscle }) => (
                <span key={muscle} className={`rounded-full px-3 py-1 text-sm font-medium ${className}`}>
                  {MUSCLE_LABELS[muscle]}
                </span>
              ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function SwapList({ exercises }: { exercises: readonly Exercise[] }) {
  return (
    <ul className="space-y-2">
      {exercises.map((exercise) => (
        <li key={exercise.id}>
          <ExerciseCard exercise={exercise} />
        </li>
      ))}
    </ul>
  );
}

export function ExerciseDetailPage() {
  const { id } = useParams();
  const { status, exercises } = useExercises();
  if (status === 'loading') return null;

  const exercise = exercises.find((candidate) => candidate.id === id);
  if (!exercise) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-4 leading-relaxed">
        <p>التمرينة دي مش موجودة. ممكن تكون اتمسحت.</p>
        <Link
          to={EXERCISES_PATH}
          replace
          className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-line font-semibold active:bg-surface-raised"
        >
          افتح المكتبة
        </Link>
      </div>
    );
  }
  return <ExerciseDetail key={exercise.id} exercise={exercise} library={exercises} />;
}

function ExerciseDetail({ exercise, library }: { exercise: Exercise; library: readonly Exercise[] }) {
  const navigate = useNavigate();
  const [deletion, setDeletion] = useState<'closed' | 'open' | 'busy' | 'failed'>('closed');
  const sourceUrl = safeHttpUrl(exercise.sourceUrl);

  // A swap may point at a custom exercise that was deleted since.
  const find = (ids: readonly string[]) =>
    ids.flatMap((swapId) => library.find((candidate) => candidate.id === swapId) ?? []);
  const supportedSwaps = find(exercise.supportedSwapIds);
  const directSwaps = find(exercise.directSwapIds).filter((swap) => !supportedSwaps.includes(swap));

  async function handleDelete() {
    setDeletion('busy');
    try {
      await deleteCustomExercise(exercise.id);
      void navigate(EXERCISES_PATH, { replace: true });
    } catch (error) {
      console.warn(error);
      setDeletion('failed');
    }
  }

  return (
    <article>
      <div className="space-y-6">
        <header>
          <h2 className="text-2xl leading-snug font-bold wrap-anywhere">{exercise.nameAr}</h2>
          <p className="text-ink-muted">
            <bdi dir="ltr" className="wrap-anywhere">
              {exercise.nameEn}
            </bdi>
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {exercise.big3Family && <Tag>{BIG3_LABELS[exercise.big3Family]} · Big 3</Tag>}
            {!exercise.big3Family && <Tag>{PATTERN_LABELS[exercise.movementPattern]}</Tag>}
            {exercise.isSupported && <Tag>مسنودة</Tag>}
            {exercise.isCustom && <Tag>من عندك</Tag>}
            {exercise.equipment.map((tag) => (
              <Tag key={tag}>{EQUIPMENT_LABELS[tag]}</Tag>
            ))}
            <Tag>إجهاد عصبي {CNS_LABELS[exercise.cnsCost]}</Tag>
          </ul>
        </header>

        <ExerciseVisual exercise={exercise} />
        <TrainThisButton exercise={exercise} />

        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 font-semibold active:bg-surface-raised"
          >
            <ExternalLink aria-hidden className="size-5" />
            افتح الفيديو على <bdi dir="ltr">{siteName(sourceUrl)}</bdi>
          </a>
        )}

        {exercise.muscleWeights.length > 0 && (
          <Section title="بتشغّل إيه؟">
            <Muscles exercise={exercise} />
          </Section>
        )}

        {exercise.howToStepsAr.length > 0 && (
          <Section title="خطوة خطوة">
            <ol className="space-y-2.5">
              {exercise.howToStepsAr.map((step, i) => (
                <li key={step} className="flex gap-3 leading-relaxed">
                  <span aria-hidden className="w-5 shrink-0 text-center font-bold text-accent tabular-nums">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {exercise.commonMistakesAr.length > 0 && (
          <Section title="غلطات مشهورة">
            <ul className="list-disc space-y-2 ps-5 leading-relaxed marker:text-ink-muted">
              {exercise.commonMistakesAr.map((mistake) => (
                <li key={mistake}>{mistake}</li>
              ))}
            </ul>
          </Section>
        )}

        {exercise.painRiskAreas.length > 0 && (
          <Section title="خد بالك من">
            <p className="leading-relaxed">
              {exercise.painRiskAreas.map((area) => PAIN_AREA_LABELS[area]).join(' و')}: الحمل هنا أعلى من العادي،
              فزوّد الوزن بالتدريج. لو حسيت بألم حاد أو تنميل أو طقّة مفاجئة، وقّف التمرينة واكشف عند دكتور.
            </p>
          </Section>
        )}

        {exercise.tweakKnobs.length > 0 && (
          <Section title="تفاصيل تجرّبها" note="غيّر حاجة واحدة بس كل مرة، وشوف إيه اللي بيريّحك.">
            <ul className="space-y-2">
              {exercise.tweakKnobs.map((knob) => (
                <li key={knob.key} className="rounded-2xl border border-line bg-surface p-4">
                  <p className="font-semibold">
                    {knob.labelAr}{' '}
                    <bdi dir="ltr" className="text-sm font-normal text-ink-muted">
                      {knob.labelEn}
                    </bdi>
                  </p>
                  <p className="mt-1 text-sm">
                    {knob.options.map((option, i) => (
                      <span key={option}>
                        {i > 0 && <span className="text-ink-muted"> · </span>}
                        <bdi className={option === knob.defaultOption ? 'font-semibold text-accent' : undefined}>
                          {knobOptionLabel(option)}
                        </bdi>
                      </span>
                    ))}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{knob.effectNoteAr}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {directSwaps.length > 0 && (
          <Section title="بدايل مباشرة" note="قريبة منها في الشغل، لو الجهاز زحمة أو عايز تغيّر.">
            <SwapList exercises={directSwaps} />
          </Section>
        )}
        {supportedSwaps.length > 0 && (
          <Section title="بدايل مسنودة" note="الجهاز أو البنش شايل عنك جزء من التثبيت.">
            <SwapList exercises={supportedSwaps} />
          </Section>
        )}

        {exercise.captionText && (
          <Section title="كابشن الفيديو">
            <p dir="auto" className="rounded-2xl border border-line bg-surface p-4 leading-relaxed wrap-anywhere whitespace-pre-line">
              {exercise.captionText}
            </p>
          </Section>
        )}
        {exercise.localRefNote && (
          <Section title="الفيديو على موبايلك">
            <p className="leading-relaxed wrap-anywhere">
              <bdi>{exercise.localRefNote}</bdi>
            </p>
          </Section>
        )}

        {exercise.isCustom && (
          <div className="flex gap-2 border-t border-line pt-4">
            <Link
              to={editExercisePath(exercise.id)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line font-semibold active:bg-surface-raised"
            >
              <Pencil aria-hidden className="size-5" />
              عدّلها
            </Link>
            <button
              type="button"
              onClick={() => setDeletion('open')}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line font-semibold active:bg-surface-raised"
            >
              <Trash2 aria-hidden className="size-5" />
              امسحها
            </button>
          </div>
        )}
      </div>

      {deletion !== 'closed' && (
        <DeleteSheet
          name={exercise.nameAr}
          busy={deletion === 'busy'}
          failed={deletion === 'failed'}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeletion('closed')}
        />
      )}
    </article>
  );
}
