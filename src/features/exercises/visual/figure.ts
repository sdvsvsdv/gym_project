import type { MuscleGroup } from '../../../db/types.ts';
import { add, cross, mix, perpendicular, rotate, scale, solveJoint, sub, unit, type V3 } from './geometry.ts';

/** Body proportions in centimetres. */
export const BODY = { torso: 50, thigh: 43, shin: 42, upperArm: 29, forearm: 32, shoulder: 18, hip: 10 };

/** One value is mirrored to the other side. A pair is [right, left]. */
export type Sides = V3 | readonly [V3, V3];

export interface Pose {
  /** Middle of the pelvis. */
  hip: V3;
  /** Torso angle from upright: positive leans forward, -90 lies on the back, 90 face down. */
  lean?: number;
  /** Replaces `lean` for side-lying positions. */
  frame?: { up: V3; forward: V3 };
  /** Shoulders turned around the spine, in degrees. */
  twist?: number;
  /** Head tilted forward relative to the torso, in degrees. */
  nod?: number;
  hands: Sides;
  /** Direction the elbows point to. */
  elbows?: Sides;
  /** Ankles. A flat foot on the floor has y = 8. */
  feet: Sides;
  knees?: Sides;
  /** Direction the toes point to. */
  toes?: Sides;
}

export type Tone =
  | 'body' | 'direct' | 'synergist' | 'ghost'
  | 'pad' | 'frame' | 'steel' | 'plate' | 'cable' | 'floor';

export type Shape = { tone: Tone; /** Moves the shape towards the viewer when sorting. */ lift?: number } & (
  | { kind: 'hull'; balls: readonly { at: V3; r: number }[] }
  | { kind: 'line'; points: readonly V3[]; width: number }
  | { kind: 'disc'; at: V3; normal: V3; r: number }
);

interface Side {
  sign: 1 | -1;
  shoulder: V3;
  elbow: V3;
  hand: V3;
  hip: V3;
  knee: V3;
  ankle: V3;
  toe: V3;
  heel: V3;
  /** Side of the thigh and shin that faces forward when standing. */
  legFront: V3;
  elbowPole: V3;
}

export interface Skeleton {
  hip: V3;
  chest: V3;
  up: V3;
  forward: V3;
  side: V3;
  head: V3;
  face: V3;
  sides: readonly [Side, Side];
}

export function pair(value: Sides): readonly [V3, V3] {
  if (Array.isArray(value[0])) return value as readonly [V3, V3];
  const [x, y, z] = value as V3;
  return [[x, y, z], [x, y, -z]];
}

function torso(pose: Pose) {
  const angle = ((pose.lean ?? 0) * Math.PI) / 180;
  const up = unit(pose.frame?.up ?? [Math.sin(angle), Math.cos(angle), 0]);
  const forward = perpendicular(pose.frame?.forward ?? [Math.cos(angle), -Math.sin(angle), 0], up);
  return { up, forward, side: cross(forward, up), chest: add(pose.hip, scale(up, BODY.torso)) };
}

/** A point measured from between the shoulders: up the spine, out from the chest, and to the right. */
export function fromChest(pose: Pose, up: number, forward: number, side = 0): V3 {
  const frame = torso(pose);
  return add(
    frame.chest,
    add(scale(frame.up, up), add(scale(frame.forward, forward), scale(frame.side, side))),
  );
}

