import type { MovementPattern } from '../../../db/types.ts';
import { fromChest, pair, type Pose, type Shape, type Sides, type Tone } from './figure.ts';
import { add, rotate, scale, unit, type Camera, type V3 } from './geometry.ts';

/**
 * One scene per `svgTemplateId`: how the body and equipment stand in space, in centimetres
 * (x forward, y up, z to the figure's right). Every camera view is drawn from the same scene.
 */
export interface Scene {
  /** The position worth studying, drawn solid. */
  pose: Pose;
  /** The other end of the rep, drawn faint. */
  ghost?: Pose;
  equipment: Shape[];
  /** First one is shown by default. */
  views: readonly ViewId[];
  /** Where the load travels, in the direction of effort. `bend` bows an arc sideways, in centimetres. */
  path?: { from: V3; to: V3; bend?: number };
  /** Body points that numbered notes refer to, in the order of `svgMeta.setupNotesAr`. */
  anchors: readonly Anchor[];
  /** Close-up on a small joint. */
  zoom?: { at: V3; height: number };
}

export type Anchor =
  | 'hands' | 'elbows' | 'shoulders' | 'chest' | 'back' | 'waist' | 'hips' | 'knees' | 'feet' | 'head';

export type ViewId = 'side' | 'oblique' | 'front' | 'back' | 'back_oblique' | 'top';

export const CAMERAS: Record<ViewId, Camera> = {
  side: { yaw: 0, pitch: 0 },
  oblique: { yaw: 38, pitch: 14 },
  front: { yaw: 90, pitch: 6 },
  back: { yaw: -90, pitch: 6 },
  back_oblique: { yaw: -40, pitch: 12 },
  top: { yaw: 0, pitch: 82 },
};

// --- Equipment ---

export const line = (tone: Tone, width: number, ...points: V3[]): Shape => ({ kind: 'line', tone, width, points });
export const disc = (tone: Tone, at: V3, r: number, normal: V3 = [0, 0, 1]): Shape => ({ kind: 'disc', tone, at, r, normal });

/** Cuboid seen from any side. `tilt` turns it around the sideways axis, in degrees. */
export function pad(at: V3, size: V3, tilt = 0, tone: Tone = 'pad'): Shape {
  const balls = [-0.5, 0.5].flatMap((x) =>
    [-0.5, 0.5].flatMap((y) =>
      [-0.5, 0.5].map((z) => ({
        at: add(at, rotate([x * size[0], y * size[1], z * size[2]], [0, 0, 1], tilt)),
        r: 1.4,
      })),
    ),
  );
  return { kind: 'hull', tone, balls };
}

const floor = (from: number, to: number, depth = 45): Shape => ({
  kind: 'hull',
  tone: 'floor',
  lift: -500,
  balls: [from, to].flatMap((x) => [-depth, depth].map((z) => ({ at: [x, -1, z] as V3, r: 0.6 }))),
});

function barbell(at: V3, { half = 78, plate = 21 } = {}): Shape[] {
  const [x, y, z] = at;
  const bar = line('steel', 2.6, [x, y, z - half], [x, y, z + half]);
  if (!plate) return [bar, disc('steel', [x, y, z + half], 1.6)];
  return [
    bar,
    ...[-1, 1].flatMap((side) => [
      disc('plate', [x, y, z + side * (half - 12)], plate),
      disc('plate', [x, y, z + side * (half - 8)], plate * 0.75),
    ]),
    disc('steel', [x, y, z + half], 2.4),
  ];
}

function dumbbell(at: V3, axis: V3 = [0, 0, 1]): Shape[] {
  const out = scale(unit(axis), 11);
  const [a, b] = [add(at, out), add(at, scale(out, -1))];
  return [
    line('steel', 3, a, b),
    ...[a, b].map((end): Shape => ({
      kind: 'hull',
      tone: 'plate',
      balls: [{ at: add(end, scale(out, 0.25)), r: 6 }, { at: add(end, scale(out, -0.25)), r: 6 }],
    })),
  ];
}
const dumbbells = (hands: Sides, axis?: V3) => pair(hands).flatMap((hand) => dumbbell(hand, axis));

const kettlebell = (hand: V3, down: V3 = [0, -1, 0]): Shape[] => [
  line('steel', 3.5, add(hand, [0, 0, 5]), add(hand, scale(down, 9))),
  line('steel', 3.5, add(hand, [0, 0, -5]), add(hand, scale(down, 9))),
  { kind: 'hull', tone: 'plate', balls: [{ at: add(hand, scale(down, 15)), r: 10 }] },
];

const cable = (from: V3, to: V3): Shape => line('cable', 1.2, from, to);
/** Upright cable column with its pulley at `at`. */
const column = (at: V3, top = 190): Shape[] => [
  line('frame', 5, [at[0], 0, at[2]], [at[0], top, at[2]]),
  disc('steel', at, 5),
];

/** Flat bench with its top at 45 cm. */
const bench = (from: number, to: number, width = 28): Shape[] => [
  pad([(from + to) / 2, 41, 0], [to - from, 7, width]),
  line('frame', 4, [from + 12, 37, 0], [from + 12, 0, 0]),
  line('frame', 4, [to - 12, 37, 0], [to - 12, 0, 0]),
];

/** Pad lying along the torso of `pose`: `gap` is the distance in front (+) or behind (-). */
function torsoPad(pose: Pose, gap: number, from = -52, to = 6, width = 26): Shape {
  const corners = [from, to].flatMap((up) =>
    [gap, gap + Math.sign(gap) * 6].flatMap((forward) =>
      [-width / 2, width / 2].map((side) => ({ at: fromChest(pose, up, forward, side), r: 1.4 })),
    ),
  );
  return { kind: 'hull', tone: 'pad', balls: corners };
}

// --- Shared positions ---

const STANDING: Pose = { hip: [-1, 92.4, 0], lean: 1, hands: [6, 83, 22], feet: [0, 8, 13] };
const v3 = (x: number, y: number, z: number): V3 => [x, y, z];

const GROUND_FLOOR = floor(-55, 60);

/** Back squats differ in where the bar sits and how far the torso leans. */
function squat(options: {
  hipX: number;
  lean: number;
  bar: [up: number, forward: number];
  hands?: [up: number, forward: number, side: number];
  elbows?: V3;
  extra?: (bar: V3) => Shape[];
}): Scene {
  const { hipX, lean, bar, hands = [...bar, 34], elbows = [-0.5, -1, 0.1], extra } = options;
  const place = (hip: V3, angle: number): Pose => {
    const pose: Pose = { hip, lean: angle, hands: [0, 0, 0], feet: [0, 8, 20], toes: [0.9, 0, 0.42], elbows };
    return { ...pose, hands: [fromChest(pose, ...hands), fromChest(pose, hands[0], hands[1], -hands[2])] };
  };
  const pose = place([hipX, 38, 0], lean);
  const ghost = place([-2, 90, 0], 4);
  const at = fromChest(pose, ...bar);
  return {
    pose,
    ghost,
    equipment: [GROUND_FLOOR, ...barbell(at), ...(extra?.(at) ?? [])],
    views: ['side', 'front', 'oblique'],
    path: { from: at, to: [at[0], fromChest(ghost, ...bar)[1], 0] },
    anchors: ['hands', 'hips', 'feet'],
  };
}

