import type { Exercise, MuscleWeight } from '../../../db/types.ts';
import { bodyShapes, buildSkeleton, muscleShapes, type Shape, type Skeleton, type Tone } from './figure.ts';
import { add, cross, mix, outline, perpendicular, project, scale, type V2, type V3 } from './geometry.ts';
import { CAMERAS, type Anchor, type Scene, type ViewId } from './scenes.ts';

export const DIAGRAM_WIDTH = 320;
export const DIAGRAM_HEIGHT = 290;
const PADDING = 16;
/** Keeps a compact pose, such as a plank, from being blown up next to a standing one. */
const MAX_SCALE = 1.9;
const MARKER_RADIUS = 9;

export type AngleKey = 'knee' | 'hip' | 'torso' | 'elbow';
type BarPath = NonNullable<NonNullable<Exercise['svgMeta']>['barPath']>;

export type Mark =
  | { kind: 'area'; tone: Tone | 'far'; points: string }
  | { kind: 'stroke'; tone: Tone; points: string; width: number };

export interface Diagram {
  marks: Mark[];
  path?: string;
  angles: { key: AngleKey; arc: string; degrees: number; label: V2 }[];
  /** Numbered notes: the circle, and the body point its line leads to. */
  markers: { at: V2; target: V2 }[];
}

interface Options {
  muscles: readonly MuscleWeight[];
  barPath?: BarPath;
  angles?: readonly AngleKey[];
  noteCount?: number;
}