export function buildSkeleton(pose: Pose): Skeleton {
  const { up, forward, side, chest } = torso(pose);
  const shoulderLine = rotate(side, up, pose.twist ?? 0);
  const hands = pair(pose.hands);
  const feet = pair(pose.feet);
  const elbows = pair(pose.elbows ?? [-0.6, -1, 0.3]);
  const toes = pair(pose.toes ?? [1, 0, 0.25]);
  const knees = pose.knees ? pair(pose.knees) : toes;

  const build = (i: 0 | 1): Side => {
    const sign = i === 0 ? 1 : -1;
    const shoulder = add(chest, scale(shoulderLine, sign * BODY.shoulder));
    const hip = add(pose.hip, scale(side, sign * BODY.hip));
    const ankle = feet[i];
    const knee = solveJoint(hip, ankle, BODY.thigh, BODY.shin, knees[i]);
    const toe = unit(toes[i]);
    const sole = scale(perpendicular(sub(knee, ankle), toe), -1);
    return {
      sign,
      shoulder,
      hand: hands[i],
      elbow: solveJoint(shoulder, hands[i], BODY.upperArm, BODY.forearm, elbows[i]),
      hip,
      knee,
      ankle,
      toe: add(ankle, add(scale(toe, 16), scale(sole, 5.5))),
      heel: add(ankle, add(scale(toe, -5), scale(sole, 4.5))),
      legFront: knees[i],
      elbowPole: elbows[i],
    };
  };

  const neckUp = rotate(up, side, -(pose.nod ?? 0));
  return {
    hip: pose.hip,
    chest,
    up,
    forward,
    side,
    head: add(chest, add(scale(up, 7), scale(neckUp, 16))),
    face: rotate(forward, side, -(pose.nod ?? 0)),
    sides: [build(0), build(1)],
  };
}

const ball = (at: V3, r: number) => ({ at, r });

/** The mannequin itself. `ghost` draws it as a faint silhouette. */
export function bodyShapes(s: Skeleton, ghost = false): Shape[] {
  const tone: Tone = ghost ? 'ghost' : 'body';
  const hull = (...balls: { at: V3; r: number }[]): Shape => ({ kind: 'hull', tone, balls });
  const across = (up: number, side: number, r: number) =>
    [1, -1].map((sign) => ball(add(s.chest, add(scale(s.up, up), scale(s.side, sign * side))), r));

  return [
    hull(...s.sides.map(({ shoulder }) => ball(mix(shoulder, s.chest, 0.25), 7)), ...across(-24, 6, 8)),
    hull(...across(-24, 5, 8), ...s.sides.map(({ hip }) => ball(mix(hip, s.hip, 0.2), 9))),
    hull(ball(s.chest, 5), ball(mix(s.chest, s.head, 0.7), 4.5)),
    hull(ball(s.head, 9), ball(add(s.head, scale(s.up, 3)), 8.5)),
    hull(ball(add(s.head, scale(s.face, 9)), 1.8), ball(add(s.head, scale(s.face, 4)), 4)),
    ...s.sides.flatMap(({ shoulder, elbow, hand, hip, knee, ankle, toe, heel, legFront }) => [
      hull(ball(hip, 9), ball(knee, 6)),
      hull(
        ball(knee, 5.8),
        ball(add(mix(knee, ankle, 0.3), scale(perpendicular(legFront, sub(ankle, knee)), -1.5)), 5.8),
        ball(ankle, 3.6),
      ),
      hull(ball(ankle, 3.4), ball(heel, 3), ball(toe, 2.3)),
      hull(ball(shoulder, 6.4), ball(elbow, 4.6)),
      hull(ball(elbow, 4.6), ball(mix(elbow, hand, 0.25), 4.6), ball(hand, 3)),
      hull(ball(hand, 3.8)),
    ]),
  ];
}

