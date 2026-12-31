import { useMemo, useState } from 'react';
import { ChoiceChip } from '../../../components/ChoiceChip.tsx';
import type { Exercise } from '../../../db/types.ts';
import { safeHttpUrl } from '../../../utils/urls.ts';
import type { AngleKey } from '../visual/layout.ts';
import { sceneFor, type ViewId } from '../visual/scenes.ts';
import { describeDiagram, ExerciseDiagram } from './svgTemplates.tsx';

const VIEW_LABELS: Record<ViewId, string> = {
  side: 'من الجنب',
  oblique: 'بزاوية',
  front: 'من قدام',
  back: 'من ورا',
  back_oblique: 'من ورا بزاوية',
  top: 'من فوق',
};

const ANGLE_LABELS: Record<AngleKey, string> = {
  knee: 'الركبة',
  hip: 'الحوض',
  torso: 'ميل الجذع عن العمودي',
  elbow: 'الكوع',
};

function Swatch({ className, children }: { className: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={`size-3 rounded-full ${className}`} />
      {children}
    </li>
  );
}

/**
 * The drawn diagram is always there and needs no network. A linked picture is optional, loads
 * only when asked for, and falls back to the diagram when it fails.
 * Give it a `key` per exercise, so the chosen view does not carry over.
 */
export function ExerciseVisual({ exercise }: { exercise: Exercise }) {
  const views = sceneFor(exercise.svgTemplateId, exercise.movementPattern).views;
  const [view, setView] = useState<ViewId>(views[0]!);
  const [showMedia, setShowMedia] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const mediaUrl = safeHttpUrl(exercise.mediaUrl);
  const { angles, path } = useMemo(() => describeDiagram({ exercise, view }), [exercise, view]);
  const notes = exercise.svgMeta?.setupNotesAr ?? [];

  return (
    <section aria-label="شكل الحركة" className="rounded-2xl border border-line bg-surface p-3">
      {mediaUrl && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <ChoiceChip selected={!showMedia} onClick={() => setShowMedia(false)} className="rounded-xl px-2">
            رسم الزوايا SVG
          </ChoiceChip>
          <ChoiceChip
            selected={showMedia}
            onClick={() => {
              setMediaFailed(false);
              setShowMedia(true);
            }}
            className="rounded-xl px-2"
          >
            صورة/GIF
          </ChoiceChip>
        </div>
      )}
      {mediaFailed && (
        <p role="status" className="mb-3 rounded-xl bg-surface-raised p-3 text-sm leading-relaxed">
          الصورة مافتحتش، يا إما مفيش نت أو اللينك اتغير. ده الرسم مكانها.
        </p>
      )}

      {showMedia && mediaUrl ? (
        <img
          src={mediaUrl}
          alt={exercise.nameAr}
          referrerPolicy="no-referrer"
          onError={() => {
            setShowMedia(false);
            setMediaFailed(true);
          }}
          className="mx-auto max-h-96 min-h-48 w-full rounded-xl object-contain"
        />
      ) : (
        <>
          <ExerciseDiagram
            exercise={exercise}
            view={view}
            label={`رسم ${exercise.nameAr} ${VIEW_LABELS[view]}`}
            className="mx-auto w-full max-w-sm"
          />

          {views.length > 1 && (
            <div role="group" aria-label="زاوية الرؤية" className="mt-2 flex flex-wrap justify-center gap-2">
              {views.map((option) => (
                <ChoiceChip
                  key={option}
                  selected={view === option}
                  onClick={() => setView(option)}
                  className="rounded-full px-4 text-sm"
                >
                  {VIEW_LABELS[option]}
                </ChoiceChip>
              ))}
            </div>
          )}

          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <Swatch className="bg-accent">عضلة أساسية</Swatch>
            <Swatch className="bg-[#5f8a1c]">عضلة مساعدة</Swatch>
            <Swatch className="border border-[#454a51] bg-surface-raised">الوضع التاني</Swatch>
            {path && (
              <li className="flex items-center gap-1.5">
                <span aria-hidden className="w-4 border-t-2 border-dashed border-ink" />
                مسار الحركة
              </li>
            )}
          </ul>

          {notes.length > 0 && (
            <ol className="mt-4 space-y-2 px-1 leading-relaxed">
              {notes.map((note, i) => (
                <li key={note} className="flex gap-2.5">
                  <span
                    aria-hidden
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-canvas tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <span>{note}</span>
                </li>
              ))}
            </ol>
          )}

          {angles.length > 0 && (
            <p className="mt-3 px-1 text-sm leading-relaxed text-ink-muted">
              <span className="text-guide">
                {angles.map(({ key, degrees }) => `${ANGLE_LABELS[key]} حوالي ${degrees}°`).join(' · ')}
              </span>
              . الأرقام تقريبية، وبتختلف مع طول عضمك.
            </p>
          )}
          {exercise.isCustom && (
            <p className="mt-3 px-1 text-sm leading-relaxed text-ink-muted">
              دي رسمة لأقرب حركة في المكتبة، مش لتمرينتك بالظبط.
            </p>
          )}
        </>
      )}
    </section>
  );
}
