import type { HairType } from "@/lib/hairTypes";

/**
 * Where hair grows on the 3D head, and where each hair type has lost it.
 * Points of the model are flattened from the top of the head: `u` runs to the sides and
 * `v` to the front, both in radians, so the patterns below are simple shapes on a map.
 */
export interface ScalpPoint { u: number; v: number; r: number; angle: number }

const CENTRE = [0.003, 0.7, 0.02];
const RADII = [0.2, 0.245, 0.242];

export function flatten(x: number, y: number, z: number): ScalpPoint {
  const dx = (x - CENTRE[0]) / RADII[0];
  const dy = (y - CENTRE[1]) / RADII[1];
  const dz = (z - CENTRE[2]) / RADII[2];
  const r = Math.acos(Math.max(-1, Math.min(1, dy / (Math.hypot(dx, dy, dz) || 1))));
  const angle = Math.atan2(dx, dz);
  return { u: r * Math.sin(angle), v: r * Math.cos(angle), r, angle: Math.abs(angle) * (180 / Math.PI) };
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Edge of the hair for each direction, in degrees from the front: forehead, temple, sideburn, ear, nape. */
const EDGE: [number, number][] = [
  [0, 1.05], [22, 1.05], [36, 1.1], [47, 1.2], [56, 1.38], [64, 1.62], [71, 1.95], [85, 2.02], [91, 1.72],
  [112, 1.7], [122, 1.95], [134, 2.3], [152, 2.5], [180, 2.52],
];

/** Positive inside the hairline, negative on the face and neck. */
export function insideHairline(point: ScalpPoint): number {
  let index = 1;
  while (index < EDGE.length - 1 && point.angle > EDGE[index][0]) index += 1;
  const [fromAngle, from] = EDGE[index - 1];
  const [toAngle, to] = EDGE[index];
  return from + (to - from) * smooth(fromAngle, toAngle, point.angle) - point.r;
}

/** Hair receding from the front: `middle` and `corner` are how far back each part starts. */
function receded({ u, v }: ScalpPoint, middle: number, corner: number): number {
  const side = Math.abs(u);
  const line = middle + (corner - middle) * smooth(0.14, 0.62, side);
  return Math.min(v - line, 1.06 - side);
}

const crownSpot = ({ u, v }: ScalpPoint, radius: number) => radius - Math.hypot(u, (v + 0.62) * 1.05);

/** A bare dome that leaves a band of hair at the sides and back. */
const dome = ({ u, v }: ScalpPoint, side: number, back: number) => Math.min(side - Math.abs(u) - Math.max(0, -v - 0.5) * 0.35, v + back);

/** Positive where this type has lost its hair. */
function lost(point: ScalpPoint, type: HairType): number {
  switch (type) {
    case "temples": return receded(point, 0.97, 0.42);
    case "crown": return Math.max(receded(point, 0.8, 0.26), crownSpot(point, 0.44));
    case "bald": return dome(point, 1.1, 1.3);
    case "extensive": return dome(point, 1.42, 1.72);
    case "bare": return 1;
    default: return -1;
  }
}

/** Share of the hair left at a point, 0 to 1. `noise` (-1 to 1) keeps the borders from looking cut. */
export function hairLeft(point: ScalpPoint, type: HairType, noise = 0): number {
  const inside = smooth(-0.04, 0.12, insideHairline(point) + noise * 0.04);
  if (inside === 0) return 0;
  const kept = 1 - smooth(-0.24, 0.06, lost(point, type) + noise * 0.07);
  if (type !== "shedding") return inside * kept;
  const top = smooth(1.35, 0.95, point.r) * smooth(-1.5, -0.9, point.v);
  return inside * (1 - 0.74 * top);
}

/** Share of planned grafts at a point: dense at the front, lighter towards the crown. */
export function graftsPlanned(point: ScalpPoint, type: HairType, noise = 0): number {
  const bare = smooth(-0.24, 0.06, lost(point, type) + noise * 0.07) * smooth(-0.03, 0.05, insideHairline(point) + noise * 0.05);
  if (bare === 0) return 0;
  const front = smooth(-0.15, 0.35, point.v);
  switch (type) {
    case "temples": return bare * 0.62;
    case "crown": return bare * (0.34 + 0.2 * front);
    case "bald": return bare * (0.1 + 0.28 * front + 0.1 * smooth(-0.7, 0, point.v));
    case "extensive": return bare * 0.38 * smooth(0.05, 0.5, point.v);
    default: return 0;
  }
}
