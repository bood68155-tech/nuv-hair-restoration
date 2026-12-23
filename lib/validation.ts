import { z } from "zod";
import {
  BOOKING_SOURCES,
  DOC_TYPES,
  NORWOOD_STAGES,
  SCALP_ZONES,
  SELECTABLE_ZONES,
  TECHNIQUES,
} from "@/types/clinic";

/* -------------------------------------------------------------------------- */
/*  Shared primitives                                                         */
/* -------------------------------------------------------------------------- */

const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const emptyToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

const optionalText = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const optionalUuid = z.preprocess(
  emptyToNull,
  z.uuid("Must be a valid UUID.").nullable().optional(),
);

const optionalTimestamp = z.preprocess((value) => {
  if (typeof value === "string" && value.trim() === "") return null;
  if (value === null || value === undefined) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}, z.iso.datetime({ offset: true }).nullable().optional());

export const uuidSchema = z.uuid("Must be a valid UUID.");
export const idQuerySchema = z.object({ id: uuidSchema });
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must use YYYY-MM.");

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* -------------------------------------------------------------------------- */
/*  Packages                                                                  */
/* -------------------------------------------------------------------------- */

export const packageInputSchema = z
  .object({
    id: uuidSchema.optional(),
    slug: z.string().trim().toLowerCase().regex(SLUG_RE, "Use lowercase letters, numbers and dashes.").min(2).max(60),
    name: z.string().trim().min(2).max(120),
    technique: z.enum(TECHNIQUES),
    min_grafts: z.coerce.number().int().min(0).max(10000),
    max_grafts: z.coerce.number().int().min(0).max(10000),
    duration_label: z.string().trim().min(1).max(80),
    price_usd: z.coerce.number().min(0).max(1_000_000),
    description: z.string().trim().max(2000).default(""),
    is_active: z.boolean().default(true),
  })
  .superRefine((pkg, ctx) => {
    if (pkg.max_grafts < pkg.min_grafts) {
      ctx.addIssue({ code: "custom", path: ["max_grafts"], message: "max_grafts must be greater than or equal to min_grafts." });
    }
    if (pkg.technique === "PRP Boost") {
      if (pkg.min_grafts !== 0 || pkg.max_grafts !== 0) {
        ctx.addIssue({ code: "custom", path: ["max_grafts"], message: "PRP Boost packages do not use a graft range (set both to 0)." });
      }
    } else if (pkg.max_grafts === 0) {
      ctx.addIssue({ code: "custom", path: ["max_grafts"], message: "Surgical packages must include grafts (max_grafts > 0)." });
    }
  });

export type PackageInput = z.infer<typeof packageInputSchema>;

export const packageQuerySchema = z.object({
  includeInactive: z.enum(["true", "false"]).optional(),
  technique: z.enum(TECHNIQUES).optional(),
});

/* -------------------------------------------------------------------------- */
/*  Doctors                                                                   */
/* -------------------------------------------------------------------------- */

export const doctorFields = {
  full_name: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(2).max(140),
  years_experience: z.coerce.number().int().min(0).max(70),
  license_number: z.string().trim().min(3).max(60),
  certifications: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  bio: optionalText(2000),
  avatar_url: optionalText(500),
  is_active: z.boolean().default(true),
};

export const doctorCreateSchema = z.object({ ...doctorFields, id: uuidSchema.optional() });
export const doctorUpdateSchema = z
  .object({ id: uuidSchema, ...doctorFields })
  .partial()
  .extend({ id: uuidSchema });

export type DoctorCreateInput = z.infer<typeof doctorCreateSchema>;
export type DoctorUpdateInput = z.infer<typeof doctorUpdateSchema>;

export const doctorQuerySchema = z.object({
  includeInactive: z.enum(["true", "false"]).optional(),
});

/* -------------------------------------------------------------------------- */
/*  Patients                                                                  */
/* -------------------------------------------------------------------------- */

const patientFields = {
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(PHONE_RE, "Enter a valid phone number (7–20 digits, optional +)."),
  email: z.preprocess(emptyToNull, z.email("Enter a valid email address.").max(160).nullable().optional()),
  age: z.preprocess(
    emptyToNull,
    z.coerce.number().int("Age must be a whole number.").min(16, "Age must be 16 or older.").max(100).nullable().optional(),
  ),
  norwood_stage: z.enum(NORWOOD_STAGES),
  donor_density: optionalText(200),
  allergies: optionalText(500),
  chronic_conditions: optionalText(500),
  surgeon_notes: optionalText(3000),
};

export const patientCreateSchema = z.object({
  ...patientFields,
  norwood_stage: z.enum(NORWOOD_STAGES).default("NW3"),
});

export const patientUpdateSchema = z
  .object({ id: uuidSchema, ...patientFields })
  .partial()
  .extend({ id: uuidSchema });

export type PatientCreateInput = z.infer<typeof patientCreateSchema>;
export type PatientUpdateInput = z.infer<typeof patientUpdateSchema>;

export const patientQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  norwood_stage: z.enum(NORWOOD_STAGES).optional(),
});