/** Presses on a flat bench: the bar touches at `touch` and locks out over the shoulders. */
function benchPress(options: { grip: number; touch: V3; elbows: V3; load?: 'bar' | 'dumbbells' }): Scene {
  const { grip, touch, elbows, load = 'bar' } = options;
  const base = { hip: v3(0, 54, 0), lean: -86, feet: v3(40, 8, 30), knees: v3(0.5, 1, 0.3), toes: v3(1, 0, 0.3) };
  const pose: Pose = { ...base, hands: [touch[0], touch[1], grip], elbows };
  const top: V3 = [-47, 113, load === 'bar' ? grip : 20];
  const isBar = load === 'bar';
  return {
    pose,
    ghost: { ...base, hands: top, elbows },
    equipment: [
      floor(-95, 65),
      ...bench(-88, 14),
      ...(isBar ? barbell(touch) : dumbbells(pose.hands)),
      ...(isBar ? [-50, 50].map((z) => line('frame', 4, [-66, 0, z], [-66, 104, z])) : []),
    ],
    views: ['oblique', 'side', 'top'],
    path: { from: isBar ? touch : [touch[0], touch[1], grip], to: isBar ? [top[0], top[1], 0] : top },
    anchors: ['hands', 'elbows', 'shoulders'],
  };
}

/** Pulls from the floor or blocks. `bar` is where the load starts. */
function deadlift(options: {
  hip: V3;
  lean: number;
  bar: V3;
  grip: number;
  feet?: V3;
  toes?: V3;
  rise?: number;
  extra?: Shape[];
  equipment?: (at: V3) => Shape[];
  views?: Scene['views'];
}): Scene {
  const { hip, lean, bar, grip, feet = [0, 8, 13], toes = [1, 0, 0.15], rise = 0 } = options;
  const elbows: V3 = [-0.4, 0, 1];
  const top: V3 = [9, 83 + rise, grip];
  return {
    pose: { hip, lean, hands: [bar[0], bar[1], grip], feet, toes, elbows, nod: -8 },
    ghost: { hip: [-1, 92.4 + rise - Math.max(0, feet[2] - 13) * 0.32, 0], lean: 0, hands: top, feet, toes, elbows },
    equipment: [GROUND_FLOOR, ...(options.equipment ?? barbell)(bar), ...(options.extra ?? [])],
    views: options.views ?? ['side', 'front', 'oblique'],
    path: { from: bar, to: [bar[0], top[1], 0] },
    anchors: ['hands', 'back', 'feet'],
  };
}

const hexBar = ([x, y]: V3): Shape[] => {
  const ring = [[-30, 24], [-10, 44], [16, 44], [36, 24], [36, -24], [16, -44], [-10, -44], [-30, -24], [-30, 24]];
  return [
    line('steel', 2.8, ...ring.map(([dx, z]): V3 => [x + dx!, y - 4, z!])),
    ...[-1, 1].flatMap((side) => [
      line('steel', 2.8, [x + 3, y - 4, side * 44], [x + 3, y - 4, side * 72]),
      line('steel', 3, [x - 8, y, side * 30], [x + 14, y, side * 30]),
      disc('plate', [x + 3, y - 4, side * 60], 21),
    ]),
  ];
};

const seated = (lean: number, hands: Sides, more: Partial<Pose> = {}): Pose => ({
  hip: [0, 55, 0], lean, hands, feet: [40, 8, 16], knees: [0.5, 1, 0.2], ...more,
});
/** Seat under a figure whose hip is at `hip`. */
const seat = ([x, y]: V3, length = 42): Shape[] => [
  pad([x + 8, y - 14, 0], [length, 7, 34]),
  line('frame', 4, [x + 8, y - 18, 0], [x + 8, 0, 0]),
];

const PRONE_KNEES: V3 = [0.2, -1, 0];

