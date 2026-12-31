import { buildSkeleton, type Pose, type Shape } from '../../exercises/visual/figure.ts';
import { add, cross, rotate, scale, unit, type Camera, type V3 } from '../../exercises/visual/geometry.ts';
import { disc, line, pad } from '../../exercises/visual/scenes.ts';
import type { Arrow, StretchScene } from './stretchLayout.ts';

// One scene per warm-up move or stretch, in centimetres: x forward, y up, z to the figure's right.
// Pairs are [right, left]. A flat foot on the floor has its ankle at y = 8. One-sided drills are
// drawn working the right side, except where the figure lies on it.

const STAND = 'واقف';
const LYING = 'نايم على ضهرك';
const KNEELING = 'على ركبتك';
const CLOSE_UP = 'لقطة قريبة للإيد';

const SIDE: Camera = { yaw: 0, pitch: 0 };

// --- Arrows and props ---

/** Line from one point to another. `bend` moves its middle. */
function curve(from: V3, to: V3, bend: V3 = [0, 0, 0]): V3[] {
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const out = 4 * t * (1 - t);
    return add(add(scale(from, 1 - t), scale(to, t)), scale(bend, out));
  });
}
const arrow = (from: V3, to: V3, bend?: V3): Arrow => ({ points: curve(from, to, bend) });
const both = (from: V3, to: V3, bend?: V3): Arrow => ({ points: curve(from, to, bend), double: true });

/** Part of a circle around `center`, starting at direction `a` and turning towards `b`. */
const arc = (center: V3, r: number, a: V3, b: V3, from: number, to: number): Arrow => ({
  points: Array.from({ length: 25 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return add(center, add(scale(a, r * Math.cos(angle)), scale(b, r * Math.sin(angle))));
  }),
});

const floor = (from: number, to: number, depth = 26): Shape => ({
  kind: 'hull', tone: 'floor', lift: -500,
  balls: [from, to].flatMap((x) => [-depth, depth].map((z) => ({ at: [x, -1, z] as V3, r: 0.6 }))),
});
/** Wall facing the figure, with its surface at `x`. */
const wall = (x: number, height = 175): Shape => ({ ...pad([x + 3, height / 2, 0], [4, height, 56]), lift: -200 });
/** See-through panel, for walls that would hide the body. */
const glass = (at: V3, size: V3): Shape => ({ ...pad(at, size, 0, 'plate'), lift: -300 });
const post = (x: number, z = 0, height = 175): Shape => line('frame', 5, [x, 0, z], [x, height, z]);
const band = (...points: V3[]): Shape => line('cable', 2.2, ...points);

const kneeOf = (pose: Pose, side: 0 | 1 = 0): V3 => buildSkeleton(pose).sides[side].knee;

// --- Hand close-up ---

interface HandOptions {
  wrist: V3;
  /** Where the fingers point, where the palm faces, and where the forearm comes from. */
  fingers: V3;
  palm: V3;
  elbow: V3;
  /** 0 is an open hand and 1 a fist. */
  curl?: number;
  /** Angle between neighbouring fingers. */
  spread?: number;
  thumb?: 1 | -1;
  highlight?: 'inner' | 'outer' | 'all';
}

/** A hand about four times life size. Returns the fingertips too, so a band can go around them. */
function hand({ wrist, fingers, palm, elbow, curl = 0, spread = 4, thumb = 1, highlight }: HandOptions) {
  const d = unit(fingers);
  const n = unit(palm);
  const across = scale(cross(d, n), thumb);
  const at = (along: number, side: number, out = 0) =>
    add(wrist, add(scale(d, along), add(scale(across, side), scale(n, out))));
  const hull = (tone: Shape['tone'], lift: number, ...balls: { at: V3; r: number }[]): Shape => ({ kind: 'hull', tone, lift, balls });
  const bend = (v: V3, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return add(scale(v, Math.cos(angle)), scale(n, Math.sin(angle)));
  };
  const arm = unit(add(elbow, scale(wrist, -1)));
  const along = (t: number, out = 0) => add(add(wrist, scale(add(elbow, scale(wrist, -1)), t)), scale(n, out));
  const joints: V3[] = [];
  const digits = [1.5, 0.5, -0.5, -1.5].flatMap((slot) => {
    const long = slot === 1.5 ? 0.95 : slot === -1.5 ? 0.78 : 1;
    const way = unit(add(d, scale(across, Math.tan((slot * spread * Math.PI) / 180))));
    const base = at(37, slot * 9.5);
    const middle = add(base, scale(bend(way, curl * 85), 19 * long));
    const tip = add(middle, scale(bend(way, curl * 185), 17 * long));
    joints.push(add(middle, scale(bend(way, curl * 185), 7)));
    return [hull('body', 1, { at: base, r: 5.4 }, { at: middle, r: 5 }), hull('body', 2, { at: middle, r: 5 }, { at: tip, r: 4 })];
  });
  const thumbBase = at(9, 15);
  const thumbWay = unit(add(scale(d, 0.7), add(scale(across, curl > 0.5 ? 0.1 : 0.5 + spread * 0.03), scale(n, 0.15 + curl))));
  const thumbTip = add(thumbBase, scale(thumbWay, 32));
  const muscle =
    highlight &&
    hull('direct', 30, ...[0.3, 0.55, 0.85].map((t, i) => ({
      at: along(t, highlight === 'inner' ? 6 : highlight === 'outer' ? -6 : 0),
      r: (highlight === 'all' ? 7 : 5) - (i === 0 ? 1.6 : 0),
    })));
  const shapes = [
    hull('body', -4, { at: add(wrist, scale(arm, -3)), r: 11 }, { at: along(0.5), r: 14 }, { at: along(1), r: 16 }),
    hull('body', 0, { at: at(4, 9), r: 8 }, { at: at(4, -9), r: 8 }, { at: at(35, 13.5), r: 7 }, { at: at(35, -13.5), r: 7 }),
    ...digits,
    hull('body', 3, { at: thumbBase, r: 6.5 }, { at: thumbTip, r: 4.6 }),
    ...(muscle ? [muscle] : []),
  ];
  return { shapes, joints, thumbTip };
}

