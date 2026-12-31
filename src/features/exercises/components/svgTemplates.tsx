import { memo, useId, useMemo } from 'react';
import type { Exercise } from '../../../db/types.ts';
import type { Tone } from '../visual/figure.ts';
import {
  DIAGRAM_HEIGHT,
  DIAGRAM_WIDTH,
  layoutScene,
  type AngleKey,
  type Diagram,
} from '../visual/layout.ts';
import { sceneFor, type ViewId } from '../visual/scenes.ts';

const OUTLINE = 'var(--color-surface)';

/** Paint for filled shapes. The body is outlined in the card colour, so crossing limbs stay readable. */
export const AREA: Record<Tone | 'far', { fill: string; stroke: string; fillOpacity?: number }> = {
  body: { fill: '#868c96', stroke: OUTLINE },
  far: { fill: '#565b64', stroke: OUTLINE },
  direct: { fill: 'var(--color-accent)', stroke: OUTLINE },
  synergist: { fill: '#5f8a1c', stroke: OUTLINE },
  ghost: { fill: '#26282b', stroke: '#454a51' },
  pad: { fill: '#3b4552', stroke: '#5d6a7a' },
  frame: { fill: '#4a4f57', stroke: '#4a4f57' },
  steel: { fill: '#d6d9dd', stroke: '#d6d9dd' },
  plate: { fill: '#aeb6c2', stroke: '#aeb6c2', fillOpacity: 0.16 },
  cable: { fill: '#d6d9dd', stroke: '#d6d9dd' },
  floor: { fill: '#212326', stroke: '#3a3e43' },
};

interface ExerciseDiagramProps {
  exercise: Pick<Exercise, 'svgTemplateId' | 'svgMeta' | 'movementPattern' | 'muscleWeights'>;
  view?: ViewId;
  /** Small picture for lists: no path, angles or numbers. */
  thumbnail?: boolean;
  label?: string;
  className?: string;
}

const ANGLE_KEYS: readonly string[] = ['knee', 'hip', 'torso', 'elbow'] satisfies AngleKey[];
const isAngleKey = (value: string): value is AngleKey => ANGLE_KEYS.includes(value);

/** Everything a diagram shows for one exercise and camera view. */
export function describeDiagram({ exercise, view, thumbnail = false }: ExerciseDiagramProps): Diagram {
  const scene = sceneFor(exercise.svgTemplateId, exercise.movementPattern);
  return layoutScene(scene, view ?? scene.views[0]!, {
    muscles: exercise.muscleWeights,
    barPath: exercise.svgMeta?.barPath,
    angles: thumbnail ? [] : exercise.svgMeta?.angles?.filter(isAngleKey),
    noteCount: thumbnail ? 0 : exercise.svgMeta?.setupNotesAr.length,
  });
}

/** Coaching diagram drawn from `visual/scenes.ts`. Needs no network and no image files. */
export const ExerciseDiagram = memo(function ExerciseDiagram(props: ExerciseDiagramProps) {
  const { exercise, view, thumbnail = false, label, className } = props;
  const arrow = useId();
  const diagram = useMemo(
    () => describeDiagram({ exercise, view, thumbnail }),
    [exercise, view, thumbnail],
  );

  return (
    <svg
      viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
      direction="ltr"
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {diagram.marks.map((mark, i) =>
        mark.kind === 'area' ? (
          <polygon
            key={i}
            points={mark.points}
            {...AREA[mark.tone]}
            strokeWidth={mark.tone === 'plate' ? 1.8 : 1.3}
            strokeLinejoin="round"
          />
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

      {diagram.path && !thumbnail && (
        <>
          <marker id={arrow} viewBox="0 0 8 8" refX="5" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 8 4 0 8Z" fill="var(--color-ink)" />
          </marker>
          <path d={diagram.path} fill="none" stroke={OUTLINE} strokeWidth={6} strokeLinecap="round" />
          <path
            d={diagram.path}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth={2.4}
            strokeDasharray="6 4"
            markerEnd={`url(#${arrow})`}
            data-part="path"
          />
        </>
      )}

      {diagram.angles.map(({ key, arc, degrees, label: [x, y] }) => (
        <g key={key} data-part="angle">
          <path d={arc} fill="none" stroke="var(--color-guide)" strokeWidth={2.4} strokeLinecap="round" />
          <text
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--color-guide)"
            stroke={OUTLINE}
            strokeWidth={4}
            paintOrder="stroke"
            className="text-[13px] font-bold"
          >
            {degrees}°
          </text>
        </g>
      ))}

      {diagram.markers.map(({ at, target }, i) => (
        <g key={i} data-part="note">
          <line x1={at[0]} y1={at[1]} x2={target[0]} y2={target[1]} stroke={OUTLINE} strokeWidth={4} />
          <line x1={at[0]} y1={at[1]} x2={target[0]} y2={target[1]} stroke="var(--color-ink)" strokeWidth={1.4} />
          <circle cx={target[0]} cy={target[1]} r={2.6} fill="var(--color-ink)" stroke={OUTLINE} />
          <circle cx={at[0]} cy={at[1]} r={9} fill="var(--color-ink)" stroke={OUTLINE} strokeWidth={2} />
          <text
            x={at[0]}
            y={at[1]}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--color-canvas)"
            className="text-[12px] font-bold"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
});
