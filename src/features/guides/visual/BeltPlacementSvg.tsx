import { useId } from 'react';
import type { Big3Family } from '../../../db/types.ts';

type Point = readonly [x: number, y: number];
type Landmark = 'ribs' | 'navel' | 'iliac';

const WIDTH = 340;
const HEIGHT = 320;

// Same greys as the exercise diagrams. No red here: it is reserved for pain red flags.
const BODY = '#868c96';
const FAR = '#565b64';
const STEEL = '#d6d9dd';
const PAD = '#3b4552';
const OUTLINE = 'var(--color-surface)';
const BELT = 'var(--color-accent)';
const GUIDE = 'var(--color-guide)';
const INK = 'var(--color-ink)';

const BELT_HEIGHT = 26;

const LANDMARKS: Record<Landmark, { ar: string; en: string; y: number }> = {
  ribs: { ar: 'آخر ضلع', en: 'Ribs', y: -25 },
  navel: { ar: 'السرّة', en: 'Navel', y: 0 },
  iliac: { ar: 'عظمة الحوض', en: 'Iliac Crest', y: 21 },
};

/**
 * The torso is drawn upright once, facing right with the navel at 0,0 and about 2.6 units to a
 * centimetre, then turned into the position of each lift.
 */
interface Scene {
  origin: Point;
  /** Clockwise, in degrees. */
  turn: number;
  /** How far the lower back sits behind the navel line. Smaller means more arch. */
  lumbar: number;
  /** Middle of the belt on the torso, and its tilt: negative lifts the front. */
  belt: { y: number; tilt: number };
  /** Side of the torso the landmark lines leave from. */
  labelSide: 'front' | 'back';
  /** Centre of each label, and where its line ends. */
  labels: Record<Landmark, { at: Point; end: Point }>;
  inset: Point;
  caption: Point;
}

const SCENES: Record<Big3Family, Scene> = {
  squat: {
    origin: [150, 142],
    turn: 0,
    lumbar: 21,
    belt: { y: 0, tilt: 0 },
    labelSide: 'front',
    labels: {
      ribs: { at: [288, 82], end: [250, 84] },
      navel: { at: [288, 140], end: [256, 142] },
      iliac: { at: [288, 198], end: [244, 196] },
    },
    inset: [62, 236],
    caption: [62, 300],
  },
  bench: {
    origin: [186, 156],
    turn: -90,
    lumbar: 13,
    belt: { y: -9, tilt: 0 },
    labelSide: 'front',
    labels: {
      ribs: { at: [152, 40], end: [156, 64] },
      navel: { at: [218, 40], end: [216, 64] },
      iliac: { at: [290, 40], end: [276, 64] },
    },
    inset: [160, 256],
    caption: [84, 260],
  },
  deadlift: {
    origin: [188, 132],
    turn: 50,
    lumbar: 21,
    belt: { y: -6, tilt: -9 },
    labelSide: 'back',
    labels: {
      ribs: { at: [160, 28], end: [166, 50] },
      navel: { at: [92, 60], end: [116, 76] },
      iliac: { at: [48, 114], end: [92, 114] },
    },
    inset: [62, 220],
    caption: [62, 284],
  },
};

const LIMB = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const path = (points: readonly Point[]) => points.map((point) => point.join(',')).join(' ');

function Limb({ points, width, color }: { points: readonly Point[]; width: number; color: string }) {
  return (
    <>
      <polyline {...LIMB} points={path(points)} stroke={OUTLINE} strokeWidth={width + 3} />
      <polyline {...LIMB} points={path(points)} stroke={color} strokeWidth={width} />
    </>
  );
}

function Plate({ at: [cx, cy], r }: { at: Point; r: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill="#aeb6c2" fillOpacity={0.14} stroke="#aeb6c2" strokeWidth={1.6} />
      <circle cx={cx} cy={cy} r={6} fill={STEEL} stroke={OUTLINE} strokeWidth={1.5} />
    </>
  );
}

const Floor = () => <line x1={12} x2={328} y1={312} y2={312} stroke="#3a3e43" strokeWidth={3} strokeLinecap="round" />;

/** What is behind the torso: legs, bench and plates. */
function Behind({ lift }: { lift: Big3Family }) {
  switch (lift) {
    case 'squat':
      return (
        <>
          <Plate at={[116, 70]} r={42} />
          <Limb points={[[146, 194], [156, 250], [146, 293]]} width={34} color={FAR} />
          <Limb points={[[146, 303], [174, 304]]} width={12} color={FAR} />
          <Floor />
        </>
      );
    case 'bench':
      return (
        <>
          <Floor />
          <rect x={22} y={193} width={222} height={13} rx={5} fill={PAD} stroke="#5d6a7a" />
          <path d="M46 207V310M218 207V310" stroke="#4a4f57" strokeWidth={7} />
          <Plate at={[128, 98]} r={30} />
          <Limb points={[[236, 164], [300, 190], [286, 296]]} width={27} color={FAR} />
          <Limb points={[[284, 303], [310, 304]]} width={12} color={FAR} />
        </>
      );
    case 'deadlift':
      return (
        <>
          <Floor />
          <Plate at={[250, 252]} r={57} />
          <Limb points={[[150, 164], [226, 216], [214, 294]]} width={32} color={FAR} />
          <Limb points={[[216, 303], [246, 304]]} width={12} color={FAR} />
        </>
      );
  }
}

/** Arms, over the torso. */
function InFront({ lift }: { lift: Big3Family }) {
  switch (lift) {
    case 'squat':
      return <Limb points={[[150, 78], [134, 116], [118, 72]]} width={14} color={BODY} />;
    case 'bench':
      return <Limb points={[[112, 158], [136, 172], [128, 100]]} width={14} color={BODY} />;
    case 'deadlift':
      return <Limb points={[[244, 88], [248, 168], [250, 250]]} width={14} color={BODY} />;
  }
}