// --- Shared positions ---

const STANDING: Pose = { hip: [-1, 92.4, 0], lean: 1, hands: [6, 83, 24], feet: [0, 8, 12] };
const ARM_DOWN: V3 = [6, 83, -24];
const KNEES_UP: V3 = [0, 1, 0];

function build() {
  // --- Light cardio ---
  const CRANK: V3 = [22, 32, 0];
  const pedal = (right: boolean) => {
    const [low, high]: [V3, V3] = [[22, 22, 0], [24, 57, 0]];
    const at = (p: V3, z: number): V3 => [p[0], p[1], z];
    return {
      pose: {
        hip: [0, 101, 0], lean: 24, hands: [50, 112, 17], elbows: [-0.2, -1, 0.3],
        feet: right ? [at(low, 10), at(high, -10)] : [at(high, 10), at(low, -10)], knees: [1, 0.4, 0], toes: [1, -0.1, 0],
      } satisfies Pose,
      shapes: [line('steel', 3, [22, right ? 14 : 50, 8], [22, right ? 50 : 14, -8])],
    };
  };
  const bike: StretchScene = {
    stanceAr: 'على العجلة', camera: SIDE,
    start: pedal(true), end: pedal(false),
    equipment: [
      floor(-28, 86), disc('plate', [60, 28, 0], 24), line('frame', 5, CRANK, [-4, 84, 0]), line('frame', 5, CRANK, [60, 28, 0]),
      line('frame', 5, [60, 28, 0], [46, 106, 0]), line('frame', 5, [-20, 2, 0], CRANK), line('steel', 3.4, [46, 106, 0], [54, 109, 0]),
      pad([-4, 88, 0], [26, 5, 16]),
    ],
    highlight: [{ muscle: 'quads' }, { muscle: 'calves' }],
    arrows: [arc(CRANK, 29, [1, 0, 0], [0, 1, 0], 70, -60)],
  };

  const stride = (right: boolean): Pose => {
    const front: V3 = [24, 9, 0];
    const back: V3 = [-28, 16, 0];
    const [handBack, handFront]: [V3, V3] = [[2, 103, 0], [37, 128, 0]];
    const at = (p: V3, z: number): V3 => [p[0], p[1], z];
    const [toeFront, toeBack]: [V3, V3] = [[1, 0.25, 0], [0.75, -0.65, 0]];
    return {
      hip: [0, 89, 0], lean: 5,
      feet: right ? [at(front, 9), at(back, -9)] : [at(back, 9), at(front, -9)],
      toes: right ? [toeFront, toeBack] : [toeBack, toeFront], knees: [1, 0.1, 0],
      hands: right ? [at(handBack, 23), at(handFront, -20)] : [at(handFront, 20), at(handBack, -23)],
      elbows: right ? [[-1, 0, 0.1], [-0.3, -1, 0]] : [[-0.3, -1, 0], [-1, 0, -0.1]],
    };
  };
  const walk: StretchScene = {
    stanceAr: 'ماشي بسرعة', camera: SIDE,
    start: { pose: stride(true) }, end: { pose: stride(false) }, equipment: [floor(-55, 60)],
    highlight: [{ muscle: 'front_delt' }, { muscle: 'quads' }, { muscle: 'calves' }],
    arrows: [both([-24, 100, 30], [44, 108, 30], [0, -12, 0]), arrow([54, 60, 0], [84, 60, 0])],
  };

  const rowing = (hipX: number, lean: number, handX: number, handY: number) => {
    const pose: Pose = {
      hip: [hipX, 40, 0], lean, hands: [handX, handY, 13], elbows: [-1, -0.5, 0.3], feet: [62, 34, 9], knees: KNEES_UP, toes: [0.6, 0.8, 0],
    };
    return {
      pose,
      shapes: [
        pad([hipX, 28, 0], [26, 5, 22]), line('steel', 3, [handX + 2, handY, 20], [handX + 2, handY, -20]),
        band([handX + 2, handY, 0], [102, 52, 0]),
      ],
    };
  };
  const row: StretchScene = {
    stanceAr: 'على الـ Rower', camera: { yaw: 8, pitch: 6 },
    start: rowing(16, 22, 76, 66), end: rowing(-17, -16, 0, 72),
    equipment: [
      floor(-60, 122), line('frame', 5, [-54, 22, 0], [98, 22, 0]), line('frame', 5, [-50, 0, 0], [-50, 22, 0]), line('frame', 5, [96, 0, 0], [96, 40, 0]),
      disc('plate', [104, 42, 0], 20), pad([70, 32, 0], [4, 26, 30], -38),
    ],
    highlight: [{ muscle: 'upper_back' }, { muscle: 'lats' }, { muscle: 'quads' }],
    arrows: [arrow([70, 90, 0], [10, 104, 0])],
  };

  const rope = (over: boolean): Shape =>
    line('cable', 2, ...Array.from({ length: 25 }, (_, i): V3 => {
      const angle = (i * Math.PI) / 24;
      const out = Math.sin(angle);
      return [over ? 4 : 8, 96 + out * (over ? 108 : -90), Math.cos(angle) * (38 + out * 20)];
    }));
  const jump = (rise: number): Pose => ({
    hip: [-2, 90 + rise, 0], lean: 3, hands: [8, 96, 38], elbows: [-0.8, -1, 0.3],
    feet: [0, 10 + rise * 1.6, 8], toes: [0.8, rise ? -0.7 : -0.15, 0.1],
  });
  const jumpRope: StretchScene = {
    stanceAr: STAND, camera: { yaw: 68, pitch: 6 },
    start: { pose: jump(0), shapes: [rope(true)] }, end: { pose: jump(10), shapes: [rope(false)] },
    equipment: [floor(-26, 26, 60)], highlight: [{ muscle: 'calves' }, { muscle: 'quads' }],
    arrows: [both([0, 6, 70], [0, 44, 70])],
  };

  // --- Legs and hips ---
  const swing = (foot: V3, toe: V3, lean: number): Pose => ({
    hip: [0, 92, 0], lean, hands: [[-8, 88, 28], [26, 118, -34]], elbows: [[-1, 0, 0.6], [0, -1, -0.4]],
    feet: [foot, [0, 8, -10]], toes: [toe, [1, 0, 0]], knees: [1, 0.1, 0],
  });
  const legSwing: StretchScene = {
    stanceAr: 'واقف وساند', camera: SIDE,
    start: { pose: swing([-44, 21, 12], [0.8, -0.6, 0], 4) }, end: { pose: swing([62, 36, 12], [0.6, 0.8, 0], -2) },
    equipment: [floor(-55, 75), post(28, -36, 150)],
    highlight: [{ muscle: 'hamstrings', side: 'right' }, { muscle: 'glutes', side: 'right' }], joints: [{ joint: 'hip', side: 'right' }],
    arrows: [{ ...arc([0, 92, 30], 62, [0, -1, 0], [1, 0, 0], -36, 50), double: true }],
  };

  const kneeToWall = (hip: V3, lean: number): Pose => ({
    hip, lean, hands: [28, 116, 17], elbows: [-0.2, -1, 0.5], feet: [[0, 8, 10], [-54, 13, -10]], toes: [[1, 0, 0], [0.8, -0.45, 0]], knees: [1, 0.1, 0],
  });
  const ankleWall: StretchScene = {
    stanceAr: 'على الحيطة', camera: SIDE,
    start: { pose: kneeToWall([-26, 82, 0], 8) }, end: { pose: kneeToWall([-7, 67, 0], 8) },
    equipment: [floor(-70, 44), wall(31, 150)],
    highlight: [{ muscle: 'soleus', side: 'right' }], joints: [{ joint: 'ankle', side: 'right' }],
    arrows: [arrow([0, 62, 30], [27, 58, 30]), arrow([-18, 32, 30], [-18, 8, 30])],
  };

  const halfKneel = (hip: V3): Pose => {
    const pose: Pose = {
      hip, lean: 6, hands: [0, 0, 0], elbows: [-0.6, -0.6, 0.6], feet: [[20, 8, 10], [-54, 8, -10]],
      knees: [[1, 0.6, 0], [0.4, -1, 0]], toes: [[1, 0, 0], [-1, -0.2, 0]],
    };
    const knee = add(kneeOf(pose), [-2, 7, 0]);
    return { ...pose, hands: [knee, add(knee, [-3, 1, -9])] };
  };
  const ankleRock: StretchScene = {
    stanceAr: KNEELING, camera: SIDE,
    start: { pose: halfKneel([-13, 50, 0]) }, end: { pose: halfKneel([2, 48, 0]) }, equipment: [floor(-78, 62)],
    highlight: [{ muscle: 'soleus', side: 'right' }], joints: [{ joint: 'ankle', side: 'right' }],
    arrows: [both([34, 66, 20], [64, 60, 20]), arrow([2, 34, 24], [2, 8, 24])],
  };

  const lungeBase = {
    hip: [0, 42, 0] as V3, lean: 72, feet: [[48, 8, 17], [-74, 15, -10]] as [V3, V3],
    knees: [[0.3, 1, 0.3], [0, -1, 0]] as [V3, V3], toes: [[1, 0, 0.1], [0.45, -1, 0]] as [V3, V3],
  };
  const greatest: StretchScene = {
    stanceAr: 'على الأرض', camera: { yaw: 14, pitch: 10 },
    start: { pose: { ...lungeBase, nod: -10, hands: [[62, 3, 34], [56, 3, -16]], elbows: [[-0.3, 0, 1], [-1, 0, 0]] } },
    end: { pose: { ...lungeBase, twist: -80, hands: [[42, 136, 6], [56, 3, -16]], elbows: [[-1, 0, 0], [-1, 0, 0]] }, look: [0.2, 0.75, 0.6] },
    equipment: [floor(-95, 90, 40)],
    highlight: [{ muscle: 'upper_back' }, { muscle: 'obliques', side: 'right' }, { muscle: 'quads', side: 'left' }],
    arrows: [arrow([86, 14, 34], [58, 134, 10], [26, 6, 0])],
  };

  const bridgeFeet = { feet: [40, 8, 11] as V3, knees: KNEES_UP, hands: [-6, 4, 28] as V3, elbows: [0, 0, 1] as V3 };
  const gluteBridge: StretchScene = {
    stanceAr: LYING, camera: { yaw: 6, pitch: 8 },
    start: { pose: { hip: [0, 11, 0], lean: -90, ...bridgeFeet } }, end: { pose: { hip: [2, 38, 0], lean: -122, nod: 32, ...bridgeFeet } },
    equipment: [floor(-86, 66, 34)], highlight: [{ muscle: 'glutes' }, { muscle: 'hamstrings' }],
    arrows: [arrow([0, 50, 20], [0, 80, 20])],
  };

  const squatFeet = { feet: [0, 8, 17] as V3, toes: [0.9, 0, 0.42] as V3 };
  const bodySquat: StretchScene = {
    stanceAr: STAND, camera: { yaw: 14, pitch: 4 },
    start: { pose: { hip: [-2, 91, 0], lean: 2, hands: [56, 132, 12], ...squatFeet } },
    end: { pose: { hip: [-25, 41, 0], lean: 38, nod: -20, hands: [62, 92, 12], ...squatFeet } },
    equipment: [floor(-50, 60)], highlight: [{ muscle: 'quads' }, { muscle: 'glutes' }],
    arrows: [both([-54, 98, 0], [-54, 46, 0])],
  };

  const seat9090 = (way: 1 | -1): Pose => ({
    hip: [0, 12, 0], lean: -22, hands: [-38, 3, 24], elbows: [-1, 0, 0.4], feet: [[46, 7, 27], [46, 7, -27]],
    knees: [[0, 0.32, way], [0, 0.32, way]], toes: [[0.7, 0.2, way * 0.7], [0.7, 0.2, way * 0.7]],
  });
  const hip9090: StretchScene = {
    stanceAr: 'قاعد على الأرض', camera: { yaw: 62, pitch: 24 },
    start: { pose: seat9090(1) }, end: { pose: seat9090(-1) }, equipment: [floor(-50, 62, 60)],
    highlight: [{ muscle: 'glutes' }, { muscle: 'abductors' }], joints: [{ joint: 'hip', side: 'right' }, { joint: 'hip', side: 'left' }],
    arrows: [{ ...arc([30, 26, 0], 46, [0, 0, 1], [0, 1, 0], 25, 155), double: true }],
  };

  const frog = (hip: V3, lean: number, knees: V3): Pose => ({
    hip, lean, nod: -12, hands: [50, 3, 16], elbows: [-1, 0, 0.5], feet: [-40, 8, 42], knees, toes: [-0.7, -0.1, 0.7],
  });
  const frogRock: StretchScene = {
    stanceAr: 'على إيديك وركبك', camera: { yaw: 0, pitch: 64 },
    start: { pose: frog([4, 42, 0], 80, [0.3, -1, 0.9]) }, end: { pose: frog([-28, 27, 0], 76, [1, -0.5, 0.7]) },
    equipment: [floor(-66, 78, 56)], highlight: [{ muscle: 'adductors', lift: 60 }],
    arrows: [both([30, 8, 68], [-20, 8, 68])],
  };

  const deep: Pose = {
    hip: [-24, 29, 0], lean: 24, nod: -10, hands: [[44, 72, 4], [44, 64, -4]], elbows: [0, -1, 0.6],
    feet: [0, 8, 22], knees: [0.8, 0.5, 0.7], toes: [0.85, 0, 0.5],
  };
  const [deepRight, deepLeft] = [kneeOf(deep, 0), kneeOf(deep, 1)];
  const deepSquat: StretchScene = {
    stanceAr: 'واقف نازل وماسك في عمود', camera: { yaw: 72, pitch: 8 },
    end: { pose: deep }, equipment: [floor(-46, 60, 48), post(48, 0, 125)],
    highlight: [{ muscle: 'adductors' }], joints: [{ joint: 'ankle', side: 'right' }, { joint: 'ankle', side: 'left' }],
    arrows: [
      arrow(add(deepRight, [2, 4, 8]), add(deepRight, [2, 6, 32])), arrow(add(deepLeft, [2, 4, -8]), add(deepLeft, [2, 6, -32])),
    ],
  };

  // --- Shoulders and upper back ---
  const circle = (right: V3, pole: V3): Pose => ({ ...STANDING, hands: [right, ARM_DOWN], elbows: [pole, [-0.6, -1, -0.3]] });
  const armCircles: StretchScene = {
    stanceAr: STAND, bust: true, camera: { yaw: 24, pitch: 4 },
    start: { pose: circle([60, 138, 22], [0, -1, 0]) }, end: { pose: circle([-6, 203, 22], [1, 0, 0]) },
    highlight: [{ muscle: 'front_delt', side: 'right' }, { muscle: 'side_delt', side: 'right' }], joints: [{ joint: 'shoulder', side: 'right' }],
    arrows: [arc([0, 142, 24], 46, [1, 0, 0], [0, 1, 0], 12, 290)],
  };

  const bookBase = {
    hip: [0, 20, 0] as V3, frame: { up: [-1, 0.08, 0] as V3, forward: [0, 0, 1] as V3 },
    feet: [[40, 6, 40], [40, 20, 42]] as [V3, V3], knees: [-0.2, 0, 1] as V3, toes: [[0.6, 0, 0.8], [0.6, 0, 0.8]] as [V3, V3],
  };
  const openBook: StretchScene = {
    stanceAr: 'نايم على جنبك', camera: { yaw: 12, pitch: 48 },
    start: { pose: { ...bookBase, hands: [[-52, 5, 60], [-52, 14, 62]], elbows: [[0, -1, 0], [0, 1, 0]] } },
    end: { pose: { ...bookBase, twist: 78, hands: [[-52, 5, 60], [-54, 8, -70]], elbows: [[0, -1, 0], [0, 1, 0]] }, look: [0, 0.6, -0.8] },
    equipment: [floor(-94, 62, 78)], highlight: [{ muscle: 'chest', side: 'left' }, { muscle: 'obliques' }],
    arrows: [arrow([-52, 30, 56], [-54, 26, -62], [0, 62, 0])],
  };

  const plank = (hip: V3, lean: number): Pose => ({
    hip, lean, nod: -8, hands: [50, 3, 19], elbows: [-1, 0, 0.3], feet: [-73, 14, 9], knees: [0, -1, 0], toes: [0.4, -1, 0],
  });
  const scapPushUp: StretchScene = {
    stanceAr: 'وضع الضغط', camera: SIDE,
    start: { pose: plank([0, 56, 0], 91), shoulders: [0, 10, 0], arch: -2 }, end: { pose: plank([1, 58, 0], 75), shoulders: [0, -6, 0], arch: 5 },
    equipment: [floor(-90, 90)], highlight: [{ muscle: 'upper_back' }, { muscle: 'rotator_cuff' }],
    arrows: [both([42, 82, 0], [42, 112, 0])],
  };

  const cuffPose = (handAt: V3): Pose => ({
    ...STANDING, hands: [handAt, [4, 92, -27]], elbows: [[-0.5, -1, 0.1], [-1, 0, -0.7]],
  });
  const cuffHands: [V3, V3] = [[27, 114, 0], [17, 114, 46]];
  const cuff: StretchScene = {
    stanceAr: STAND, bust: true, camera: { yaw: 62, pitch: 20 },
    start: { pose: cuffPose(cuffHands[0]), shapes: [band([26, 112, -66], cuffHands[0])] },
    end: { pose: cuffPose(cuffHands[1]), shapes: [band([26, 112, -66], cuffHands[1])] },
    equipment: [line('frame', 5, [26, 78, -66], [26, 150, -66])],
    highlight: [{ muscle: 'rear_delt', side: 'right' }, { muscle: 'rotator_cuff', side: 'right' }], joints: [{ joint: 'shoulder', side: 'right' }],
    arrows: [arrow([44, 96, 0], [30, 96, 54], [12, 0, 6])],
  };

  const allFours = { hip: [0, 50, 0] as V3, lean: 77, hands: [50, 3, 17] as V3, elbows: [-1, 0, 0.3] as V3, feet: [-42, 8, 10] as V3, knees: [0.2, -1, 0] as V3, toes: [-1, -0.25, 0] as V3 };
  const catCow: StretchScene = {
    stanceAr: 'على إيديك وركبك', camera: SIDE,
    start: { pose: { ...allFours, nod: -42 }, arch: -11, arrows: [arrow([22, 92, 0], [22, 62, 0])] },
    end: { pose: { ...allFours, nod: 58 }, arch: 17, arrows: [arrow([22, 84, 0], [22, 112, 0])] },
    equipment: [floor(-66, 88)], highlight: [{ muscle: 'lower_back' }],
  };

  const hang = (hipY: number): Pose => ({
    hip: [0, hipY, 0], lean: 0, hands: [0, 214, 25], elbows: [0, 0, 1], feet: [-20, hipY - 78, 7], knees: [1, 0, 0], toes: [0.3, -1, 0],
  });
  const scapPullUp: StretchScene = {
    stanceAr: 'متعلق في البار', camera: { yaw: -68, pitch: 4 },
    start: { pose: hang(92), shoulders: [0, 11, 0] }, end: { pose: hang(108), shoulders: [0, -5, 0] },
    equipment: [line('steel', 3, [0, 215, -58], [0, 215, 58]), line('frame', 5, [0, 0, -58], [0, 217, -58]), line('frame', 5, [0, 0, 58], [0, 217, 58]), floor(-24, 24, 64)],
    highlight: [{ muscle: 'lats' }, { muscle: 'traps' }],
    arrows: [arrow([-6, 178, 40], [-6, 146, 40]), arrow([-6, 178, -40], [-6, 146, -40])],
  };

  const apart = (handAt: V3): Pose => ({ ...STANDING, hands: handAt, elbows: [-0.4, -0.6, 0.8] });
  const pullApart: StretchScene = {
    stanceAr: STAND, bust: true, camera: { yaw: -46, pitch: 24 },
    start: { pose: apart([58, 138, 14]), shapes: [band([58, 138, 14], [58, 138, -14])] },
    end: { pose: apart([20, 138, 77]), shapes: [band([20, 138, 77], [16, 138, 24], [16, 138, -24], [20, 138, -77])] },
    highlight: [{ muscle: 'rear_delt' }, { muscle: 'upper_back' }],
    arrows: [arrow([62, 152, 22], [30, 152, 74], [10, 0, 8]), arrow([62, 152, -22], [30, 152, -74], [10, 0, -8])],
  };

  const inchworm: StretchScene = {
    stanceAr: 'من الوقوف للبلانك', camera: SIDE,
    start: { pose: { hip: [-7, 89, 0], lean: 148, nod: 12, hands: [36, 4, 18], elbows: [-1, 0, 0.3], feet: [0, 8, 10] } },
    end: { pose: { hip: [73, 58, 0], lean: 80, nod: -8, hands: [122, 3, 19], elbows: [-1, 0, 0.3], feet: [0, 14, 9], knees: [0, -1, 0], toes: [0.4, -1, 0] } },
    equipment: [floor(-26, 160)], highlight: [{ muscle: 'hamstrings' }, { muscle: 'deep_core' }],
    arrows: [arrow([50, 22, 30], [108, 22, 30])],
  };

  const deadBugBase = { hip: [0, 11, 0] as V3, lean: -90 };
  const table: [V3, V3] = [[-50, 71, 18], [-50, 71, -18]];
  const deadBug: StretchScene = {
    stanceAr: LYING, camera: { yaw: 8, pitch: 12 },
    start: { pose: { ...deadBugBase, hands: table, elbows: [1, 0, 0], feet: [42, 54, 10], knees: [-0.4, 1, 0], toes: [0.3, 1, 0] } },
    end: {
      pose: {
        ...deadBugBase, hands: [table[0], [-108, 20, -20]], elbows: [[1, 0, 0], [0, 1, 0]],
        feet: [[83, 22, 10], [42, 54, -10]], knees: [-0.1, 1, 0], toes: [[0.3, 1, 0], [0.3, 1, 0]],
      },
    },
    equipment: [floor(-116, 104, 32)], highlight: [{ muscle: 'abs' }, { muscle: 'deep_core' }],
    arrows: [arrow([-60, 84, -18], [-108, 44, -18], [-14, 12, 0]), arrow([58, 66, 10], [92, 42, 10], [8, 6, 0])],
  };

  // --- Holds ---
  const hipFlexor: StretchScene = {
    stanceAr: KNEELING, camera: SIDE,
    end: {
      pose: {
        hip: [10, 46, 0], lean: -3, hands: [6, 58, 20], elbows: [-1, 0, 0.5], feet: [[-54, 8, 10], [48, 8, -10]],
        knees: [[0.2, -1, 0], [1, 0.8, 0]], toes: [[-1, -0.2, 0], [1, 0, 0]],
      },
    },
    equipment: [floor(-78, 78)], highlight: [{ muscle: 'quads', side: 'right' }], joints: [{ joint: 'hip', side: 'right' }],
    arrows: [arrow([-26, 60, 30], [-2, 54, 30]), arrow([-22, 90, 0], [-22, 116, 0])],
  };

  const hamstringBench: StretchScene = {
    stanceAr: 'واقف وكعبك على بنش', camera: SIDE,
    end: {
      pose: {
        hip: [0, 91, 0], lean: 44, nod: -6, hands: [[56, 72, 16], [50, 74, -4]], elbows: [-0.4, -1, 0.3], feet: [[68, 46, 11], [-2, 8, -10]],
        knees: [[0.4, 1, 0], [1, 0, 0]], toes: [[0.25, 1, 0], [1, 0, 0]],
      },
    },
    equipment: [floor(-34, 112), pad([80, 35, 8], [50, 7, 30]), line('frame', 4, [64, 31, 8], [64, 0, 8]), line('frame', 4, [96, 31, 8], [96, 0, 8])],
    highlight: [{ muscle: 'hamstrings', side: 'right' }],
    arrows: [arrow([34, 160, 0], [72, 128, 0], [8, 8, 0])],
  };

  const figureFour: StretchScene = {
    stanceAr: LYING, camera: { yaw: 104, pitch: 20 },
    end: {
      pose: {
        hip: [0, 13, 0], lean: -84, nod: 8, hands: [[-10, 37, 1], [-10, 37, -20]], elbows: [[0, -0.4, 1], [0, -0.4, -1]],
        feet: [[-2, 62, -16], [30, 62, -10]], knees: [[0.3, 0.25, 1], [-1, 1, 0]], toes: [[0.1, 0.6, -0.8], [0.6, 0.8, 0]],
      },
    },
    equipment: [floor(-88, 44, 48)], highlight: [{ muscle: 'glutes', side: 'right' }],
    arrows: [arrow([28, 84, -10], [-16, 84, -10])],
  };

  const calfWall: StretchScene = {
    stanceAr: 'على الحيطة', camera: SIDE,
    end: {
      pose: {
        hip: [-4, 80, 0], lean: 16, hands: [48, 124, 17], elbows: [-0.3, -1, 0.4], feet: [[-48, 8, 10], [20, 8, -10]], toes: [1, 0, 0], knees: [1, 0.1, 0],
      },
    },
    equipment: [floor(-72, 62), wall(51, 160)], highlight: [{ muscle: 'calves', side: 'right' }, { muscle: 'soleus', side: 'right' }],
    arrows: [arrow([-52, 96, 0], [-22, 96, 0]), arrow([-64, 34, 20], [-64, 6, 20])],
  };

  const doorway: StretchScene = {
    stanceAr: 'على باب أو حيطة', bust: true, camera: { yaw: 58, pitch: 8 },
    end: {
      pose: {
        hip: [2, 91, 0], lean: 3, twist: -22, hands: [[-2, 164, 54], [8, 84, -25]], elbows: [[-0.2, -1, 0.9], [-0.6, -1, -0.3]],
        feet: [[-16, 12, 11], [24, 8, -11]], toes: [[1, -0.3, 0], [1, 0, 0]],
      },
    },
    equipment: [glass([4, 134, 62], [6, 116, 26])], highlight: [{ muscle: 'chest', side: 'right' }, { muscle: 'front_delt', side: 'right' }],
    arrows: [arrow([44, 122, 26], [40, 122, -34], [16, 0, 0])],
  };

  const triceps: StretchScene = {
    stanceAr: STAND, bust: true, camera: { yaw: 70, pitch: 4 },
    end: {
      pose: { ...STANDING, nod: 4, hands: [[-15, 142, 4], [-6, 170, 18]], elbows: [[0.2, 1, 0.25], [-0.2, 0.5, -1]] },
    },
    highlight: [{ muscle: 'triceps', side: 'right' }],
    arrows: [arrow([-6, 190, 34], [-6, 190, 0])],
  };

  const childPose: StretchScene = {
    stanceAr: KNEELING, camera: { yaw: 0, pitch: 4 },
    end: {
      pose: {
        hip: [-42, 28, 0], lean: 98, nod: 2, hands: [66, 4, 17], elbows: [0, 0.6, 1], feet: [-44, 6, 10], knees: [1, 0, 0.1], toes: [-1, -0.1, 0],
      },
      arch: 7,
    },
    equipment: [floor(-78, 90)], highlight: [{ muscle: 'lower_back' }, { muscle: 'lats' }],
    arrows: [arrow([-36, 56, 0], [-70, 46, 0], [-4, 5, 0]), arrow([48, 26, 0], [82, 22, 0])],
  };

  const latPost: StretchScene = {
    stanceAr: 'واقف وماسك في عمود', camera: SIDE,
    end: {
      pose: {
        hip: [-24, 82, 0], lean: 66, hands: [[77, 116, 6], [10, 56, -14]], elbows: [[0, -1, 0.2], [-1, 0, -0.2]], feet: [-4, 8, 12],
      },
    },
    equipment: [floor(-56, 92), post(80, 4, 150)], highlight: [{ muscle: 'lats', side: 'right' }],
    arrows: [arrow([-36, 104, 0], [-68, 104, 0])],
  };

  const crossBody: StretchScene = {
    stanceAr: STAND, bust: true, camera: { yaw: 66, pitch: 6 },
    end: {
      pose: { ...STANDING, hands: [[25, 141, -36], [30, 146, 2]], elbows: [[1, 0, 0], [0.4, -1, -0.5]] },
    },
    highlight: [{ muscle: 'side_delt', side: 'right', lift: 40 }],
    arrows: [arrow([44, 112, 20], [44, 112, -24])],
  };

  const bicepsWall: StretchScene = {
    stanceAr: 'جنب الحيطة', bust: true, camera: { yaw: -128, pitch: 12 },
    end: {
      pose: { ...STANDING, twist: 14, hands: [[-47, 138, 58], [6, 83, -24]], elbows: [[0, -1, 0], [-0.6, -1, -0.3]], feet: [[-6, 8, 11], [14, 8, -11]] },
    },
    equipment: [glass([-16, 134, 64], [84, 112, 3])], highlight: [{ muscle: 'biceps', side: 'right' }, { muscle: 'forearms', side: 'right' }],
    arrows: [arrow([10, 184, 26], [-6, 184, -36], [16, 0, 0])],
  };

  const neckTilt: StretchScene = {
    stanceAr: 'قاعد أو واقف', bust: true, camera: { yaw: 76, pitch: 6 },
    end: {
      pose: { hip: [0, 55, 0], lean: 0, hands: [[4, 45, 24], [4, 45, -24]], elbows: [-0.6, -1, 0.3], feet: [40, 8, 15], knees: [0.4, 1, 0.2] },
      headTilt: -36,
    },
    highlight: [{ muscle: 'traps', side: 'right' }],
    arrows: [arrow([0, 142, 16], [0, 132, -34], [0, 10, 0]), arrow([0, 134, 38], [0, 108, 38])],
  };

  const hugBase: Pose = { hip: [0, 14, 0], lean: -84, nod: 10, hands: [0, 0, 0], elbows: [0, 0.2, 1], feet: [14, 54, 9], knees: [-1, 0.8, 0.15], toes: [0.8, 0.6, 0] };
  const hug: StretchScene = {
    stanceAr: LYING, camera: { yaw: 8, pitch: 10 },
    end: { pose: { ...hugBase, hands: add(kneeOf(hugBase), [7, 4, 0]) } },
    equipment: [floor(-86, 40, 32)], highlight: [{ muscle: 'lower_back' }, { muscle: 'glutes' }],
    arrows: [arrow([20, 82, 0], [-18, 82, 0])],
  };

  const chairRest: StretchScene = {
    stanceAr: LYING, camera: { yaw: 8, pitch: 8 },
    end: {
      pose: { hip: [0, 11, 0], lean: -90, hands: [-20, 24, 7], elbows: [-0.2, 0, 1], feet: [45, 58, 10], knees: [-0.4, 1, 0], toes: [0.3, 1, 0] },
    },
    equipment: [
      floor(-86, 88, 34), pad([49, 46, 0], [52, 5, 40]), pad([77, 72, 0], [4, 56, 40]),
      ...[-17, 17].flatMap((z) => [line('frame', 3.4, [28, 44, z], [28, 0, z]), line('frame', 3.4, [74, 44, z], [74, 0, z])]),
    ],
    highlight: [{ muscle: 'lower_back' }, { muscle: 'deep_core' }],
    arrows: [both([-26, 36, 0], [-26, 64, 0])],
  };

  // --- Hands and wrists ---
  const wrist: V3 = [0, 0, 0];
  const elbowBack: V3 = [-88, 0, 0];
  const HAND_CAMERA: Camera = { yaw: 24, pitch: 16 };

  const fistTurn = (fingers: V3): readonly Shape[] => hand({ wrist, fingers, palm: rotate(unit(fingers), [0, 0, 1], -90), elbow: elbowBack, curl: 1, highlight: 'all' }).shapes;
  const wristCircles: StretchScene = {
    stanceAr: CLOSE_UP, camera: { yaw: 30, pitch: 10 },
    start: { shapes: fistTurn([1, 0.65, 0]) }, end: { shapes: fistTurn([1, -0.65, 0]) },
    arrows: [arc([64, 0, 0], 40, [0, 1, 0], [0, 0, 1], 20, 320)],
  };

  const openHand = (curl: number, spread: number, highlight: HandOptions['highlight'] = 'all') =>
    hand({ wrist, fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [0, -78, 0], curl, spread, thumb: -1, highlight });
  const fingerPumps: StretchScene = {
    stanceAr: CLOSE_UP, camera: { yaw: 0, pitch: 0 },
    start: { shapes: openHand(1, 2).shapes }, end: { shapes: openHand(0, 11).shapes },
    arrows: [arrow([-34, 68, 40], [-58, 88, 40]), arrow([34, 68, 40], [58, 88, 40])],
  };

  const banded = (curl: number, spread: number) => {
    const { shapes, joints, thumbTip } = openHand(curl, spread, 'outer');
    const front = joints.map((p) => add(p, [0, 0, 8]));
    const thumb = add(thumbTip, [0, 0, 8]);
    // The loop runs over the front of the hand and closes behind it.
    return [...shapes, { ...band(thumb, ...front), lift: 60 }, { ...band(front.at(-1)!, thumb), lift: -80 }];
  };
  const fingerBand: StretchScene = {
    stanceAr: CLOSE_UP, camera: { yaw: 0, pitch: 0 },
    start: { shapes: banded(0.35, 1) }, end: { shapes: banded(0.05, 11) },
    arrows: [arrow([-34, 74, 40], [-60, 92, 40]), arrow([34, 74, 40], [60, 92, 40])],
  };

  const helper = (y: number, way: 1 | -1): readonly Shape[] =>
    hand({ wrist: [16, y - way * 4, -44], fingers: [-0.1, way * 0.1, 1], palm: [-1, 0, 0], elbow: [-30, y - 40, -110], curl: 0.3, thumb: way }).shapes;
  const innerForearm: StretchScene = {
    stanceAr: CLOSE_UP, camera: HAND_CAMERA,
    end: { shapes: [...hand({ wrist, fingers: [-0.3, 1, 0], palm: [1, 0.3, 0], elbow: elbowBack, highlight: 'inner' }).shapes, ...helper(66, 1)] },
    arrows: [arrow([52, 66, 0], [22, 82, 0])],
  };
  const outerForearm: StretchScene = {
    stanceAr: CLOSE_UP, camera: HAND_CAMERA,
    end: { shapes: [...hand({ wrist, fingers: [-0.3, -1, 0], palm: [-1, 0.3, 0], elbow: elbowBack, highlight: 'outer' }).shapes, ...helper(-62, -1)] },
    arrows: [arrow([52, -58, 0], [22, -76, 0])],
  };

  return {
    cardio_bike: bike, cardio_walk: walk, cardio_row: row, cardio_rope: jumpRope,
    leg_swing: legSwing, ankle_wall: ankleWall, ankle_half_kneel: ankleRock, worlds_greatest: greatest,
    glute_bridge: gluteBridge, bodyweight_squat: bodySquat, hip_90_90: hip9090, frog_rock: frogRock, deep_squat_hold: deepSquat,
    arm_circles: armCircles, open_book: openBook, scap_push_up: scapPushUp, band_external_rotation: cuff, cat_cow: catCow,
    scap_pull_up: scapPullUp, band_pull_apart: pullApart, inchworm, dead_bug: deadBug,
    hip_flexor_kneel: hipFlexor, hamstring_bench: hamstringBench, figure_four: figureFour, calf_wall: calfWall,
    chest_doorway: doorway, triceps_overhead: triceps, child_pose: childPose, lat_post: latPost, cross_body: crossBody,
    biceps_wall: bicepsWall, neck_side: neckTilt, knees_to_chest: hug, legs_on_chair: chairRest,
    wrist_circles: wristCircles, finger_pumps: fingerPumps, finger_band: fingerBand,
    forearm_inner: innerForearm, forearm_outer: outerForearm,
  } satisfies Record<string, StretchScene>;
}

const SCENES = build();
export type StretchVisualId = keyof typeof SCENES;
export const STRETCH_SCENES: Readonly<Record<StretchVisualId, StretchScene>> = SCENES;
