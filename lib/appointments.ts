import { TIME_SLOTS } from "@/types/clinic";
import { addDaysISO, todayISO } from "@/lib/format";
import type { NeonSql } from "@/lib/db";

type Sql = NeonSql;

export interface SlotAlternative {
  appointment_date: string;
  time_slot: string;
}

/**
 * Normalise a DATE column value to YYYY-MM-DD.
 * The driver parses DATE as a local-midnight Date object, so local getters are
 * used to avoid a UTC shift to the previous day.
 */
export function toISODate(value: unknown): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value ?? "").slice(0, 10);
}

/**
 * Find the next free time slots for a doctor starting from `fromDate`.
 * Slots held by pending/confirmed appointments are skipped, as are past
 * times on the current day. Used when a requested slot conflicts.
 */
export async function findAlternativeSlots(
  sql: Sql,
  doctorId: string,
  fromDate: string,
  currentSlot: string | null,
  options: { days?: number; limit?: number } = {},
): Promise<SlotAlternative[]> {
  const days = options.days ?? 7;
  const limit = options.limit ?? 3;

  // Never suggest dates in the past for public bookings.
  const today = todayISO();
  const startDate = fromDate < today ? today : fromDate;
  const endDate = addDaysISO(startDate, days);

  const takenRows = await sql`
    SELECT appointment_date, time_slot
    FROM appointments
    WHERE doctor_id = ${doctorId}
      AND status IN ('pending', 'confirmed')
      AND appointment_date BETWEEN ${startDate}::date AND ${endDate}::date
  `;
  const taken = new Set(
    takenRows.map((row) => `${toISODate(row.appointment_date)}|${String(row.time_slot)}`),
  );

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const alternatives: SlotAlternative[] = [];

  for (let offset = 0; offset <= days && alternatives.length < limit; offset += 1) {
    const date = addDaysISO(startDate, offset);
    for (const slot of TIME_SLOTS) {
      if (alternatives.length >= limit) break;
      if (date === fromDate && slot === currentSlot) continue;
      if (date === today) {
        const [h, m] = slot.split(":").map(Number);
        if (h * 60 + m <= nowMinutes) continue;
      }
      if (taken.has(`${date}|${slot}`)) continue;
      alternatives.push({ appointment_date: date, time_slot: slot });
    }
  }

  return alternatives;
}

/** True when the doctor already holds an active (pending/confirmed) booking. */
export async function hasActiveConflict(
  sql: Sql,
  doctorId: string,
  date: string,
  slot: string,
  excludeAppointmentId?: string,
): Promise<boolean> {
  const rows = await sql`
    SELECT id
    FROM appointments
    WHERE doctor_id = ${doctorId}
      AND appointment_date = ${date}::date
      AND time_slot = ${slot}
      AND status IN ('pending', 'confirmed')
      AND (${excludeAppointmentId ?? null}::uuid IS NULL OR id <> ${excludeAppointmentId ?? null}::uuid)
    LIMIT 1
  `;
  return rows.length > 0;
}

export function isSlotConflictError(error: unknown): boolean {
  const pg = error as { code?: string; constraint?: string };
  return pg?.code === "23505" && pg?.constraint === "uniq_doctor_active_slot";
}
