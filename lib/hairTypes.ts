import type { NorwoodStage } from "@/types/clinic";

/** The hair types a visitor can pick on the 3D head, from a full head to a bare one. */
export const HAIR_TYPES = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare", "women"] as const;
export type HairType = (typeof HAIR_TYPES)[number];

/** Norwood stage behind each type. The scale does not describe a bare scalp or hair loss in women. */
export const HAIR_TYPE_STAGE: Record<HairType, NorwoodStage | null> = {
  full: "NW1",
  shedding: "NW2",
  temples: "NW3",
  crown: "NW4",
  bald: "NW6",
  extensive: "NW7",
  bare: null,
  women: null,
};

/** Types where a graft plan makes sense, so the head can show one and the calculator can count it. */
export const PLANNED_TYPES: readonly HairType[] = ["temples", "crown", "bald", "extensive"];
export const hasPlan = (type: HairType) => PLANNED_TYPES.includes(type);

export const isHairType = (value: unknown): value is HairType => HAIR_TYPES.includes(value as HairType);

/** Still picture of each type, shown in cards and while the 3D head loads. */
export const hairTypeImage = (type: HairType) => `/images/hair-types/${type}.webp`;