const average = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const text = (points: readonly V2[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const distance = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function discRim(at: V3, normal: V3, r: number): V3[] {
  const a = perpendicular(Math.abs(normal[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], normal);
  const b = cross(normal, a);
  return Array.from({ length: 32 }, (_, i) => {
    const angle = (i * Math.PI) / 16;
    return add(at, add(scale(a, r * Math.cos(angle)), scale(b, r * Math.sin(angle))));
  });
}

const pointsOf = (shape: Shape): readonly V3[] =>
  shape.kind === 'hull' ? shape.balls.map((b) => b.at) : shape.kind === 'line' ? shape.points : [shape.at];

/** Camera and scale that fit the whole scene in the drawing area. */
function fit(scene: Scene, shapes: readonly Shape[], view: ViewId) {
  const camera = CAMERAS[view];
  let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const shape of shapes) {
    if (shape.tone === 'floor') continue;
    const reach =
      shape.kind === 'hull'
        ? shape.balls.map(({ at, r }) => ({ at, r }))
        : (shape.kind === 'disc' ? discRim(shape.at, shape.normal, shape.r) : shape.points).map((at) => ({ at, r: 1 }));
    for (const { at, r } of reach) {
      const [x, y] = project(at, camera);
      left = Math.min(left, x - r);
      right = Math.max(right, x + r);
      bottom = Math.min(bottom, y - r);
      top = Math.max(top, y + r);
    }
  }
  let size = Math.min(
    (DIAGRAM_WIDTH - 2 * PADDING) / (right - left),
    (DIAGRAM_HEIGHT - 2 * PADDING) / (top - bottom),
    MAX_SCALE,
  );
  let [midX, midY] = [(left + right) / 2, (bottom + top) / 2];
  if (scene.zoom) {
    [midX, midY] = project(scene.zoom.at, camera);
    size = DIAGRAM_HEIGHT / scene.zoom.height;
  }
  const toScreen = (point: V3): V2 => {
    const [x, y] = project(point, camera);
    return [DIAGRAM_WIDTH / 2 + (x - midX) * size, DIAGRAM_HEIGHT / 2 - (y - midY) * size];
  };
  return { size, toScreen, depth: (point: V3) => project(point, camera)[2] };
}

function draw(shape: Shape, toScreen: (p: V3) => V2, size: number, far: boolean): Mark {
  if (shape.kind === 'line') {
    return { kind: 'stroke', tone: shape.tone, points: text(shape.points.map(toScreen)), width: Math.max(shape.width * size, 1) };
  }
  const points =
    shape.kind === 'disc'
      ? discRim(shape.at, shape.normal, shape.r).map(toScreen)
      : outline(shape.balls.map(({ at, r }) => ({ at: toScreen(at), r: r * size })));
  return { kind: 'area', tone: far ? 'far' : shape.tone, points: text(points) };
}

/** Body point nearest to the viewer for each anchor, so its line does not cross the figure. */
function anchorPoint(skeleton: Skeleton, anchor: Anchor, depth: (p: V3) => number): V3 {
  const [a, b] = skeleton.sides;
  const nearest = depth(a.shoulder) + depth(a.knee) >= depth(b.shoulder) + depth(b.knee) ? a : b;
  const torso = (up: number, forward: number) =>
    add(skeleton.chest, add(scale(skeleton.up, up), scale(skeleton.forward, forward)));
  switch (anchor) {
    case 'hands': return nearest.hand;
    case 'elbows': return nearest.elbow;
    case 'shoulders': return nearest.shoulder;
    case 'chest': return torso(-10, 9);
    case 'back': return torso(-22, -8);
    case 'waist': return torso(-34, 0);
    case 'hips': return nearest.hip;
    case 'knees': return nearest.knee;
    case 'feet': return mix(nearest.ankle, nearest.toe, 0.6);
    case 'head': return skeleton.head;
  }
}

function loadPath({ from, to, bend = 0 }: NonNullable<Scene['path']>, kind: BarPath | undefined, toScreen: (p: V3) => V2) {
  const [a, b] = [toScreen(from), toScreen(to)];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const f = (n: number) => n.toFixed(1);
  const start = `M${f(a[0])} ${f(a[1])}`;
  if (kind === 'j_curve') {
    // Straight off the chest first, then back towards the rack.
    return `${start} C${f(a[0])} ${f(a[1] + dy * 0.45)} ${f(b[0])} ${f(a[1] + dy * 0.5)} ${f(b[0])} ${f(b[1])}`;
  }
  if (kind === 'arc' && bend) {
    const reach = (bend * 2 * Math.hypot(dx, dy)) / Math.max(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), 1);
    const size = Math.max(Math.hypot(dx, dy), 1);
    return `${start} Q${f(a[0] + dx / 2 - (dy / size) * reach)} ${f(a[1] + dy / 2 + (dx / size) * reach)} ${f(b[0])} ${f(b[1])}`;
  }
  return `${start} L${f(b[0])} ${f(b[1])}`;
}

function angleArc(key: AngleKey, skeleton: Skeleton, toScreen: (p: V3) => V2) {
  const near = skeleton.sides[0];
  const [corner, first, second]: [V3, V3, V3] = {
    knee: [near.knee, near.hip, near.ankle],
    hip: [near.hip, add(near.hip, scale(skeleton.up, 30)), near.knee],
    torso: [near.hip, add(near.hip, [0, 30, 0]), add(near.hip, scale(skeleton.up, 30))],
    elbow: [near.elbow, near.shoulder, near.hand],
  }[key] as [V3, V3, V3];
  const at = toScreen(corner);
  const heading = (p: V3) => {
    const [x, y] = toScreen(p);
    return Math.atan2(y - at[1], x - at[0]);
  };
  const start = heading(first);
  let sweep = heading(second) - start;
  if (sweep > Math.PI) sweep -= 2 * Math.PI;
  if (sweep < -Math.PI) sweep += 2 * Math.PI;
  const radius = key === 'torso' ? 38 : 20;
  const on = (angle: number, r: number): V2 => [at[0] + r * Math.cos(angle), at[1] + r * Math.sin(angle)];
  const [a, b] = [on(start, radius), on(start + sweep, radius)];
  const edge = key === 'torso' ? `M${at.map((n) => n.toFixed(1)).join(' ')} L` : 'M';
  return {
    key,
    arc: `${edge}${a[0].toFixed(1)} ${a[1].toFixed(1)} A${radius} ${radius} 0 0 ${sweep > 0 ? 1 : 0} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,
    degrees: Math.round((Math.abs(sweep) * 180) / Math.PI / 5) * 5,
    label: on(start + sweep / 2, radius + 14),
  };
}

/** Finds a free spot around each body point for its number. */
function placeMarkers(targets: readonly V2[], obstacles: readonly { at: V2; r: number }[]): Diagram['markers'] {
  const taken = [...obstacles];
  return targets.map((target) => {
    let best = { at: target, score: -Infinity };
    for (const reach of [20, 27, 35, 44]) {
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const at: V2 = [target[0] + reach * Math.cos(angle), target[1] + reach * Math.sin(angle)];
        const edge = MARKER_RADIUS + 3;
        if (at[0] < edge || at[0] > DIAGRAM_WIDTH - edge || at[1] < edge || at[1] > DIAGRAM_HEIGHT - edge) continue;
        const room = Math.min(...taken.map((o) => distance(o.at, at) - o.r)) - MARKER_RADIUS;
        const score = Math.min(room, 5) - reach * 0.08;
        if (score > best.score) best = { at, score };
      }
    }
    taken.push({ at: best.at, r: MARKER_RADIUS + 4 });
    return { at: best.at, target };
  });
}

/** Turns a scene into flat drawing instructions for one camera view. */
export function layoutScene(scene: Scene, view: ViewId, options: Options): Diagram {
  const skeleton = buildSkeleton(scene.pose);
  const body = bodyShapes(skeleton);
  const muscles = options.muscles
    .filter(({ factor }) => factor >= 0.5)
    .sort((a, b) => a.factor - b.factor)
    .flatMap(({ muscle, factor }) => muscleShapes(skeleton, muscle, factor === 1 ? 'direct' : 'synergist'));
  const ghost = scene.ghost
    ? bodyShapes(buildSkeleton(scene.ghost), true).map((shape): Shape => ({ ...shape, lift: -300 }))
    : [];
  const shapes = [...ghost, ...scene.equipment, ...body, ...muscles];
  const { size, toScreen, depth } = fit(scene, shapes, view);
  const bodyDepth = depth(mix(skeleton.chest, skeleton.hip, 0.5));

  const marks = shapes
    .map((shape) => ({ shape, depth: average(pointsOf(shape).map(depth)) }))
    .sort((a, b) => a.depth + (a.shape.lift ?? 0) - (b.depth + (b.shape.lift ?? 0)))
    .map(({ shape, depth: at }) => draw(shape, toScreen, size, shape.tone === 'body' && at < bodyDepth - 6));

  // True angles only show in a straight side view.
  const angles =
    view === 'side' ? (options.angles ?? []).map((key) => angleArc(key, skeleton, toScreen)) : [];
  const obstacles = [
    ...body.flatMap((shape) =>
      shape.kind === 'hull'
        ? shape.balls.flatMap(({ at, r }, i, all) =>
            [0, 0.33, 0.66].map((t) => ({ at: toScreen(mix(at, all[(i + 1) % all.length]!.at, t)), r: r * size })),
          )
        : [],
    ),
    ...angles.map(({ label }) => ({ at: label, r: 14 })),
    ...(scene.path ? [0, 0.25, 0.5, 0.75, 1].map((t) => ({ at: toScreen(mix(scene.path!.from, scene.path!.to, t)), r: 4 })) : []),
  ];
  const targets = scene.anchors
    .slice(0, options.noteCount ?? 0)
    .map((anchor) => toScreen(anchorPoint(skeleton, anchor, depth)));

  return {
    marks,
    path: scene.path && loadPath(scene.path, options.barPath, toScreen),
    angles,
    markers: placeMarkers(targets, obstacles),
  };
}
