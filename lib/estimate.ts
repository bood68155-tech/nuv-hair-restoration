import type {
  GraftEstimate,
  NorwoodStage,
  SelectableZone,
  Technique,
} from "@/types/clinic";

/**
 * Graft estimation rules shared by the public calculator, the booking engine
 * and the AI assistant. Values are clinical starting points; the surgeon
 * always confirms the final plan after examining the donor area.
 */
export const ZONE_RANGES: Record<SelectableZone, { min: number; max: number }> = {
  hairline: { min: 600, max: 1000 },
  "mid-scalp": { min: 700, max: 1100 },
  crown: { min: 800, max: 1400 },
};

/** Norwood stage multiplier applied to the sum of selected zones. */
export const NORWOOD_FACTORS: Record<NorwoodStage, number> = {
  NW1: 0.5,
  NW2: 0.65,
  NW3: 0.8,
  NW4: 1.0,
  NW5: 1.2,
  NW6: 1.4,
  NW7: 1.6,
};

/** Indicative USD price per graft for surgical techniques. */
export const TECHNIQUE_RATES: Record<Technique, { perGraft: number }> = {
  "DHI Sapphire": { perGraft: 5.2 },
  "FUE Micro": { perGraft: 3.45 },
  "PRP Boost": { perGraft: 0 },
};

/** Fixed package price for PRP Boost (per session) in USD. */
export const PRP_SESSION_USD = 450;

const MIN_GRAFTS = 300;
const MAX_GRAFTS = 6000;

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function estimateGrafts(
  zones: SelectableZone[],
  norwoodStage: NorwoodStage | null,
  technique: Technique,
): GraftEstimate {
  const uniqueZones = Array.from(new Set(zones));
  const base = uniqueZones.reduce(
    (acc, zone) => ({ min: acc.min + ZONE_RANGES[zone].min, max: acc.max + ZONE_RANGES[zone].max }),
    { min: 0, max: 0 },
  );

  // PRP Boost is a plasma session, not a graft procedure: no graft count, fixed price.
  if (technique === "PRP Boost" || base.max === 0) {
    const cost = technique === "PRP Boost" ? PRP_SESSION_USD : 0;
    return {
      zones: uniqueZones,
      norwood_stage: norwoodStage,
      technique,
      min_grafts: 0,
      max_grafts: 0,
      min_cost_usd: cost,
      max_cost_usd: cost,
    };
  }

  const factor = norwoodStage ? NORWOOD_FACTORS[norwoodStage] : 1;
  const minGrafts = Math.min(MAX_GRAFTS, Math.max(MIN_GRAFTS, roundTo(base.min * factor, 50)));
  const maxGrafts = Math.min(MAX_GRAFTS, Math.max(minGrafts + 100, roundTo(base.max * factor, 50)));

  const rate = TECHNIQUE_RATES[technique].perGraft;
  const minCost = roundTo(minGrafts * rate, 10);
  const maxCost = roundTo(maxGrafts * rate, 10);

  return {
    zones: uniqueZones,
    norwood_stage: norwoodStage,
    technique,
    min_grafts: minGrafts,
    max_grafts: maxGrafts,
    min_cost_usd: minCost,
    max_cost_usd: maxCost,
  };
}

/** Suggest the default technique for a Norwood stage (used by the assistant). */
export function recommendTechnique(stage: NorwoodStage | undefined, message = ""): Technique {
  const text = message.toLowerCase();
  if (/(prp|بلازما|صفائح|تساقط|ترقق)/.test(text) && !/(زراع|جراح|graft|fue|dhi)/.test(text)) {
    return "PRP Boost";
  }
  if (/(dhi|سافاير|ياقوت|كثافة عالية)/.test(text)) return "DHI Sapphire";
  if (/(fue|micro|مايكرو|بدون شق|شفط)/.test(text)) return "FUE Micro";
  switch (stage) {
    case "NW1":
    case "NW2":
      return "PRP Boost";
    case "NW3":
    case "NW4":
      return "FUE Micro";
    case "NW5":
    case "NW6":
    case "NW7":
      return "DHI Sapphire";
    default:
      return "DHI Sapphire";
  }
}

/** Clinical starting zones for each Norwood stage (used when the user gives no zones). */
export function defaultZonesForStage(stage: NorwoodStage | undefined): SelectableZone[] {
  switch (stage) {
    case "NW1":
    case "NW2":
    case "NW3":
      return ["hairline"];
    case "NW4":
    case "NW5":
      return ["hairline", "mid-scalp"];
    case "NW6":
    case "NW7":
      return ["hairline", "mid-scalp", "crown"];
    default:
      return ["hairline", "mid-scalp"];
  }
}
