import { z } from "zod";
import { SELECTABLE_ZONES, TECHNIQUES } from "@/types/clinic";

/** Doctor tools stored in `workspace_records`: one row per record, shape checked per kind. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().min(0).max(20000);

export const RECORD_KINDS = ["operation", "plan", "followup", "course", "stock"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const OPERATION_STAGES = ["prep", "extraction", "sorting", "placement", "done"] as const;
export const CHECKPOINTS = [
  { key: "d1", days: 1 },
  { key: "d10", days: 10 },
  { key: "m1", days: 30 },
  { key: "m3", days: 91 },
  { key: "m6", days: 182 },
  { key: "m12", days: 365 },
] as const;
export const STOCK_CATEGORIES = ["tools", "implanters", "plasma", "aftercare", "consumables"] as const;

const operation = z.object({
  date: day,
  technique: z.enum(TECHNIQUES),
  target: count.min(1),
  stage: z.enum(OPERATION_STAGES),
  singles: count,
  doubles: count,
  triples: count,
  quads: count,
  transected: count,
  placed: z.object({ hairline: count, "mid-scalp": count, crown: count }),
  started_at: z.iso.datetime({ offset: true }).nullable(),
  ended_at: z.iso.datetime({ offset: true }).nullable(),
  notes: z.string().trim().max(1000),
});

const plan = z.object({
  donor_area: z.number().min(0).max(400),
  donor_density: z.number().min(0).max(150),
  safe_percent: z.number().min(5).max(50),
  used: count,
  zones: z.record(z.enum(SELECTABLE_ZONES), z.object({ area: z.number().min(0).max(300), density: z.number().min(0).max(80) })),
});

const followup = z.object({
  operation_date: day,
  done: z.partialRecord(z.enum(["d1", "d10", "m1", "m3", "m6", "m12"]), day),
  notes: z.string().trim().max(1000),
});

const course = z.object({
  title: z.string().trim().min(2).max(120),
  total: z.number().int().min(1).max(30),
  used: z.number().int().min(0).max(30),
  next_date: day.nullable(),
}).refine((item) => item.used <= item.total, { path: ["used"], message: "used cannot exceed total." });

const stock = z.object({
  name_ar: z.string().trim().min(1).max(120),
  name_en: z.string().trim().min(1).max(120),
  category: z.enum(STOCK_CATEGORIES),
  quantity: count,
  reorder_at: count,
  expires: day.nullable(),
});

export const recordSchemas = { operation, plan, followup, course, stock };

export interface RecordData {
  operation: z.infer<typeof operation>;
  plan: z.infer<typeof plan>;
  followup: z.infer<typeof followup>;
  course: z.infer<typeof course>;
  stock: z.infer<typeof stock>;
}

export interface ClinicRecord<K extends RecordKind = RecordKind> {
  id: string;
  kind: K;
  patient_id: string | null;
  doctor_id: string | null;
  patient_name: string | null;
  patient_phone: string | null;
  doctor_name: string | null;
  data: RecordData[K];
}

export type ClinicTools = { [K in RecordKind]: ClinicRecord<K>[] };
export const EMPTY_TOOLS: ClinicTools = { operation: [], plan: [], followup: [], course: [], stock: [] };

/** Totals the surgeon reads during a session. */
export function operationTotals(data: RecordData["operation"]) {
  const grafts = data.singles + data.doubles + data.triples + data.quads;
  const hairs = data.singles + data.doubles * 2 + data.triples * 3 + data.quads * 4;
  const placed = data.placed.hairline + data.placed["mid-scalp"] + data.placed.crown;
  const punched = grafts + data.transected;
  return {
    grafts,
    hairs,
    placed,
    waiting: Math.max(0, grafts - placed),
    ratio: grafts > 0 ? hairs / grafts : 0,
    transection: punched > 0 ? (data.transected / punched) * 100 : 0,
  };
}

/** What the donor area can give against what the bald zones need. */
export function planTotals(data: RecordData["plan"]) {
  const capacity = Math.round(data.donor_area * data.donor_density * (data.safe_percent / 100));
  const available = Math.max(0, capacity - data.used);
  const need = SELECTABLE_ZONES.map((zone) => Math.round(data.zones[zone].area * data.zones[zone].density));
  const total = need.reduce((sum, value) => sum + value, 0);
  return { capacity, available, need, total, balance: available - total };
}
