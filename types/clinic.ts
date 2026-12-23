/**
 * Shared domain types for NUV Hair Restoration.
 * These types mirror the SQL schema in /db/schema.sql.
 */

export const NORWOOD_STAGES = ["NW1", "NW2", "NW3", "NW4", "NW5", "NW6", "NW7"] as const;
export type NorwoodStage = (typeof NORWOOD_STAGES)[number];

export const TECHNIQUES = ["DHI Sapphire", "FUE Micro", "PRP Boost"] as const;
export type Technique = (typeof TECHNIQUES)[number];

export const SCALP_ZONES = ["hairline", "mid-scalp", "crown", "donor"] as const;
export type ScalpZone = (typeof SCALP_ZONES)[number];
/** Zones a patient can select on the website (donor is clinical-only). */
export const SELECTABLE_ZONES = ["hairline", "mid-scalp", "crown"] as const;
export type SelectableZone = (typeof SELECTABLE_ZONES)[number];

export const APPOINTMENT_STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Statuses that hold a doctor's time slot (used by the double-booking constraint). */
export const ACTIVE_BOOKING_STATUSES: AppointmentStatus[] = ["pending", "confirmed"];

export const BOOKING_SOURCES = ["website", "ai_assistant", "whatsapp"] as const;
export type BookingSource = (typeof BOOKING_SOURCES)[number];

export const DOC_TYPES = ["consent_form", "pre_op_instructions", "post_op_plan", "doctor_report"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const TIME_SLOTS = [
  "09:00",
  "10:30",
  "12:00",
  "13:30",
  "15:00",
  "16:30",
  "18:00",
] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export interface Doctor {
  id: string;
  full_name: string;
  specialty: string;
  years_experience: number;
  license_number: string;
  certifications: string[];
  bio: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Patient {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  age: number | null;
  norwood_stage: NorwoodStage;
  donor_density: string | null;
  allergies: string | null;
  chronic_conditions: string | null;
  surgeon_notes: string | null;
  created_at: string;
}

export interface HairPackage {
  id: string;
  slug: string;
  name: string;
  technique: Technique;
  min_grafts: number;
  max_grafts: number;
  duration_label: string;
  /** Normalised to a number at the API boundary (PostgreSQL NUMERIC arrives as a string). */
  price_usd: number;
  description: string;
  is_active: boolean;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  package_id: string;
  selected_zones: ScalpZone[];
  estimated_min_grafts: number;
  estimated_max_grafts: number;
  appointment_date: string;
  time_slot: string;
  status: AppointmentStatus;
  booking_source: BookingSource;
  notes: string | null;
  created_at: string;
}

/** Appointment joined with display names, as returned by GET /api/appointments. */
export interface AppointmentRow extends Appointment {
  patient_name: string;
  patient_phone: string;
  patient_norwood_stage: NorwoodStage;
  doctor_name: string;
  package_name: string;
  package_technique: Technique;
}

export interface ConsentDocument {
  id: string;
  patient_id: string;
  appointment_id: string | null;
  doc_type: DocType;
  file_url: string | null;
  signed_at: string | null;
  created_at: string;
}

export interface ConsentDocumentRow extends ConsentDocument {
  patient_name: string;
  doctor_name: string | null;
  appointment_date: string | null;
}

/** Detailed document bundle used by the printable document view. */
export interface DocumentBundle {
  document: ConsentDocument;
  patient: Patient;
  appointment: (Appointment & { doctor_name: string; package_name: string; package_technique: Technique }) | null;
  doctor: Doctor | null;
}

export interface GraftEstimate {
  zones: SelectableZone[];
  norwood_stage: NorwoodStage | null;
  technique: Technique;
  min_grafts: number;
  max_grafts: number;
  min_cost_usd: number | null;
  max_cost_usd: number | null;
}

export interface ApiError {
  error: string;
  details?: Record<string, string[]>;
}

export interface PagedResult<T> {
  data: T[];
  count: number;
}