/** Cross-section of the waist from above, pushing out all the way round. */
function BraceInset({ at: [cx, cy], head }: { at: Point; head: string }) {
  return (
    <g data-part="inset">
      <ellipse cx={cx} cy={cy} rx={27} ry={21} fill={FAR} stroke={BELT} strokeWidth={5} />
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        return (
          <line
            key={i}
            x1={cx + x * 32}
            y1={cy + y * 26}
            x2={cx + x * 42}
            y2={cy + y * 36}
            stroke={INK}
            strokeWidth={2.4}
            strokeLinecap="round"
            markerEnd={`url(#${head})`}
          />
        );
      })}
      <text x={cx} y={cy + 5} textAnchor="middle" direction="ltr" fontSize={14} fontWeight={700} fill={INK}>
        360°
      </text>
    </g>
  );
}

const torso = (lumbar: number) =>
  `M9-94C12-84 33-84 33-60C33-40 28-30 28-4C28 20 28 34 18 54L-22 60C-42 56-42 34-34 25` +
  `C-26 14 ${-lumbar} 8 ${-lumbar}-8C${-lumbar}-30-34-40-34-62C-34-80-14-84-11-94Z`;

interface BeltPlacementSvgProps {
  lift: Big3Family;
  label: string;
}

/** Side view of where the belt sits for one lift. Needs no network and no image files. */
export function BeltPlacementSvg({ lift, label }: BeltPlacementSvgProps) {
  const head = useId();
  const { origin, turn, lumbar, belt, labelSide, labels, inset, caption } = SCENES[lift];
  const angle = (turn * Math.PI) / 180;
  const place = ([x, y]: Point): Point => [
    origin[0] + x * Math.cos(angle) - y * Math.sin(angle),
    origin[1] + x * Math.sin(angle) + y * Math.cos(angle),
  ];
  const left = -lumbar - 5;
  const right = 33;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={label}
      direction="ltr"
      data-belt={lift}
      className="block h-auto w-full"
    >
      <marker id={head} viewBox="0 0 8 8" refX="4" refY="4" markerWidth="3.6" markerHeight="3.6" orient="auto">
        <path d="M0 0 8 4 0 8Z" fill={INK} />
      </marker>

      <Behind lift={lift} />

      <g transform={`translate(${origin.join(' ')}) rotate(${turn})`}>
        <ellipse cx={4} cy={-109} rx={16} ry={19} fill={BODY} stroke={OUTLINE} strokeWidth={1.5} />
        <path d={torso(lumbar)} fill={BODY} stroke={OUTLINE} strokeWidth={1.5} />
        <g fill="none" stroke={GUIDE} strokeWidth={2} strokeLinecap="round" opacity={0.75}>
          <path d="M-26-60Q6-50 28-62M-24-48Q6-37 27-49M-20-36Q6-25 25-36" />
          <path d="M-28 26Q-6 13 14 27Q12 42 0 46Q-20 46-28 26Z" fill={GUIDE} fillOpacity={0.22} />
        </g>
        <g transform={`rotate(${belt.tilt} 4 ${belt.y})`} data-part="belt">
          <rect
            x={left}
            y={belt.y - BELT_HEIGHT / 2}
            width={right - left}
            height={BELT_HEIGHT}
            rx={4}
            fill={BELT}
            fillOpacity={0.88}
            stroke={OUTLINE}
            strokeWidth={1.5}
          />
          {[-7, 7].map((offset) => (
            <g key={offset} stroke={INK} strokeWidth={2.8} strokeLinecap="round" data-part="brace">
              <line x1={right + 4} x2={right + 17} y1={belt.y + offset} y2={belt.y + offset} markerEnd={`url(#${head})`} />
              <line x1={left - 4} x2={left - 17} y1={belt.y + offset} y2={belt.y + offset} markerEnd={`url(#${head})`} />
            </g>
          ))}
        </g>
        {Object.values(LANDMARKS).map(({ en, y }) => (
          <line
            key={en}
            x1={-lumbar}
            x2={28}
            y1={y}
            y2={y}
            stroke={Math.abs(y - belt.y) < BELT_HEIGHT / 2 ? '#0a0a0a' : GUIDE}
            strokeWidth={1.8}
            strokeDasharray="4 3"
          />
        ))}
        <circle cx={26} cy={0} r={3.4} fill="#0a0a0a" stroke={GUIDE} strokeWidth={1.6} />
      </g>

      <InFront lift={lift} />
      <BraceInset at={inset} head={head} />

      {(Object.keys(LANDMARKS) as Landmark[]).map((id) => {
        const { ar, en, y } = LANDMARKS[id];
        const { at, end } = labels[id];
        const [x1, y1] = place([labelSide === 'front' ? 29 : -lumbar - 1, y]);
        return (
          <g key={id} data-landmark={id}>
            <line x1={x1} y1={y1} x2={end[0]} y2={end[1]} stroke={GUIDE} strokeWidth={1.5} />
            {/* One language per line, so neither can reorder the other. */}
            <text textAnchor="middle" fill={INK} fontSize={14.5} fontWeight={600} x={at[0]} y={at[1]} direction="rtl">
              {ar}
            </text>
            <text textAnchor="middle" fill={GUIDE} fontSize={12} x={at[0]} y={at[1] + 15}>
              {en}
            </text>
          </g>
        );
      })}
      <text textAnchor="middle" fill={INK} fontSize={13.5} fontWeight={600} x={caption[0]} y={caption[1]} direction="rtl">
        زُق لبرّه
      </text>
    </svg>
  );
}
