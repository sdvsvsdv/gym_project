import type { MuscleGroup } from '../../../db/types.ts';
import {
  BODY, bodyShapes, buildSkeleton, muscleShapes, type Pose, type Shape, type Skeleton, type Tone,
} from '../../exercises/visual/figure.ts';
import {
  add, mix, outline, project, rotate, scale, solveJoint, type Camera, type V2, type V3,
} from '../../exercises/visual/geometry.ts';

// Turns a warm-up or stretch scene into flat drawing instructions. The mannequin is the one from the
// exercise diagrams, with the few extra joints that stretching needs: a rounding spine, shoulder
// blades that slide, and a head that tilts sideways.

export const FIGURE_WIDTH = 320;
export const FIGURE_HEIGHT = 230;
const PADDING = 10;
const MAX_SCALE = 1.9;

export type FrameId = 'start' | 'end';

export interface Arrow {
  points: readonly V3[];
  /** Back-and-forth movement: a head on both ends. */
  double?: boolean;
}

export interface Frame {
  /** Missing in close-ups of the hand, which are drawn from `shapes` alone. */
  pose?: Pose;
  /** Rounds the spine by this many centimetres. Negative lets the belly sink. */
  arch?: number;
  /** Slides both shoulders relative to the ribs, while the arms stay as they are. */
  shoulders?: V3;
  /** Head tilted towards the left shoulder, in degrees. */
  headTilt?: number;
  /** Direction the face looks, when it does not follow the chest. */
  look?: V3;
  /** Things that move with this frame, such as a band. */
  shapes?: readonly Shape[];
  /** Replaces the arrows of the scene. */
  arrows?: readonly Arrow[];
}

export interface Highlight {
  muscle: MuscleGroup;
  side?: 'right' | 'left';
  /** Brings the muscle in front of a limb that covers it. */
  lift?: number;
}

export type JointName = 'shoulder' | 'hip' | 'ankle';

export interface StretchScene {
  stanceAr: string;
  /** Leaves the legs out, so shoulder and neck work is drawn larger. */
  bust?: boolean;
  camera: Camera;
  /** A move alternates between both frames. A hold has only the position to reach. */
  start?: Frame;
  end: Frame;
  equipment?: readonly Shape[];
  highlight?: readonly Highlight[];
  joints?: readonly { joint: JointName; side: 'right' | 'left' }[];
  arrows?: readonly Arrow[];
}

export type FigureMark =
  | { kind: 'area'; tone: Tone | 'far'; points: string }
  | { kind: 'stroke'; tone: Tone; points: string; width: number };

export interface FigureFrame {
  marks: FigureMark[];
  arrows: { d: string; double: boolean }[];
  rings: V2[];
  /** Edges of everything drawn: left, top, right, bottom. */
  bounds: [number, number, number, number];
}

