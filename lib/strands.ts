import type { NorwoodStage, SelectableZone } from "@/types/clinic";

/** Shared drawing maths for the hair on the page: hero, graft map and growth slider. */

/** Small seeded generator, so every visit draws the same head. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeOut = (value: number) => 1 - Math.pow(1 - clamp01(value), 3);

/** The head seen from above, front at the top. Same frame as the zone paths below. */
export const HEAD = { width: 320, height: 372, cx: 160, cy: 188, rx: 112, ry: 156 };

export const ZONE_PATHS: Record<SelectableZone, string> = {
  hairline: "M78 78 Q160 26 242 78 L236 124 Q160 92 84 124 Z",
  "mid-scalp": "M83 132 Q160 100 237 132 L238 208 Q160 226 82 208 Z",
  crown: "M84 218 Q160 236 236 218 Q230 296 160 302 Q90 296 84 218 Z",
};

const TEMPLE: Record<NorwoodStage, [depth: number, middle: number]> = {
  NW1: [0, 0], NW2: [30, 4], NW3: [62, 10], NW4: [80, 26], NW5: [98, 58], NW6: [120, 120], NW7: [150, 150],
};
const CROWN: Record<NorwoodStage, number> = { NW1: 0, NW2: 0, NW3: 0, NW4: 34, NW5: 50, NW6: 72, NW7: 88 };

/** True where a point of the head has lost its hair at this stage (schematic Norwood pattern). */
export function isBald(x: number, y: number, stage: NorwoodStage): boolean {
  const side = Math.abs(x - HEAD.cx) / HEAD.rx;
  const [depth, middle] = TEMPLE[stage];
  // The forehead edge curves with the head; temples recede faster than the middle.
  const edge = 52 + side * side * 34;
  const recede = middle + (depth - middle) * Math.sin(clamp01(side / 0.62) * (Math.PI / 2));
  const rim = stage === "NW7" ? 0.86 : 0.76;
  if (y < edge) return true;
  if (side < rim && y < edge + recede) return true;
  const radius = CROWN[stage];
  if (radius > 0 && ((x - HEAD.cx) / radius) ** 2 + ((y - 258) / (radius * 0.8)) ** 2 < 1) return true;
  return (stage === "NW6" || stage === "NW7") && side < (stage === "NW7" ? 0.8 : 0.66) && y < 262;
}

export function insideHead(x: number, y: number, inset = 0): boolean {
  return ((x - HEAD.cx) / (HEAD.rx - inset)) ** 2 + ((y - HEAD.cy) / (HEAD.ry - inset)) ** 2 < 1;
}

/** Direction hair grows at a point: out of the whorl at the crown, turning slightly. */
export function growthAngle(x: number, y: number): number {
  return Math.atan2(y - 246, x - 172) + 0.42;
}

/** One planted strand on the map stands for this many grafts. */
export const GRAFTS_PER_STRAND = 5;
