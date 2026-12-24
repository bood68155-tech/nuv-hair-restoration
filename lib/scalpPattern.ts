import type { NorwoodStage, SelectableZone } from "@/types/clinic";

/**
 * Where hair grows on the scalp.glb head and which part each Norwood stage loses.
 * Head space: y up, face towards +z, about 2.2 units from chin to crown.
 * The patterns are simplified drawings of the Norwood scale, not a diagnosis.
 */
export const ZONE_INDEX: Record<SelectableZone, number> = { hairline: 0, "mid-scalp": 1, crown: 2 };

/** Height of the natural hairline for an angle in degrees, 0 = forehead, 180 = nape. */
const FRINGE: [number, number][] = [
  [0, 0.72], [25, 0.74], [42, 0.66], [55, 0.4], [68, 0.1], [78, -0.05],
  [84, 0.16], [95, 0.18], [108, 0.05], [125, -0.3], [150, -0.42], [180, -0.45],
];

function angle(x: number, z: number): number {
  return (Math.atan2(Math.abs(x), z + 0.14) * 180) / Math.PI;
}

/** Distance above the natural hairline. Negative = bare skin. */
export function fringe(x: number, y: number, z: number): number {
  const a = angle(x, z);
  for (let i = 1; i < FRINGE.length; i += 1) {
    const [a1, y1] = FRINGE[i];
    const [a0, y0] = FRINGE[i - 1];
    if (a <= a1) return y - (y0 + ((a - a0) / (a1 - a0)) * (y1 - y0));
  }
  return y - FRINGE[FRINGE.length - 1][1];
}

/** The three zones patients can pick. Sides and back are the donor area, so they return null. */
export function zoneAt(x: number, y: number, z: number): SelectableZone | null {
  if (fringe(x, y, z) < 0 || y < 0.55 || (y < 0.68 && z < 0.3)) return null;
  if (z > 0.34) return "hairline";
  return z > -0.4 ? "mid-scalp" : "crown";
}

export function isLost(stage: NorwoodStage, x: number, y: number, z: number, r: number): boolean {
  if (stage === "NW1") return false;
  const soft = (r - 0.5) * 0.09;
  const edge = fringe(x, y, z);
  const temple = Math.exp(-(((angle(x, z) - 44) / 17) ** 2));
  const crown = Math.hypot(x, z + 0.66);
  const top = (limit: number) => y > limit + soft;

  switch (stage) {
    case "NW2":
      return y > 0.5 && edge < temple * 0.17 + soft;
    case "NW3":
      return y > 0.5 && edge < temple * 0.36 + 0.02 + soft;
    case "NW4":
      return (y > 0.52 && z > 0.36 + soft) || (top(0.7) && crown < 0.27 + soft);
    case "NW5":
      return (top(0.62) && z > 0.08 + soft) || (top(0.66) && crown < 0.42 + soft);
    case "NW6":
      return top(z > 0.2 ? 0.56 : 0.66);
    default:
      return top(z > 0.2 ? 0.42 : 0.46);
  }
}
