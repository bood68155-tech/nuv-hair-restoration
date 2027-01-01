import { z } from "zod";
import { HAIR_TYPES } from "@/lib/hairTypes";
import { NORWOOD_STAGES, SELECTABLE_ZONES, TECHNIQUES } from "@/types/clinic";

/** Doctor tools stored in `workspace_records`: one row per record, shape checked per kind. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().min(0).max(20000);

export const RECORD_KINDS = ["operation", "plan", "followup", "course", "stock", "lead", "account", "photos"] as const;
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

export const LEAD_STAGES = ["new", "contacted", "consultation", "quoted", "won", "lost"] as const;
export const LEAD_SOURCES = ["website", "instagram", "whatsapp", "ads", "referral", "walk_in"] as const;
export const CASE_TYPES = ["first", "repair", "thinning"] as const;
export const PAYMENT_METHODS = ["cash", "transfer", "card"] as const;
/** The five angles a doctor needs before giving a first opinion from photos. */
export const PHOTO_ANGLES = ["front", "top", "left", "right", "donor"] as const;
export type PhotoAngle = (typeof PHOTO_ANGLES)[number];
/** Moments on the photo timeline, in months after the session (null: before it). */
export const PHOTO_POINTS = [
  { key: "before", month: null },
  { key: "day", month: 0 },
  { key: "m1", month: 1 },
  { key: "m3", month: 3 },
  { key: "m6", month: 6 },
  { key: "m12", month: 12 },
] as const;
export type PhotoPoint = (typeof PHOTO_POINTS)[number]["key"];
export const PHOTO_POINT_KEYS = ["before", "day", "m1", "m3", "m6", "m12"] as const;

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
  /** When the oldest graft still waiting outside the body came out. */
  out_since: z.iso.datetime({ offset: true }).nullable().default(null),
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

const lead = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  source: z.enum(LEAD_SOURCES),
  stage: z.enum(LEAD_STAGES),
  case_type: z.enum(CASE_TYPES),
  norwood: z.enum(NORWOOD_STAGES).nullable(),
  /** Picked on the 3D head. Older records do not have it. */
  hair_type: z.enum(HAIR_TYPES).nullable().default(null),
  value: z.number().min(0).max(1_000_000),
  received_at: z.iso.datetime({ offset: true }),
  contacted_at: z.iso.datetime({ offset: true }).nullable(),
  next_date: day.nullable(),
  /** How many photos came with the request. */
  photos: z.number().int().min(0).max(5),
  notes: z.string().trim().max(1000),
});

const instalment = z.object({
  id: z.string().min(1).max(40),
  kind: z.enum(["deposit", "instalment"]),
  amount: z.number().min(0).max(1_000_000),
  due: day,
  paid_on: day.nullable(),
  method: z.enum(PAYMENT_METHODS).nullable(),
});

const account = z.object({
  title: z.string().trim().min(2).max(120),
  total: z.number().min(0).max(1_000_000),
  rows: z.array(instalment).max(24),
});

const photos = z.object({
  clinical_ok: z.boolean(),
  marketing_ok: z.boolean(),
  consent_date: day.nullable(),
  /** Demo patients show drawings instead of real photos. */
  sample: z.object({ stage: z.enum(NORWOOD_STAGES), points: z.array(z.enum(PHOTO_POINT_KEYS)) }).nullable(),
  notes: z.string().trim().max(1000),
});

export const recordSchemas = { operation, plan, followup, course, stock, lead, account, photos };

export interface RecordData {
  operation: z.infer<typeof operation>;
  plan: z.infer<typeof plan>;
  followup: z.infer<typeof followup>;
  course: z.infer<typeof course>;
  stock: z.infer<typeof stock>;
  lead: z.infer<typeof lead>;
  account: z.infer<typeof account>;
  photos: z.infer<typeof photos>;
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
export const EMPTY_TOOLS: ClinicTools = { operation: [], plan: [], followup: [], course: [], stock: [], lead: [], account: [], photos: [] };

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

/** What a patient agreed to pay, has paid and still owes. */
export function accountTotals(data: RecordData["account"], today: string) {
  const paid = data.rows.reduce((sum, row) => sum + (row.paid_on ? row.amount : 0), 0);
  const open = data.rows.filter((row) => !row.paid_on).sort((a, b) => a.due.localeCompare(b.due));
  const late = open.filter((row) => row.due < today);
  const planned = data.rows.reduce((sum, row) => sum + row.amount, 0);
  return { paid, left: Math.max(0, data.total - paid), next: open[0] ?? null, late, unplanned: Math.max(0, data.total - planned) };
}

/** Leads still in play whose next step is today or earlier, or that nobody has answered. */
export function leadNeedsAction(data: RecordData["lead"], today: string): boolean {
  if (data.stage === "won" || data.stage === "lost") return false;
  return data.stage === "new" || (data.next_date !== null && data.next_date <= today);
}
