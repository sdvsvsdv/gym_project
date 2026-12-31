/** Small vector helpers for the exercise diagrams. x points forward, y up, z to the figure's right. */
export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: V3): number => Math.sqrt(dot(a, a));
export const mix = (a: V3, b: V3, t: number): V3 => add(a, scale(sub(b, a), t));
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function unit(a: V3): V3 {
  const size = length(a);
  return size < 1e-6 ? [0, 0, 0] : scale(a, 1 / size);
}

/** The part of `v` at a right angle to `axis`, as a unit vector. */
export function perpendicular(v: V3, axis: V3): V3 {
  const along = unit(axis);
  return unit(sub(v, scale(along, dot(v, along))));
}

/** Rotates `v` around a unit `axis`. */
export function rotate(v: V3, axis: V3, degrees: number): V3 {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  return add(
    add(scale(v, cos), scale(cross(axis, v), Math.sin(angle))),
    scale(axis, dot(axis, v) * (1 - cos)),
  );
}

/**
 * Finds the middle joint of a two-bone limb (elbow or knee) that bends towards `pole`.
 * A target out of reach gives a straight limb.
 */
export function solveJoint(root: V3, end: V3, upper: number, lower: number, pole: V3): V3 {
  const line = sub(end, root);
  const reach = Math.min(Math.max(length(line), Math.abs(upper - lower) + 0.01), upper + lower - 0.01);
  const along = (reach * reach + upper * upper - lower * lower) / (2 * reach);
  const out = Math.sqrt(Math.max(upper * upper - along * along, 0));
  return add(root, add(scale(unit(line), along), scale(perpendicular(pole, line), out)));
}

export interface Camera {
  /** 0 looks from the side, 90 from the front, -90 from behind. */
  yaw: number;
  /** 0 is level, 90 looks straight down. */
  pitch: number;
}

/** Orthographic projection. Returns [right, up, towards the viewer]. */
export function project(point: V3, { yaw, pitch }: Camera): V3 {
  const a = (yaw * Math.PI) / 180;
  const b = (pitch * Math.PI) / 180;
  const [x, y, z] = point;
  const right = x * Math.cos(a) - z * Math.sin(a);
  const near = x * Math.sin(a) + z * Math.cos(a);
  return [right, y * Math.cos(b) - near * Math.sin(b), near * Math.cos(b) + y * Math.sin(b)];
}

/** Convex outline around a set of circles, as polygon points. */
export function outline(circles: readonly { at: V2; r: number }[]): V2[] {
  const points = circles
    .flatMap(({ at, r }) =>
      Array.from({ length: 20 }, (_, i): V2 => {
        const angle = (i * Math.PI) / 10;
        return [at[0] + r * Math.cos(angle), at[1] + r * Math.sin(angle)];
      }),
    )
    .sort((p, q) => p[0] - q[0] || p[1] - q[1]);

  const half = (ordered: V2[]) => {
    const chain: V2[] = [];
    for (const p of ordered) {
      while (chain.length >= 2) {
        const [a, b] = [chain[chain.length - 2]!, chain[chain.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        chain.pop();
      }
      chain.push(p);
    }
    return chain.slice(0, -1);
  };
  return [...half(points), ...half([...points].reverse())];
}