/** Where each muscle sits on the mannequin. */
export function muscleShapes(s: Skeleton, muscle: MuscleGroup, tone: 'direct' | 'synergist'): Shape[] {
  const hull = (...balls: { at: V3; r: number }[]): Shape => ({ kind: 'hull', tone, balls, lift: 2 });
  /** Point on the torso, measured like `fromChest`. */
  const at = (up: number, forward: number, side = 0) =>
    add(s.chest, add(scale(s.up, up), add(scale(s.forward, forward), scale(s.side, side))));
  const both = (draw: (side: Side) => Shape) => s.sides.map(draw);
  /** Strip along a limb, pushed out from the bone in one direction. */
  const strip = (from: V3, to: V3, out: V3, t: V3, r: V3) => {
    const push = perpendicular(out, sub(to, from));
    return hull(
      ball(add(mix(from, to, t[0]), scale(push, t[2])), r[0]),
      ball(add(mix(from, to, (t[0] + t[1]) / 2), scale(push, t[2] + 0.6)), r[1]),
      ball(add(mix(from, to, t[1]), scale(push, t[2])), r[2]),
    );
  };
  const back = (v: V3) => scale(v, -1);

  switch (muscle) {
    case 'quads': return both((l) => strip(l.hip, l.knee, l.legFront, [0.2, 0.85, 3], [4, 4.6, 3]));
    case 'hamstrings': return both((l) => strip(l.hip, l.knee, back(l.legFront), [0.25, 0.9, 3], [4, 4.2, 2.6]));
    case 'glutes': return both((l) => ({ ...hull(ball(add(l.hip, add(scale(s.forward, -6), scale(s.up, 1))), 6.8)), lift: 5 }));
    case 'adductors': return both((l) => strip(l.hip, l.knee, scale(s.side, -l.sign), [0.12, 0.7, 4], [3.4, 3.6, 2.2]));
    case 'abductors': return both((l) => hull(ball(add(l.hip, add(scale(s.side, l.sign * 4), scale(s.up, 3))), 5)));
    case 'calves': return both((l) => strip(l.knee, l.ankle, back(l.legFront), [0.12, 0.45, 3], [3.2, 3.8, 2.6]));
    case 'soleus': return both((l) => strip(l.knee, l.ankle, back(l.legFront), [0.42, 0.82, 2.2], [3, 2.8, 1.8]));
    case 'tibialis': return both((l) => strip(l.knee, l.ankle, l.legFront, [0.15, 0.8, 2.4], [2.4, 2.6, 1.8]));
    case 'chest': return both((l) => hull(ball(at(-6, 4, l.sign * 11), 4.4), ball(at(-12, 5, l.sign * 6), 5)));
    case 'lats': return both((l) => hull(ball(at(-11, -3, l.sign * 11), 5), ball(at(-32, -4, l.sign * 4), 2.8)));
    case 'upper_back': return both((l) => hull(ball(at(-5, -5, l.sign * 7), 4), ball(at(-15, -5.5, l.sign * 5), 4)));
    case 'traps': return both((l) => hull(ball(at(7, -2, l.sign * 3), 3), ball(at(1, -3, l.sign * 11), 3), ball(at(-9, -6, l.sign * 2), 2.4)));
    case 'lower_back': return both((l) => hull(ball(at(-29, -5, l.sign * 3), 3), ball(at(-44, -6, l.sign * 3.5), 3.4)));
    case 'neck': return [hull(ball(mix(s.chest, s.head, 0.25), 4.4), ball(mix(s.chest, s.head, 0.62), 4.2))];
    case 'front_delt': return both((l) => hull(ball(add(l.shoulder, scale(s.forward, 2.6)), 4.6)));
    case 'side_delt': return both((l) => hull(ball(add(l.shoulder, scale(s.side, l.sign * 2.2)), 4.8)));
    case 'rear_delt': return both((l) => hull(ball(add(l.shoulder, scale(s.forward, -2.8)), 4.6)));
    case 'rotator_cuff': return both((l) => hull(ball(at(-5, -5, l.sign * 12), 3.6), ball(at(-3, -3, l.sign * 16), 3)));
    case 'biceps': return both((l) => strip(l.shoulder, l.elbow, back(l.elbowPole), [0.3, 0.85, 1.6], [2.8, 3.4, 2.4]));
    case 'triceps': return both((l) => strip(l.shoulder, l.elbow, l.elbowPole, [0.25, 0.85, 1.6], [3, 3.4, 2.4]));
    case 'forearms': return both((l) => hull(ball(mix(l.elbow, l.hand, 0.1), 3.6), ball(mix(l.elbow, l.hand, 0.3), 3.8), ball(mix(l.elbow, l.hand, 0.7), 2.6)));
    case 'grip': return both((l) => hull(ball(l.hand, 3.8)));
    case 'abs': return [hull(ball(at(-22, 5, 3), 3.4), ball(at(-22, 5, -3), 3.4), ball(at(-42, 6, 2.5), 3.2), ball(at(-42, 6, -2.5), 3.2))];
    case 'obliques': return both((l) => hull(ball(at(-24, 1.5, l.sign * 8), 3.6), ball(at(-39, 1.5, l.sign * 8), 4)));
    case 'deep_core': return both((l) => hull(ball(at(-33, 4, l.sign * 6), 3), ball(at(-34, -2, l.sign * 8), 3)));
    case 'cardio_system': return []; // Not a place on the body: shown as a badge only.
  }
}