function build(): Record<string, Scene> {
  const highBar = squat({ hipX: -21, lean: 40, bar: [4, -9] });
  const pins = squat({
    hipX: -21,
    lean: 40,
    bar: [4, -9],
    extra: ([, y]) => [-52, 52].flatMap((z) => [
      line('frame', 4.5, [-34, 0, z], [-34, 150, z]),
      line('frame', 5, [-34, y - 4.5, z], [46, y - 4.5, z]),
    ]),
  });

  const flat = benchPress({ grip: 38, touch: [-31, 68, 0], elbows: [0.35, -1, 0.75] });
  const spoto = benchPress({ grip: 38, touch: [-32, 74, 0], elbows: [0.35, -1, 0.75] });

  // Incline press: the torso leans back against a 30 degree backrest.
  const inclineBase = { hip: v3(0, 54, 0), lean: -58, feet: v3(42, 8, 26), knees: v3(0.5, 1, 0.3) };
  const inclineBar = fromChest({ ...inclineBase, hands: [0, 0, 0] }, -10, 13);
  const incline: Pose = { ...inclineBase, hands: [inclineBar[0], inclineBar[1], 36], elbows: [0.4, -1, 0.6] };

  const floorBase = { hip: v3(0, 11, 0), lean: -90, feet: v3(48, 8, 14), knees: v3(0, 1, 0) };
  const floorPress: Pose = { ...floorBase, hands: [-37, 39, 36], elbows: [0.3, -1, 0.8] };

  const rowElbows: V3 = [-0.6, 1, 0.35];
  const rowBase = { hip: v3(-24, 82, 0), lean: 64, feet: v3(0, 8, 14), nod: -10 };
  const rowTop: V3 = [2, 80, 24];
  const machineRow = seated(6, [21, 86, 22], { hip: [-4, 56, 0], elbows: [-1, -0.35, 0.4], feet: [30, 14, 15] });
  const benchRow: Pose = { hip: [-24, 62, 0], lean: 50, hands: [-2, 64, 24], elbows: [-0.7, 1, 0.4], feet: [-54, 9, 16], knees: [1, -0.4, 0], toes: [0.95, -0.3, 0.1] };
  const cableRow: Pose = { hip: [0, 44, 0], lean: 0, hands: [20, 68, 7], elbows: [-1, -0.3, 0.3], feet: [76, 28, 11], knees: [0, 1, 0], toes: [0.25, 1, 0] };
  const oneArm: Pose = {
    hip: [-20, 84, 0], lean: 76, nod: -10, hands: [[2, 74, 22], [32, 48, -14]],
    elbows: [[-0.6, 1, 0.2], [-1, 0, -0.3]], feet: [[-26, 8, 24], [-46, 51, -10]],
    knees: [[1, 0, 0.1], [1, -0.7, 0]], toes: [[1, 0, 0.1], [-1, -0.2, 0]],
  };

  const overhead: Pose = { hip: [-1, 92.4, 0], lean: 0, hands: [2, 200, 23], elbows: [0.6, -0.4, 1], feet: [0, 8, 14] };
  const seatedPress = seated(-10, [-5, 108, 42], { elbows: [0.2, -1, 0.5] });
  const machinePress = seated(-8, [47, 92, 24], { hip: [0, 54, 0], elbows: [-0.6, -0.4, 1] });
  const dip: Pose = { hip: [-10, 67, 0], lean: 22, hands: [3, 95, 27], elbows: [-1, 0.4, 0.3], feet: [-42, 24, 8], knees: [1, -0.6, 0], toes: [-0.6, -1, 0] };

  const pullTop: Pose = { hip: [2, 136, 0], lean: -10, hands: [2, 214, 36], elbows: [-0.1, -1, 0.7], feet: [-28, 66, 7], knees: [1, -0.4, 0], toes: [-0.5, -1, 0] };
  const pulldown = seated(-16, [6, 114, 38], { elbows: [-0.4, -1, 0.5], feet: [36, 8, 16] });

  const split: Pose = { hip: [-8, 50, 0], lean: 14, hands: [4, 40, 26], elbows: [-1, 0, 0.2], feet: [[26, 8, 9], [-54, 46, -9]], knees: [[1, 0.3, 0], [0.4, -1, 0]], toes: [[1, 0, 0], [-1, -0.35, 0]] };
  const lunge: Pose = { hip: [-4, 50, 0], lean: 5, hands: [-2, 40, 26], elbows: [-1, 0, 0.2], feet: [[33, 8, 9], [-46, 15, -9]], knees: [[1, 0.3, 0], [0.4, -1, 0]], toes: [[1, 0, 0], [0.55, -1, 0]] };

  const hackToes: V3 = [0.85, 0.5, 0.15];
  const hack: Pose = { hip: [-4, 40, 0], lean: -32, hands: [-26, 92, 24], elbows: [0.6, -1, 0.5], feet: [40, 24, 16], knees: [0.4, 1, 0.3], toes: hackToes };
  const hackUp: V3 = [-19, 31, 0];
  const legPressToes: V3 = [-0.68, 0.72, 0.1];
  const legPress: Pose = { hip: [0, 32, 0], lean: -52, hands: [4, 26, 24], elbows: [-0.6, -0.5, 1], feet: [33, 68, 16], knees: [-0.6, 1, 0.25], toes: legPressToes };
  const legPressEnd: V3 = [58, 90, 16];
  const pendulum: Pose = { hip: [-20, 42, 0], lean: -12, hands: [-12, 100, 24], elbows: [0.6, -1, 0.5], feet: [20, 17, 17], knees: [1, 0.5, 0.3], toes: [0.95, 0.3, 0.15] };
  const pendulumTop: Pose = { ...pendulum, hip: [-14, 92, 0], lean: -4, hands: [-6, 150, 24] };

  const thrust: Pose = { hip: [8, 48, 0], lean: -89, nod: 25, hands: [10, 62, 30], elbows: [-0.2, -0.3, 1], feet: [50, 8, 18], knees: [0, 1, 0.2] };
  const legExtension = seated(-10, [-4, 52, 23], { hip: [0, 60, 0], elbows: [-1, 0, 0.6], feet: [82, 61, 10], knees: [0, 1, 0], toes: [0.35, 1, 0] });
  const legCurl: Pose = { hip: [0, 57, 0], lean: 90, nod: -15, hands: [66, 44, 22], elbows: [0.3, -0.2, 1], feet: [-42, 97, 9], knees: PRONE_KNEES, toes: [-1, 0.3, 0] };

  // --- Core ---
  const supine = (more: Partial<Pose>): Pose => ({ hip: [0, 11, 0], lean: -90, hands: [-50, 71, 16], feet: [42, 54, 10], knees: [-0.3, 1, 0], toes: [0.4, 1, 0], ...more });
  const hollow = supine({ lean: -70, nod: 18, hands: [-101, 50, 14], elbows: [0, -1, 0], feet: [81, 31, 7], knees: [0, 1, 0] });
  const rollout: Pose = { hip: [-10, 36, 0], lean: 74, hands: [91, 14, 12], elbows: [0, 0.2, 1], feet: [-76, 8, 9], knees: PRONE_KNEES, toes: [-0.5, -1, 0] };
  const pallof: Pose = { hip: [-6, 86, 0], lean: 5, hands: [52, 113, 2], elbows: [0, -0.5, 1], feet: [0, 8, 22], toes: [1, 0, 0.2] };
  const copenhagen: Pose = {
    hip: [0, 47, 0], frame: { up: [-1, 0.12, 0], forward: [0, 0, 1] }, hands: [[-52, 5, 30], [-14, 70, 7]],
    elbows: [[0, -1, 0], [0.2, 1, 0.3]], feet: [[82, 30, 0], [84, 51, 0]], knees: [0, 0, 1], toes: [0, 0.1, 1],
  };
  const star: Pose = {
    hip: [0, 42, 0], frame: { up: [-0.97, 0.24, 0], forward: [0, 0, 1] }, hands: [[-54, 5, 30], [-46, 131, 4]],
    elbows: [[0, -1, 0], [0, 0, -1]], feet: [[79, 10, 0], [66, 92, 0]], knees: [0, 0, 1], toes: [0, 0.1, 1],
  };
  const walk = (hands: Sides): Pose => ({ ...STANDING, hip: [0, 88, 0], hands, elbows: [-1, 0, 0.2], feet: [[22, 8, 9], [-24, 14, -9]], toes: [[1, 0, 0.1], [0.75, -0.65, -0.1]] });
  const hanging: Pose = { hip: [4, 104, 0], lean: -4, hands: [0, 214, 24], elbows: [0, 0, 1], feet: [6, 21, 7], knees: [1, 0, 0], toes: [0.5, -1, 0] };
  const legRaise: Pose = { ...hanging, hip: [12, 106, 0], lean: -14, feet: [94, 124, 7], knees: [0, 1, 0], toes: [0.5, 1, 0] };
  const kneel = { hip: v3(0, 49, 0), lean: 78, nod: -5 };
  const birdDog: Pose = {
    ...kneel, hands: [[106, 72, 16], [50, 3, -17]], elbows: [0, -1, 0.3], feet: [[-42, 8, 10], [-84, 57, -10]],
    knees: [[0.1, -1, 0], [0, -1, 0]], toes: [[-1, -0.3, 0], [-0.4, -1, 0]],
  };
  const flagBody = (angle: number): Pose => {
    const a = (angle * Math.PI) / 180;
    const along: V3 = [Math.cos(a), Math.sin(a), 0];
    const chest: V3 = [-38, 57, 0];
    return { hip: add(chest, scale(along, 50)), lean: -90 - angle, hands: [-72, 48, 13], elbows: [-0.2, 1, 0.5], feet: add(chest, add(scale(along, 134), [0, 0, 5])), knees: [-0.5, 1, 0], toes: [0.7, 0.7, 0], nod: 10 };
  };
  const getUp: Pose = {
    hip: [-2, 50, 0], lean: 0, hands: [[-1, 160, 20], [6, 52, -40]], elbows: [[0, 0, 1], [-0.6, -0.3, -1]],
    feet: [[38, 8, 12], [-42, 8, -11]], knees: [[1, 0.5, 0.1], [0.2, -1, 0]], toes: [[1, 0, 0.1], [-1, -0.25, 0]],
  };
  const chop = (hands: Sides, twist: number): Pose => ({ hip: [-6, 85, 0], lean: 8, twist, hands, elbows: [0.2, -1, 0.4], feet: [0, 8, 26], toes: [1, 0, 0.3] });
  const stir: Pose = { hip: [-8, 54, 0], lean: 58, hands: [63, 55, 9], elbows: [-0.3, -1, 0.35], feet: [-80, 12, 13], knees: [0, -1, 0], toes: [0.35, -1, 0] };
  const lSit: Pose = { hip: [2, 32, 0], lean: -2, hands: [6, 21, 24], elbows: [-1, 0, 0.3], feet: [86, 37, 6], knees: [0, 1, 0], toes: [0.8, 0.6, 0] };
  const declineBase = { hip: v3(0, 56, 0), feet: v3(54, 52, 10), knees: v3(0, 1, 0), toes: v3(0.7, -0.7, 0) };
  const crunch: Pose = { ...declineBase, lean: -68, nod: 26, hands: [0, 0, 0], elbows: [0.2, -0.6, 1] };
  const crunchPlate = fromChest(crunch, -8, 15);
  const crunchFlat: Pose = { ...declineBase, lean: -108, hands: [0, 0, 0], elbows: [0.2, -0.6, 1] };

  // --- Small muscles and arms ---
  const neckBase: Pose = { hip: [0, 54, 0], lean: -90, hands: [-74, 73, 12], elbows: [0.2, 1, 0.8], feet: [40, 8, 16], knees: [0.5, 1, 0.2] };
  const neckBack: Pose = { hip: [0, 54, 0], lean: 90, hands: [76, 66, 11], elbows: [0.3, 0.6, 1], feet: [-70, 14, 12], knees: PRONE_KNEES, toes: [0.3, -1, 0] };
  const wallLean: Pose = { hip: [-10, 86, 0], lean: -6, hands: [-4, 82, 23], feet: [24, 9, 10], knees: [1, 0.2, 0], toes: [0.8, 0.62, 0.05] };
  const calfRaise = seated(0, [38, 63, 11], { hip: [0, 57, 0], elbows: [-1, 0, 0.5], feet: [45, 23, 10], knees: [0.3, 1, 0], toes: [0.8, -0.6, 0] });
  const facePull: Pose = { hip: [-4, 91, 0], lean: -4, hands: [8, 162, 27], elbows: [-0.5, -0.1, 1], feet: [[14, 8, 12], [-20, 8, -12]] };
  const rotation = (hand: V3): Pose => ({ ...STANDING, hands: [hand, [8, 88, -20]], elbows: [[-0.6, -1, 0], [-1, 0, -0.2]] });
  const rearFly: Pose = { ...benchRow, hands: [16, 88, 76], elbows: [-0.2, 1, 0.1] };
  const lateral: Pose = { ...STANDING, lean: 5, hands: [12, 137, 76], elbows: [-0.5, 0.5, 0] };
  const adductor = seated(-14, [-2, 48, 24], { elbows: [-1, 0, 0.8], feet: [40, 12, 12], knees: [0.5, 1, 0.1] });
  const wristBase = { hip: v3(0, 50, 0), lean: 38, feet: v3(44, 8, 11), knees: v3(0.3, 1, 0), elbows: v3(-0.5, -1, 0.1), nod: 5 };
  const curl = (y: number, x: number, grip = 21): Pose => ({ ...STANDING, hands: [x, y, grip], elbows: [-0.45, -1, 0] });
  const curlTop: V3 = [23, 136, 20];
  const pushdown = (hands: V3): Pose => ({ ...STANDING, lean: 8, hands, elbows: [-1, -0.25, 0.15] });

  // --- Conditioning ---
  const sled: Pose = { hip: [-34, 76, 0], lean: 52, nod: -20, hands: [57, 80, 20], elbows: [0, -1, 0.3], feet: [[-34, 8, 9], [-92, 17, -9]], knees: [[1, 0.2, 0], [1, 0.2, 0]], toes: [[1, 0, 0], [0.7, -0.7, 0]] };
  const swingTop: Pose = { ...STANDING, hip: [-1, 92, 0], lean: -2, hands: [55, 128, 6], elbows: [0, -0.4, 1], feet: [0, 8, 18], toes: [1, 0, 0.3] };
  const swingBottom: Pose = { ...swingTop, hip: [-28, 74, 0], lean: 66, hands: [-22, 56, 4], nod: -12 };
  const rowerEnd: Pose = { hip: [-24, 40, 0], lean: -14, hands: [-8, 70, 13], elbows: [-1, -0.2, 0.4], feet: [58, 26, 10], knees: [0, 1, 0], toes: [0.5, 1, 0] };
  const rowerCatch: Pose = { ...rowerEnd, hip: [20, 40, 0], lean: 28, hands: [96, 66, 13], elbows: [0, -1, 0.3] };

  return {
    // Squat
    squat_side: highBar,
    squat_low_bar: squat({ hipX: -25, lean: 50, bar: [-4, -10] }),
    squat_front_rack: squat({ hipX: -19, lean: 22, bar: [3, 10], hands: [3, 12, 24], elbows: [1, 0.15, 0.1] }),
    squat_safety_bar: squat({
      hipX: -20, lean: 32, bar: [4, -8], hands: [-7, 15, 13], elbows: [0.2, -1, 0.3],
      extra: ([x, y]) => [-13, 13].map((z) => line('steel', 3, [x, y, z], [x + 14, y + 1, z], [x + 21, y - 10, z])),
    }),
    squat_pins: pins,

    // Bench
    bench_oblique: flat,
    bench_spoto: spoto,
    bench_close_grip: benchPress({ grip: 22, touch: [-27, 68, 0], elbows: [0.9, -1, 0.2] }),
    bench_dumbbell: benchPress({ grip: 36, touch: [-36, 72, 0], elbows: [0.3, -1, 0.7], load: 'dumbbells' }),
    bench_incline: {
      pose: incline,
      ghost: { ...incline, hands: [-38, 140, 36] },
      equipment: [
        floor(-75, 65), pad([4, 41, 0], [32, 7, 28], 6), torsoPad(incline, -10, -48, 30, 28), ...barbell(inclineBar),
        line('frame', 4, [-10, 38, 0], [-10, 0, 0]), line('frame', 4, [-46, 58, 0], [-34, 0, 0]),
      ],
      views: ['oblique', 'side', 'front'],
      path: { from: inclineBar, to: [-38, 140, 0] },
      anchors: ['hands', 'back', 'elbows'],
    },
    bench_floor: {
      pose: floorPress,
      ghost: { ...floorBase, hands: [-48, 70, 34], elbows: [0.3, -1, 0.8] },
      equipment: [floor(-90, 75), ...barbell([-37, 39, 0])],
      views: ['oblique', 'side', 'top'],
      path: { from: [-37, 39, 0], to: [-48, 70, 0] },
      anchors: ['hands', 'elbows', 'feet'],
    },

    // Deadlift
    deadlift_side: deadlift({ hip: [-30, 54, 0], lean: 55, bar: [7, 22, 0], grip: 22 }),
    deadlift_sumo: deadlift({ hip: [-19, 45, 0], lean: 40, bar: [6, 22, 0], grip: 13, feet: [0, 8, 44], toes: [0.7, 0, 0.7], views: ['oblique', 'side', 'front'] }),
    deadlift_deficit: deadlift({ hip: [-33, 57, 0], lean: 60, bar: [7, 22, 0], grip: 22, feet: [0, 13, 13], rise: 5, extra: [pad([5, 1.5, 0], [48, 5, 62])] }),
    deadlift_blocks: deadlift({ hip: [-25, 63, 0], lean: 45, bar: [8, 38, 0], grip: 22, extra: [-66, 66].map((z) => pad([8, 7, z], [44, 14, 20])) }),
    deadlift_trap_bar: deadlift({ hip: [-28, 50, 0], lean: 40, bar: [2, 28, 0], grip: 30, equipment: hexBar, views: ['oblique', 'side', 'front'] }),
    hinge_rdl: {
      ...deadlift({ hip: [-28, 79, 0], lean: 72, bar: [8, 36, 0], grip: 22 }),
      anchors: ['hips', 'hands', 'knees'],
    },

    // Rows
    row_bent_over: {
      pose: { ...rowBase, hands: rowTop, elbows: rowElbows },
      ghost: { ...rowBase, hands: [16, 45, 24], elbows: rowElbows },
      equipment: [GROUND_FLOOR, ...barbell([2, 80, 0])],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [16, 45, 0], to: [2, 80, 0] },
      anchors: ['back', 'elbows', 'hands'],
    },
    row_supported: {
      pose: machineRow,
      ghost: { ...machineRow, hands: [58, 94, 20] },
      equipment: [
        floor(-45, 90), ...seat([-4, 56, 0], 38), torsoPad(machineRow, 13, -32, 2),
        line('frame', 4, fromChest(machineRow, -16, 19), [40, 60, 0], [40, 0, 0]),
        ...[-22, 22].map((z) => line('steel', 3.4, [21, 78, z], [21, 94, z], [70, 60, z], [78, 0, z])),
        pad([32, 6, 0], [16, 4, 46]),
      ],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [58, 94, 22], to: [21, 86, 22] },
      anchors: ['chest', 'elbows', 'hands'],
    },
    row_incline_bench: {
      pose: benchRow,
      ghost: { ...benchRow, hands: [18, 34, 20] },
      equipment: [
        floor(-75, 60), torsoPad(benchRow, 11, -52, 8), ...dumbbells(benchRow.hands, [1, 0, 0]),
        line('frame', 4, [22, 70, 0], [34, 0, 0]), line('frame', 4, [-8, 38, 0], [-14, 0, 0]),
      ],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [18, 34, 24], to: [-2, 64, 24] },
      anchors: ['chest', 'elbows', 'feet'],
    },
    row_seated_cable: {
      pose: cableRow,
      ghost: { ...cableRow, lean: 10, hands: [66, 78, 7] },
      equipment: [
        floor(-35, 125), pad([-2, 30, 0], [52, 7, 34]), line('frame', 4, [-2, 26, 0], [-2, 0, 0]),
        pad([84, 28, 0], [5, 26, 44]), cable([20, 68, 0], [118, 62, 0]), ...column([118, 62, 0], 110),
        line('steel', 3, [20, 68, 8], [20, 68, -8]),
      ],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [66, 78, 7], to: [20, 68, 7] },
      anchors: ['back', 'elbows', 'hands'],
    },
    row_one_arm: {
      pose: oneArm,
      ghost: { ...oneArm, hands: [[30, 34, 21], [32, 48, -14]] },
      equipment: [floor(-60, 60), pad([-4, 41, -14], [104, 7, 26]), line('frame', 4, [-46, 37, -14], [-46, 0, -14]), line('frame', 4, [38, 37, -14], [38, 0, -14]), ...dumbbell([2, 74, 22], [1, 0, 0])],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [30, 34, 22], to: [2, 74, 22], bend: -6 },
      anchors: ['back', 'elbows', 'hands'],
    },

    // Vertical pulls
    pull_up: {
      pose: pullTop,
      ghost: { ...pullTop, hip: [2, 107, 0], lean: 0, feet: [-20, 30, 7] },
      equipment: [...barbell([2, 214, 0], { half: 62, plate: 0 }), ...[-62, 62].map((z) => line('frame', 5, [2, 60, z], [2, 214, z]))],
      views: ['back_oblique', 'side', 'front'],
      path: { from: [18, 157, 0], to: [18, 186, 0] },
      anchors: ['hands', 'elbows', 'chest'],
    },
    pulldown: {
      pose: pulldown,
      ghost: { ...pulldown, lean: -6, hands: [6, 160, 38] },
      equipment: [
        floor(-45, 65), ...seat([0, 55, 0]), pad([32, 66, 0], [14, 9, 42]), line('frame', 4, [52, 0, 0], [52, 66, 0], [34, 66, 0]),
        ...barbell([6, 114, 0], { half: 56, plate: 0 }), cable([6, 114, 0], [6, 200, 0]), disc('steel', [6, 200, 0], 6),
        line('frame', 5, [6, 206, 0], [58, 206, 0], [58, 0, 0]),
      ],
      views: ['back_oblique', 'side'],
      path: { from: [6, 160, 0], to: [6, 114, 0] },
      anchors: ['hands', 'elbows', 'knees'],
    },

    // Presses
    press_overhead: {
      pose: overhead,
      ghost: { ...overhead, lean: -5, hands: [9, 143, 23], elbows: [0.7, -1, 0.2] },
      equipment: [floor(-45, 55), ...barbell([2, 200, 0], { plate: 17 })],
      views: ['oblique', 'side', 'front'],
      path: { from: [11, 143, 0], to: [2, 200, 0] },
      anchors: ['hands', 'waist', 'feet'],
    },
    press_seated: {
      pose: seatedPress,
      ghost: { ...seatedPress, hands: [-9, 163, 22] },
      equipment: [floor(-45, 62), ...seat([0, 55, 0]), torsoPad(seatedPress, -10, -46, 4), line('frame', 4, [-28, 70, 0], [-14, 0, 0]), ...dumbbells(seatedPress.hands)],
      views: ['oblique', 'front', 'side'],
      path: { from: [-5, 108, 42], to: [-9, 163, 22], bend: -8 },
      anchors: ['back', 'elbows', 'feet'],
    },
    press_machine: {
      pose: machinePress,
      ghost: { ...machinePress, hands: [17, 89, 30], elbows: [-1, -0.3, 0.7] },
      equipment: [
        floor(-45, 70), ...seat([0, 54, 0]), torsoPad(machinePress, -10, -48, 14), line('frame', 5, [-26, 78, 0], [-30, 0, 0]),
        ...[-24, 24].map((z) => line('steel', 3.4, [47, 84, z], [47, 101, z], [16, 136, z * 1.6], [-30, 146, z])),
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: [17, 89, 26], to: [47, 92, 24] },
      anchors: ['back', 'hands', 'elbows'],
    },
    dip: {
      pose: dip,
      ghost: { ...dip, hip: [-4, 106, 0], lean: 8, feet: [-32, 60, 8] },
      equipment: [...[-27, 27].flatMap((z) => [line('steel', 3.6, [-22, 95, z], [32, 95, z]), line('frame', 4, [28, 95, z], [28, 20, z])])],
      views: ['side', 'oblique', 'front'],
      path: { from: [24, 112, 0], to: [24, 152, 0] },
      anchors: ['shoulders', 'elbows', 'chest'],
    },

    // Single leg and machines for legs
    lunge_split: {
      pose: split,
      ghost: { ...split, hip: [-6, 80, 0], lean: 8, hands: [4, 71, 26] },
      equipment: [floor(-80, 55), pad([-58, 34, 0], [32, 7, 44]), line('frame', 4, [-58, 30, 0], [-58, 0, 0]), ...dumbbells(split.hands, [1, 0, 0])],
      views: ['side', 'oblique', 'front'],
      path: { from: [36, 52, 0], to: [36, 82, 0] },
      anchors: ['hips', 'knees', 'feet'],
    },
    lunge_walking: {
      pose: lunge,
      ghost: { ...lunge, hip: [30, 90, 0], hands: [33, 80, 26], feet: [[33, 8, 9], [28, 10, -9]], toes: [1, 0, 0.1] },
      equipment: [floor(-70, 70), ...dumbbells(lunge.hands, [1, 0, 0])],
      views: ['side', 'oblique', 'front'],
      path: { from: [-4, 50, 0], to: [30, 90, 0], bend: 5 },
      anchors: ['waist', 'knees', 'feet'],
    },
    hack_squat: {
      pose: hack,
      ghost: { ...hack, hip: add(hack.hip, hackUp), hands: add([-26, 92, 24], hackUp) },
      equipment: [
        floor(-80, 80), torsoPad(hack, -10, -54, 26, 36), pad([48, 14, 0], [44, 5, 60], 30),
        ...[-26, 26].map((z) => line('frame', 5, [44, 2, z], [-68, 176, z])),
        ...[-14, 14].map((z) => pad(fromChest(hack, 9, 2, z), [12, 7, 9], 32)),
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: fromChest(hack, 0, 18), to: add(fromChest(hack, 0, 18), hackUp) },
      anchors: ['back', 'knees', 'feet'],
    },
    leg_press: {
      pose: legPress,
      ghost: { ...legPress, feet: legPressEnd },
      equipment: [
        floor(-65, 110), torsoPad(legPress, -10, -50, 26, 36), pad([6, 19, 0], [30, 6, 36], 8), pad([42, 76, 0], [6, 46, 60], 45),
        ...[-28, 28].map((z) => line('frame', 5, [14, 34, z], [104, 124, z])), line('frame', 4, [-30, 36, 0], [-24, 0, 0]),
        ...[-34, 34].map((z) => disc('plate', [58, 84, z], 18)),
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: [48, 60, 0], to: [72, 84, 0] },
      anchors: ['hips', 'knees', 'feet'],
    },
    pendulum_squat: {
      pose: pendulum,
      ghost: pendulumTop,
      equipment: [
        floor(-85, 60), torsoPad(pendulum, -10, -50, 24, 36), pad([28, 6, 0], [46, 5, 60], 17),
        ...[-26, 26].map((z) => line('frame', 4.5, [-78, 0, z], [-78, 128, z])),
        ...[-22, 22].map((z) => line('steel', 4, [-78, 128, z], fromChest(pendulum, 10, -12, z))),
        ...[-14, 14].map((z) => pad(fromChest(pendulum, 9, 2, z), [12, 7, 9], 12)),
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: fromChest(pendulum, 0, 20), to: fromChest(pendulumTop, 0, 20), bend: 7 },
      anchors: ['back', 'knees', 'feet'],
    },
    hip_thrust: {
      pose: thrust,
      ghost: { ...thrust, hip: [-2, 22, 0], lean: -58, hands: [6, 36, 30] },
      equipment: [floor(-85, 75), pad([-48, 20, 0], [26, 38, 90]), ...barbell([10, 62, 0])],
      views: ['side', 'oblique', 'front'],
      path: { from: [6, 36, 0], to: [10, 62, 0], bend: 4 },
      anchors: ['back', 'hips', 'feet'],
    },
    leg_extension: {
      pose: legExtension,
      ghost: { ...legExtension, feet: [34, 20, 10], toes: [1, 0.1, 0] },
      equipment: [
        floor(-45, 95), pad([12, 47, 0], [56, 8, 40]), torsoPad(legExtension, -10, -48, 6, 34), line('frame', 5, [8, 42, 0], [8, 0, 0]),
        line('steel', 4, [44, 56, 22], [78, 68, 22]), { kind: 'hull', tone: 'plate', balls: [-18, 18].map((z) => ({ at: [78, 68, z] as V3, r: 5 })) },
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: [42, 14, 10], to: [90, 58, 10], bend: 16 },
      anchors: ['back', 'knees', 'feet'],
    },
    leg_curl: {
      pose: legCurl,
      ghost: { ...legCurl, feet: [-84, 58, 9], toes: [-0.5, -1, 0] },
      equipment: [
        floor(-95, 90), pad([22, 42, 0], [112, 8, 38]), line('frame', 5, [-14, 38, 0], [-14, 0, 0]), line('frame', 5, [54, 38, 0], [54, 0, 0]),
        line('steel', 4, [-40, 52, 20], [-34, 92, 20]), { kind: 'hull', tone: 'plate', balls: [-18, 18].map((z) => ({ at: [-33, 95, z] as V3, r: 5 })) },
      ],
      views: ['side', 'oblique', 'top'],
      path: { from: [-86, 68, 9], to: [-50, 104, 9], bend: 9 },
      anchors: ['hips', 'knees', 'feet'],
    },

    // Core
    core_dead_bug: {
      pose: supine({ hands: [[-50, 71, 18], [-108, 22, -18]], elbows: [0, 0, 1], feet: [[84, 18, 10], [42, 54, -10]] }),
      ghost: supine({ elbows: [0, 0, 1] }),
      equipment: [floor(-115, 100)],
      views: ['side', 'oblique', 'top'],
      anchors: ['back', 'feet', 'hands'],
    },
    core_rollout: {
      pose: rollout,
      ghost: { ...rollout, hip: [-36, 49, 0], lean: 58, hands: [26, 18, 12] },
      equipment: [floor(-95, 115), disc('plate', [91, 12, 0], 11), line('steel', 3, [91, 12, 15], [91, 12, -15]), pad([-46, 0.5, 0], [30, 2, 40])],
      views: ['side', 'oblique'],
      path: { from: [100, 34, 0], to: [44, 38, 0] },
      anchors: ['back', 'hips', 'hands'],
    },
    core_pallof: {
      pose: pallof,
      ghost: { ...pallof, hands: [16, 112, 2], elbows: [-0.3, -0.6, 1] },
      equipment: [floor(-40, 70, 70), cable([52, 113, 0], [50, 113, -92]), ...column([50, 113, -92], 170)],
      views: ['oblique', 'front', 'side'],
      path: { from: [16, 112, 2], to: [52, 113, 2] },
      anchors: ['hands', 'waist', 'feet'],
    },
    core_copenhagen: {
      pose: copenhagen,
      equipment: [floor(-85, 110), pad([88, 43, 0], [46, 7, 40]), line('frame', 4, [100, 39, 0], [100, 0, 0])],
      views: ['side', 'oblique', 'top'],
      anchors: ['hips', 'knees', 'elbows'],
    },
    core_side_star: {
      pose: star,
      ghost: { ...star, hands: [[-54, 5, 30], [-14, 66, 6]], elbows: [[0, -1, 0], [0.2, 1, 0.3]], feet: [[79, 10, 0], [80, 19, 0]] },
      equipment: [floor(-85, 100)],
      views: ['side', 'oblique', 'top'],
      anchors: ['hips', 'feet', 'elbows'],
    },
    core_hollow_hold: {
      pose: hollow,
      ghost: supine({ hands: [-50, 71, 16], elbows: [0, 0, 1] }),
      equipment: [floor(-120, 105)],
      views: ['side', 'oblique'],
      anchors: ['back', 'feet', 'head'],
    },
    core_bird_dog: {
      pose: birdDog,
      ghost: { ...kneel, hands: [50, 3, 17], elbows: [0, 0, 1], feet: [-42, 8, 10], knees: [0.1, -1, 0], toes: [-1, -0.3, 0] },
      equipment: [floor(-95, 115)],
      views: ['side', 'oblique', 'top'],
      anchors: ['waist', 'feet', 'hands'],
    },
    core_dragon_flag: {
      pose: flagBody(24),
      ghost: flagBody(68),
      equipment: [floor(-90, 90), ...bench(-84, 18)],
      views: ['side', 'oblique'],
      path: { from: flagBody(66).feet as V3, to: flagBody(28).feet as V3, bend: 16 },
      anchors: ['hands', 'hips', 'feet'],
    },
    core_get_up: {
      pose: getUp,
      equipment: [floor(-65, 65), ...kettlebell([-1, 160, 20], [-0.9, 0.3, 0.2])],
      views: ['oblique', 'side', 'front'],
      anchors: ['hands', 'waist', 'knees'],
    },
    core_woodchop: {
      pose: chop([[30, 92, 26], [30, 94, 20]], -32),
      ghost: chop([[26, 168, -30], [26, 166, -36]], 32),
      equipment: [floor(-45, 60, 70), cable([30, 93, 23], [16, 186, -92]), ...column([16, 186, -92], 192)],
      views: ['front', 'oblique', 'side'],
      path: { from: [28, 170, -34], to: [30, 96, 26], bend: 10 },
      anchors: ['hands', 'waist', 'feet'],
    },
    core_stir_pot: {
      pose: stir,
      equipment: [floor(-95, 85), { kind: 'hull', tone: 'pad', balls: [{ at: [46, 25, 0], r: 26 }] }],
      views: ['side', 'oblique'],
      anchors: ['elbows', 'back', 'feet'],
    },
    core_l_sit: {
      pose: lSit,
      equipment: [floor(-40, 105), ...[-24, 24].flatMap((z) => [line('steel', 3.6, [-14, 21, z], [26, 21, z]), line('frame', 3.4, [-10, 21, z], [-10, 0, z]), line('frame', 3.4, [22, 21, z], [22, 0, z])])],
      views: ['side', 'oblique', 'front'],
      anchors: ['shoulders', 'knees', 'hands'],
    },
    core_leg_raise: {
      pose: legRaise,
      ghost: hanging,
      equipment: [...barbell([0, 214, 0], { half: 48, plate: 0 })],
      views: ['side', 'oblique', 'front'],
      path: { from: [20, 26, 7], to: [96, 112, 7], bend: 24 },
      anchors: ['hands', 'hips', 'feet'],
    },
    core_decline_crunch: {
      pose: { ...crunch, hands: add(crunchPlate, [0, 0, 13]) },
      ghost: { ...crunchFlat, hands: add(fromChest(crunchFlat, -8, 15), [0, 0, 13]) },
      equipment: [
        floor(-80, 75), torsoPad(crunchFlat, -10, -60, 28), line('frame', 4, [4, 40, 0], [16, 0, 0]), line('frame', 4, [-56, 26, 0], [-56, 0, 0]),
        disc('plate', crunchPlate, 14, fromChest({ ...crunch, hip: [0, 0, 0] }, -50, 1)),
        { kind: 'hull', tone: 'pad', balls: [-16, 16].map((z) => ({ at: [48, 64, z] as V3, r: 5 })) }, line('frame', 4, [16, 0, 0], [48, 58, 0]),
      ],
      views: ['side', 'oblique'],
      path: { from: fromChest(crunchFlat, 24, 18), to: fromChest(crunch, 30, 20), bend: -6 },
      anchors: ['waist', 'hands', 'feet'],
    },
    carry_suitcase: {
      pose: walk([[4, 79, 25], [10, 84, -30]]),
      equipment: [floor(-50, 55), ...kettlebell([4, 79, 25])],
      views: ['front', 'oblique', 'side'],
      anchors: ['hands', 'waist', 'shoulders'],
    },
    carry_farmers: {
      pose: walk([4, 79, 26]),
      equipment: [floor(-50, 55), ...dumbbells([4, 79, 26], [1, 0, 0])],
      views: ['oblique', 'front', 'side'],
      anchors: ['hands', 'shoulders', 'feet'],
    },

    // Neck, lower leg, shoulder and arm isolation
    neck_curl: {
      pose: { ...neckBase, nod: 28 },
      ghost: { ...neckBase, nod: -16, hands: [-78, 60, 12] },
      equipment: [floor(-95, 60), ...bench(-52, 24), disc('plate', [-73, 72, 0], 10, [-0.2, 1, 0])],
      views: ['side', 'oblique'],
      path: { from: [-86, 60, 0], to: [-70, 82, 0], bend: -5 },
      anchors: ['hands', 'back', 'head'],
      zoom: { at: [-38, 56, 0], height: 104 },
    },
    neck_extension: {
      pose: { ...neckBack, nod: -26 },
      ghost: { ...neckBack, nod: 26, hands: [78, 50, 11] },
      equipment: [floor(-85, 95), ...bench(-28, 50), disc('plate', [73, 72, 0], 10, [-0.3, 1, 0])],
      views: ['side', 'oblique'],
      path: { from: [90, 48, 0], to: [82, 80, 0], bend: 5 },
      anchors: ['hands', 'chest', 'head'],
      zoom: { at: [38, 56, 0], height: 104 },
    },
    tibialis_raise: {
      pose: wallLean,
      ghost: { ...wallLean, toes: [1, 0, 0.05] },
      equipment: [floor(-40, 60), pad([-29, 85, 0], [8, 170, 80])],
      views: ['side', 'oblique', 'front'],
      path: { from: [47, 8, 0], to: [42, 24, 0], bend: 2 },
      anchors: ['feet', 'knees'],
      zoom: { at: [10, 34, 0], height: 84 },
    },
    calf_raise_seated: {
      pose: calfRaise,
      ghost: { ...calfRaise, feet: [43, 11, 10], toes: [0.95, 0.35, 0] },
      equipment: [
        floor(-35, 75), ...seat([0, 57, 0], 38), pad([60, 5, 0], [16, 9, 40]), pad([34, 72, 0], [20, 8, 40]),
        line('steel', 4, [34, 77, 0], [82, 60, 0], [82, 0, 0]), disc('plate', [66, 72, 24], 13),
      ],
      views: ['side', 'oblique'],
      path: { from: [28, 14, 0], to: [30, 30, 0] },
      anchors: ['knees', 'feet'],
      zoom: { at: [34, 48, 0], height: 108 },
    },
    pull_face: {
      pose: facePull,
      ghost: { ...facePull, hands: [50, 154, 7], elbows: [0, -1, 0.5] },
      equipment: [
        floor(-45, 115), cable([8, 162, 27], [30, 158, 0]), cable([8, 162, -27], [30, 158, 0]), cable([30, 158, 0], [105, 158, 0]), ...column([105, 158, 0], 185),
      ],
      views: ['oblique', 'side', 'back_oblique'],
      path: { from: [54, 156, 27], to: [10, 162, 27] },
      anchors: ['hands', 'elbows', 'waist'],
    },
    rotation_external: {
      pose: rotation([18, 113, 46]),
      ghost: rotation([31, 113, 2]),
      equipment: [floor(-40, 55, 70), cable([18, 113, 46], [26, 113, -92]), ...column([26, 113, -92], 165), pad([1, 118, 25], [7, 12, 3])],
      views: ['oblique', 'front', 'top'],
      path: { from: [33, 113, 2], to: [20, 113, 48], bend: 6 },
      anchors: ['elbows', 'hands', 'shoulders'],
    },
    raise_rear_delt: {
      pose: rearFly,
      ghost: { ...rearFly, hands: [18, 36, 18] },
      equipment: [
        floor(-75, 60), torsoPad(rearFly, 11, -52, 8), ...dumbbells(rearFly.hands, [1, 0, 0]),
        line('frame', 4, [22, 70, 0], [34, 0, 0]), line('frame', 4, [-8, 38, 0], [-14, 0, 0]),
      ],
      views: ['back_oblique', 'front', 'side'],
      path: { from: [18, 36, 22], to: [16, 86, 76], bend: 14 },
      anchors: ['chest', 'elbows', 'hands'],
    },
    raise_lateral: {
      pose: lateral,
      ghost: { ...lateral, hands: [10, 83, 25] },
      equipment: [floor(-45, 55, 60), ...dumbbells(lateral.hands, [1, 0, 0])],
      views: ['front', 'oblique', 'side'],
      path: { from: [10, 84, 34], to: [12, 134, 82], bend: 12 },
      anchors: ['hands', 'elbows', 'shoulders'],
    },
    adductor_machine: {
      pose: adductor,
      ghost: { ...adductor, feet: [32, 12, 52], knees: [0.4, 0.8, 0.8], toes: [0.8, 0, 0.6] },
      equipment: [floor(-45, 62, 60), ...seat([0, 55, 0]), torsoPad(adductor, -10, -48, 6, 34), ...[-6, 6].map((z) => pad([34, 56, z], [18, 14, 3]))],
      views: ['front', 'oblique', 'top'],
      path: { from: [40, 40, 44], to: [40, 40, 16] },
      anchors: ['knees', 'back', 'hips'],
    },
    curl_wrist: {
      pose: { ...wristBase, hands: [53, 66, 11] },
      ghost: { ...wristBase, hands: [54, 52, 11] },
      equipment: [floor(-35, 80), ...bench(-24, 24, 32), ...barbell([54, 67, 0], { half: 36, plate: 9 })],
      views: ['side', 'oblique', 'front'],
      path: { from: [66, 48, 0], to: [64, 74, 0], bend: 4 },
      anchors: ['elbows', 'hands'],
      zoom: { at: [28, 60, 0], height: 116 },
    },
    curl_reverse: {
      pose: curl(130, 28),
      ghost: curl(84, 14),
      equipment: [floor(-45, 60), ...barbell([28, 130, 0], { half: 50, plate: 13 })],
      views: ['side', 'oblique', 'front'],
      path: { from: [14, 84, 0], to: [28, 130, 0], bend: 14 },
      anchors: ['elbows', 'hands', 'waist'],
    },
    curl_dumbbell: {
      pose: { ...curl(136, 23), hands: curlTop },
      ghost: curl(84, 12),
      equipment: [floor(-45, 60), ...dumbbells(curlTop)],
      views: ['side', 'oblique', 'front'],
      path: { from: [12, 84, 20], to: curlTop, bend: 16 },
      anchors: ['elbows', 'hands', 'waist'],
    },
    pushdown: {
      pose: pushdown([19, 83, 13]),
      ghost: pushdown([32, 124, 11]),
      equipment: [floor(-45, 60), cable([19, 86, 0], [32, 196, 0]), line('steel', 3, [19, 83, 16], [19, 88, 0], [19, 83, -16]), ...column([44, 194, 0], 200), line('frame', 4, [32, 200, 0], [44, 200, 0])],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [32, 124, 0], to: [19, 86, 0], bend: 7 },
      anchors: ['elbows', 'hands', 'waist'],
    },

    // Conditioning
    sled_push: {
      pose: sled,
      equipment: [
        floor(-110, 115), pad([74, 6, 0], [66, 6, 56]), ...[-20, 20].map((z) => line('frame', 4.5, [59, 8, z], [57, 98, z])),
        line('frame', 4.5, [94, 8, 0], [94, 46, 0]), disc('plate', [94, 24, 8], 16),
      ],
      views: ['side', 'oblique', 'front'],
      path: { from: [62, 116, 0], to: [102, 116, 0] },
      anchors: ['hands', 'back', 'feet'],
    },
    swing_kettlebell: {
      pose: swingTop,
      ghost: swingBottom,
      equipment: [floor(-60, 85), ...kettlebell([55, 128, 0], [1, 0.05, 0])],
      views: ['side', 'oblique', 'front'],
      path: { from: [-22, 46, 0], to: [62, 112, 0], bend: 26 },
      anchors: ['hips', 'hands', 'feet'],
    },
    rower: {
      pose: rowerEnd,
      ghost: rowerCatch,
      equipment: [
        floor(-65, 135), line('frame', 6, [-55, 20, 0], [100, 20, 0]), line('frame', 4, [-50, 18, 0], [-50, 0, 0]), pad([-24, 27, 0], [28, 5, 28]),
        pad([64, 24, 0], [5, 30, 40], 25), cable([-8, 70, 0], [108, 48, 0]), line('steel', 3, [-8, 70, 17], [-8, 70, -17]),
        disc('plate', [116, 34, 0], 24), line('frame', 4, [116, 34, 0], [116, 0, 0]),
      ],
      views: ['side', 'oblique', 'back_oblique'],
      path: { from: [92, 74, 0], to: [0, 78, 0] },
      anchors: ['feet', 'back', 'hands'],
    },
    stand: {
      pose: STANDING,
      equipment: [GROUND_FLOOR],
      views: ['side', 'oblique', 'front'],
      anchors: [],
    },
  };
}

export const SCENES: Readonly<Record<string, Scene>> = build();

/** Diagram for exercises without one of their own, such as custom ones. */
export const PATTERN_SCENE: Record<MovementPattern, string> = {
  squat: 'squat_side',
  hinge: 'hinge_rdl',
  horizontal_push: 'bench_oblique',
  vertical_push: 'press_overhead',
  horizontal_pull: 'row_bent_over',
  vertical_pull: 'pull_up',
  lunge: 'lunge_walking',
  carry: 'carry_farmers',
  isolation: 'curl_dumbbell',
  core_anti_extension: 'core_dead_bug',
  core_rotation: 'core_pallof',
  conditioning: 'swing_kettlebell',
  mobility: 'stand',
  prehab: 'stand',
};

export function sceneFor(templateId: string, pattern: MovementPattern): Scene {
  return SCENES[templateId] ?? SCENES[PATTERN_SCENE[pattern]] ?? SCENES.stand!;
}