/* -------------------------------------------------------------------------- */
/*  Appointments                                                              */
/* -------------------------------------------------------------------------- */

export const timeSlotSchema = z.string().trim().regex(TIME_RE, "Time slot must use HH:MM (24h).");
export const zonesSchema = z
  .array(z.enum(SCALP_ZONES))
  .min(1, "Select at least one scalp zone.")
  .max(4)
  .refine((zones) => new Set(zones).size === zones.length, "Zones must not repeat.");

export const appointmentCreateSchema = z
  .object({
    patient_id: uuidSchema.optional(),
    patient: patientCreateSchema.optional(),
    doctor_id: uuidSchema,
    package_id: uuidSchema.optional(),
    package_slug: z.string().trim().toLowerCase().regex(SLUG_RE).optional(),
    selected_zones: zonesSchema,
    estimated_min_grafts: z.coerce.number().int().min(0).max(10000),
    estimated_max_grafts: z.coerce.number().int().min(0).max(10000),
    appointment_date: z.iso.date("Date must use YYYY-MM-DD."),
    time_slot: timeSlotSchema,
    booking_source: z.enum(BOOKING_SOURCES).default("website"),
    notes: optionalText(2000),
  })
  .superRefine((value, ctx) => {
    if (!value.patient_id && !value.patient) {
      ctx.addIssue({ code: "custom", path: ["patient"], message: "Provide patient_id or a patient object." });
    }
    if (value.patient_id && value.patient) {
      ctx.addIssue({ code: "custom", path: ["patient_id"], message: "Provide patient_id or patient, not both." });
    }
    if (!value.package_id && !value.package_slug) {
      ctx.addIssue({ code: "custom", path: ["package_id"], message: "Provide package_id or package_slug." });
    }
    if (value.estimated_max_grafts < value.estimated_min_grafts) {
      ctx.addIssue({ code: "custom", path: ["estimated_max_grafts"], message: "estimated_max_grafts must be >= estimated_min_grafts." });
    }
  });

export type AppointmentCreateInput = z.infer<typeof appointmentCreateSchema>;

export const appointmentUpdateSchema = z
  .object({
    id: uuidSchema,
    status: z.enum(["pending", "confirmed", "completed", "cancelled"]).optional(),
    appointment_date: z.iso.date("Date must use YYYY-MM-DD.").optional(),
    time_slot: timeSlotSchema.optional(),
    doctor_id: uuidSchema.optional(),
    package_id: uuidSchema.optional(),
    selected_zones: zonesSchema.optional(),
    estimated_min_grafts: z.coerce.number().int().min(0).max(10000).optional(),
    estimated_max_grafts: z.coerce.number().int().min(0).max(10000).optional(),
    notes: optionalText(2000),
  })
  .refine(
    (value) => Object.keys(value).some((key) => key !== "id"),
    "Provide at least one field to update.",
  );

export type AppointmentUpdateInput = z.infer<typeof appointmentUpdateSchema>;

export const appointmentQuerySchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]).optional(),
  date: z.iso.date().optional(),
  month: monthSchema.optional(),
  doctor_id: uuidSchema.optional(),
  patient_id: uuidSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

/* -------------------------------------------------------------------------- */
/*  Consent documents                                                         */
/* -------------------------------------------------------------------------- */

export const consentCreateSchema = z.object({
  id: uuidSchema.optional(),
  patient_id: uuidSchema,
  appointment_id: optionalUuid,
  doc_type: z.enum(DOC_TYPES),
  file_url: optionalText(500),
  signed_at: optionalTimestamp,
});

export type ConsentCreateInput = z.infer<typeof consentCreateSchema>;

export const consentQuerySchema = z.object({
  patient_id: uuidSchema.optional(),
  appointment_id: uuidSchema.optional(),
  doc_type: z.enum(DOC_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

/* -------------------------------------------------------------------------- */
/*  AI booking assistant                                                      */
/* -------------------------------------------------------------------------- */

export const aiBookingSchema = z.object({
  message: z.string().trim().min(2, "Ask a question first.").max(1000),
  locale: z.enum(["ar", "en"]).default("ar"),
  norwood_stage: z.enum(NORWOOD_STAGES).optional(),
  zones: z.array(z.enum(SELECTABLE_ZONES)).max(3).optional(),
  technique: z.enum(TECHNIQUES).optional(),
  doctor_id: uuidSchema.optional(),
  appointment_date: z.iso.date().optional(),
  time_slot: timeSlotSchema.optional(),
});

export type AiBookingInput = z.infer<typeof aiBookingSchema>;

/* -------------------------------------------------------------------------- */
/*  Export                                                                    */
/* -------------------------------------------------------------------------- */

export const exportQuerySchema = z.object({
  month: monthSchema.optional(),
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]).optional(),
  doctor_id: uuidSchema.optional(),
});

/* -------------------------------------------------------------------------- */
/*  Admin session                                                             */
/* -------------------------------------------------------------------------- */

export const adminLoginSchema = z.object({
  password: z.string().min(1, "Enter the clinic password.").max(200, "Password is too long."),
});