const RING_RADIUS = 11;
const text = (points: readonly V2[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const sideIndex = (side: 'right' | 'left') => (side === 'right' ? 0 : 1);

function skeletonOf({ pose, shoulders, headTilt, look }: Frame & { pose: Pose }): Skeleton {
  const s = buildSkeleton(pose);
  const move = (i: 0 | 1) => {
    const side = s.sides[i];
    if (!shoulders) return side;
    const shoulder = add(side.shoulder, shoulders);
    return { ...side, shoulder, elbow: solveJoint(shoulder, side.hand, BODY.upperArm, BODY.forearm, side.elbowPole) };
  };
  const neck = add(s.chest, scale(s.up, 7));
  return {
    ...s,
    sides: [move(0), move(1)],
    head: headTilt ? add(neck, scale(rotate(s.up, s.forward, headTilt), 16)) : s.head,
    face: look ?? s.face,
  };
}

/** Replaces the two straight torso shapes with a curved chain, and paints the back along it. */
function archedTorso(s: Skeleton, arch: number): Shape[] {
  const at = (t: number, out = 0) =>
    add(mix(s.hip, s.chest, t), scale(s.forward, -(Math.sin(Math.PI * t) * arch + out)));
  const slab = (t: number, r: number, half: number) =>
    [-1, 1].map((sign) => ({ at: add(at(t), scale(s.side, sign * half)), r }));
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  return steps.slice(1).map((t, i) => ({
    kind: 'hull', tone: 'body', balls: [...slab(steps[i]!, 8.4, 6), ...slab(t, 8.4, 6)],
  }));
}

function archedBack(s: Skeleton, arch: number): Shape[] {
  const at = (t: number) => add(mix(s.hip, s.chest, t), scale(s.forward, -(Math.sin(Math.PI * t) * arch + 5)));
  return [0.15, 0.35, 0.55].map((t) => ({
    kind: 'hull', tone: 'direct', lift: 12, balls: [{ at: at(t), r: 3.6 }, { at: at(t + 0.2), r: 3.6 }],
  }));
}

function shapesOf(scene: StretchScene, frame: Frame) {
  const rest = [...(scene.equipment ?? []), ...(frame.shapes ?? [])];
  if (!frame.pose) return { shapes: rest, rings: [] as V3[] };
  const s = skeletonOf({ ...frame, pose: frame.pose });
  const { arch } = frame;
  // `bodyShapes` starts with five shapes for the trunk and head, then three for the leg and three for
  // the arm on each side.
  const body = bodyShapes(s).filter((_, i) => !scene.bust || i < 5 || (i - 5) % 6 > 2);
  const muscles = (scene.highlight ?? []).flatMap(({ muscle, side, lift }) => {
    if (arch && muscle === 'lower_back') return archedBack(s, arch);
    const both = muscleShapes(s, muscle, 'direct').map((shape) => (lift ? { ...shape, lift } : shape));
    return side ? [both[sideIndex(side)]!] : both;
  });
  return {
    shapes: [...rest, ...(arch ? [...archedTorso(s, arch), ...body.slice(2)] : body), ...muscles],
    rings: (scene.joints ?? []).map(({ joint, side }) => s.sides[sideIndex(side)][joint]),
    middle: mix(s.chest, s.hip, 0.5),
  };
}

const reachOf = (shape: Shape): { at: V3; r: number }[] =>
  shape.kind === 'hull'
    ? [...shape.balls]
    : shape.kind === 'disc'
      ? // Discs in these scenes face sideways, so the rim lies in the x-y plane.
        Array.from({ length: 24 }, (_, i) => {
          const angle = (i * Math.PI) / 12;
          return { at: add(shape.at, [shape.r * Math.cos(angle), shape.r * Math.sin(angle), 0]), r: 0.5 };
        })
      : shape.points.map((at) => ({ at, r: shape.width / 2 }));

const average = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Smooth line through the projected points of an arrow. */
function arrowPath(points: readonly V2[]): string {
  const f = ([x, y]: V2) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${f(points[0]!)} ${points.slice(1).map((p) => `L${f(p)}`).join(' ')}`;
}

/** Lays out every frame with one shared camera fit, so nothing jumps when the frames alternate. */
export function layoutStretch(scene: StretchScene): { start?: FigureFrame; end: FigureFrame } {
  const { camera } = scene;
  const frames = [scene.start, scene.end].map((frame) =>
    frame && { ...shapesOf(scene, frame), arrows: frame.arrows ?? scene.arrows ?? [] },
  );

  let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  const include = (point: V3, r: number) => {
    const [x, y] = project(point, camera);
    left = Math.min(left, x - r);
    right = Math.max(right, x + r);
    bottom = Math.min(bottom, y - r);
    top = Math.max(top, y + r);
  };
  for (const frame of frames) {
    if (!frame) continue;
    for (const { at, r } of frame.shapes.flatMap(reachOf)) include(at, r);
    for (const point of frame.arrows.flatMap(({ points }) => points)) include(point, 6);
    for (const point of frame.rings) include(point, RING_RADIUS);
  }
  const size = Math.min(
    (FIGURE_WIDTH - 2 * PADDING) / (right - left),
    (FIGURE_HEIGHT - 2 * PADDING) / (top - bottom),
    MAX_SCALE,
  );
  const toScreen = (point: V3): V2 => {
    const [x, y] = project(point, camera);
    return [
      FIGURE_WIDTH / 2 + (x - (left + right) / 2) * size,
      FIGURE_HEIGHT / 2 - (y - (bottom + top) / 2) * size,
    ];
  };
  const depth = (point: V3) => project(point, camera)[2];

  const draw = (frame: NonNullable<(typeof frames)[number]>): FigureFrame => {
    const bounds: FigureFrame['bounds'] = [Infinity, Infinity, -Infinity, -Infinity];
    const seen = (points: readonly V2[], r = 0) => {
      for (const [x, y] of points) {
        bounds[0] = Math.min(bounds[0], x - r);
        bounds[1] = Math.min(bounds[1], y - r);
        bounds[2] = Math.max(bounds[2], x + r);
        bounds[3] = Math.max(bounds[3], y + r);
      }
    };
    const middle = 'middle' in frame && frame.middle ? depth(frame.middle) : -Infinity;
    const marks = frame.shapes
      .map((shape) => ({ shape, at: average(reachOf(shape).map(({ at }) => depth(at))) }))
      .sort((a, b) => a.at + (a.shape.lift ?? 0) - (b.at + (b.shape.lift ?? 0)))
      .map(({ shape, at }): FigureMark => {
        if (shape.kind === 'line') {
          const points = shape.points.map(toScreen);
          const width = Math.max(shape.width * size, 1);
          seen(points, width / 2);
          return { kind: 'stroke', tone: shape.tone, points: text(points), width };
        }
        const points =
          shape.kind === 'disc'
            ? reachOf(shape).map((rim) => toScreen(rim.at))
            : outline(shape.balls.map((ball) => ({ at: toScreen(ball.at), r: ball.r * size })));
        seen(points);
        const far = shape.tone === 'body' && at < middle - 6;
        return { kind: 'area', tone: far ? 'far' : shape.tone, points: text(points) };
      });
    const arrows = frame.arrows.map(({ points, double = false }) => {
      const flat = points.map(toScreen);
      seen(flat, 6);
      return { d: arrowPath(flat), double };
    });
    const rings = frame.rings.map(toScreen);
    seen(rings, RING_RADIUS);
    return { marks, arrows, rings, bounds };
  };

  const [start, end] = frames;
  return { ...(start && { start: draw(start) }), end: draw(end!) };
}
