import { memo, useId, useMemo } from 'react';
import { AREA } from '../../exercises/components/svgTemplates.tsx';
import { FIGURE_HEIGHT, FIGURE_WIDTH, layoutStretch, type FigureFrame, type FrameId } from './stretchLayout.ts';
import { STRETCH_SCENES, type StretchVisualId } from './stretchScenes.ts';

const OUTLINE = 'var(--color-surface)';

function FrameMarks({ frame, head, plain }: { frame: FigureFrame; head: string; plain: boolean }) {
  return (
    <>
      {frame.marks.map((mark, i) =>
        mark.kind === 'area' ? (
          <polygon key={i} points={mark.points} {...AREA[mark.tone]} strokeWidth={1.3} strokeLinejoin="round" />
        ) : (
          <polyline
            key={i}
            points={mark.points}
            fill="none"
            stroke={AREA[mark.tone].fill}
            strokeWidth={mark.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      )}
      {!plain && (
        <>
          {frame.rings.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={9} fill="none" stroke="var(--color-guide)" strokeWidth={2.4} data-part="joint" />
          ))}
          {frame.arrows.map(({ d, double }) => (
            <g key={d} fill="none" strokeLinecap="round" strokeLinejoin="round" data-part="arrow">
              <path d={d} stroke={OUTLINE} strokeWidth={7} />
              <path
                d={d}
                stroke="var(--color-ink)"
                strokeWidth={3}
                markerEnd={`url(#${head})`}
                markerStart={double ? `url(#${head})` : undefined}
              />
            </g>
          ))}
        </>
      )}
    </>
  );
}

interface StretchFigureProps {
  visualId: StretchVisualId;
  frame?: FrameId;
  /** Small picture for lists: the body only. */
  thumbnail?: boolean;
  label?: string;
  className?: string;
}

/** Drawn guide for one warm-up move or stretch. Needs no network and no image files. */
export const StretchFigure = memo(function StretchFigure({
  visualId, frame = 'end', thumbnail = false, label, className,
}: StretchFigureProps) {
  const head = useId();
  const layout = useMemo(() => layoutStretch(STRETCH_SCENES[visualId]), [visualId]);
  const shown: FrameId = layout.start ? frame : 'end';

  return (
    <svg
      viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`}
      direction="ltr"
      data-visual={visualId}
      data-frame={shown}
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {!thumbnail && (
        <marker id={head} viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0 8 4 0 8Z" fill="var(--color-ink)" />
        </marker>
      )}
      {(['start', 'end'] as const).map((id) => {
        const drawn = layout[id];
        if (!drawn || (thumbnail && id !== shown)) return null;
        return (
          <g
            key={id}
            className={`transition-opacity duration-300 motion-reduce:transition-none ${id === shown ? '' : 'opacity-0'}`}
          >
            <FrameMarks frame={drawn} head={head} plain={thumbnail} />
          </g>
        );
      })}
    </svg>
  );
});
