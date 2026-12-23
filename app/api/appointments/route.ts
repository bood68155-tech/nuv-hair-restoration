import {
  ApiException,
  handleRouteError,
  ok,
  parseWith,
  queryValue,
  readJson,
} from "@/lib/api";
import { assertAdminRequest } from "@/lib/auth";
import { createBooking } from "@/lib/booking";
import { getSql } from "@/lib/db";
import {
  findAlternativeSlots,
  isSlotConflictError,
  toISODate,
} from "@/lib/appointments";
import { todayISO } from "@/lib/format";
import {
  appointmentQuerySchema,
  appointmentUpdateSchema,
  idQuerySchema,
} from "@/lib/validation";
import type { Appointment } from "@/types/clinic";

export const dynamic = "force-dynamic";

/** GET /api/appointments — list/filter bookings by status, date, month, doctor or patient. */
export async function GET(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const query = parseWith(appointmentQuerySchema, {
      status: queryValue(url, "status"),
      date: queryValue(url, "date"),
      month: queryValue(url, "month"),
      doctor_id: queryValue(url, "doctor_id"),
      patient_id: queryValue(url, "patient_id"),
      limit: queryValue(url, "limit"),
    });

    const status = query.status ?? null;
    const date = query.date ?? null;
    const monthStart = query.month ? `${query.month}-01` : null;
    const doctorId = query.doctor_id ?? null;
    const patientId = query.patient_id ?? null;

    const sql = getSql();
    const rows = await sql`
      SELECT
        a.*,
        p.full_name AS patient_name,
        p.phone AS patient_phone,
        p.norwood_stage AS patient_norwood_stage,
        d.full_name AS doctor_name,
        k.name AS package_name,
        k.technique AS package_technique
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN hair_packages k ON k.id = a.package_id
      WHERE (${status}::text IS NULL OR a.status = ${status}::text)
        AND (${date}::date IS NULL OR a.appointment_date = ${date}::date)
        AND (
          ${monthStart}::date IS NULL
          OR (a.appointment_date >= ${monthStart}::date AND a.appointment_date < (${monthStart}::date + INTERVAL '1 month'))
        )
        AND (${doctorId}::uuid IS NULL OR a.doctor_id = ${doctorId}::uuid)
        AND (${patientId}::uuid IS NULL OR a.patient_id = ${patientId}::uuid)
      ORDER BY a.appointment_date DESC, a.time_slot ASC
      LIMIT ${query.limit}
    `;

    return ok(rows.map((row) => ({ ...row, appointment_date: toISODate(row.appointment_date) })));
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/appointments — admin-created booking.
 * Public bookings use POST /api/bookings so the clinic dashboard stays closed.
 */
export async function POST(request: Request) {
  try {
    await assertAdminRequest(request);
  } catch (error) {
    return handleRouteError(error);
  }
  return createBooking(request);
}

/** PATCH /api/appointments — update status (confirm/complete/cancel) or reschedule. */
export async function PATCH(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(appointmentUpdateSchema, await readJson(request));
    const sql = getSql();

    const existingRows = await sql`SELECT * FROM appointments WHERE id = ${input.id}`;
    if (existingRows.length === 0) throw new ApiException(404, "Appointment not found.");
    const existing = existingRows[0] as unknown as Appointment;

    if (input.appointment_date && input.appointment_date < todayISO()) {
      throw new ApiException(422, "Validation failed.", {
        appointment_date: ["Appointment date must be today or later."],
      });
    }

    const has = (key: keyof typeof input) => input[key] !== undefined;

    try {
      const rows = await sql`
        UPDATE appointments SET
          status = CASE WHEN ${has("status")}::boolean THEN ${input.status ?? null}::text ELSE status END,
          appointment_date = CASE WHEN ${has("appointment_date")}::boolean THEN ${input.appointment_date ?? null}::date ELSE appointment_date END,
          time_slot = CASE WHEN ${has("time_slot")}::boolean THEN ${input.time_slot ?? null}::text ELSE time_slot END,
          doctor_id = CASE WHEN ${has("doctor_id")}::boolean THEN ${input.doctor_id ?? null}::uuid ELSE doctor_id END,
          package_id = CASE WHEN ${has("package_id")}::boolean THEN ${input.package_id ?? null}::uuid ELSE package_id END,
          selected_zones = CASE WHEN ${has("selected_zones")}::boolean THEN ${JSON.stringify(input.selected_zones ?? [])}::jsonb ELSE selected_zones END,
          estimated_min_grafts = CASE WHEN ${has("estimated_min_grafts")}::boolean THEN ${input.estimated_min_grafts ?? 0}::int ELSE estimated_min_grafts END,
          estimated_max_grafts = CASE WHEN ${has("estimated_max_grafts")}::boolean THEN ${input.estimated_max_grafts ?? 0}::int ELSE estimated_max_grafts END,
          notes = CASE WHEN ${has("notes")}::boolean THEN ${input.notes ?? null}::text ELSE notes END
        WHERE id = ${input.id}
        RETURNING *
      `;
      const updated = rows[0];
      return ok({ ...updated, appointment_date: toISODate(updated.appointment_date) });
    } catch (error) {
      if (isSlotConflictError(error)) {
        const doctorId = input.doctor_id ?? existing.doctor_id;
        const date = input.appointment_date ?? toISODate(existing.appointment_date);
        const slot = input.time_slot ?? existing.time_slot;
        const alternatives = await findAlternativeSlots(sql, doctorId, date, slot);
        throw new ApiException(
          409,
          "This doctor already has an active booking in this time slot.",
          { time_slot: ["This time slot is already booked. Choose an alternative."] },
          { code: "SLOT_CONFLICT", alternatives },
        );
      }
      throw error;
    }
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/appointments?id= — remove a booking (admin CRUD). */
export async function DELETE(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const { id } = parseWith(idQuerySchema, { id: queryValue(url, "id") });
    const sql = getSql();
    const rows = await sql`DELETE FROM appointments WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) throw new ApiException(404, "Appointment not found.");
    return ok({ deleted: true, id });
  } catch (error) {
    return handleRouteError(error);
  }
}
