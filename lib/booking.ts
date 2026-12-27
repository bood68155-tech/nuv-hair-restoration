import type { NextResponse } from "next/server";
import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import { findAlternativeSlots, isSlotConflictError, toISODate } from "@/lib/appointments";
import { getSql } from "@/lib/db";
import { todayISO } from "@/lib/format";
import { appointmentCreateSchema } from "@/lib/validation";

interface PackageLookup {
  id: string;
  name: string;
  technique: string;
  is_active: boolean;
}

/**
 * POST /api/bookings (public) and POST /api/appointments (admin) — create a booking.
 * - Accepts an existing patient_id or a nested patient profile (find-or-create by phone).
 * - New bookings always start as `pending`; an admin confirms them later.
 * - Returns 409 with alternative slots when the doctor already holds the slot.
 */
/** Public bookings accepted per hour. Stops a script from filling the calendar. */
const PUBLIC_HOURLY_LIMIT = 40;

export async function createBooking(request: Request, { fromPublic = false } = {}): Promise<NextResponse> {
  try {
    const input = parseWith(appointmentCreateSchema, await readJson(request));
    if (fromPublic && !input.patient) {
      throw new ApiException(422, "Validation failed.", { patient: ["Enter your details."] });
    }

    if (input.appointment_date < todayISO()) {
      throw new ApiException(422, "Validation failed.", {
        appointment_date: ["Appointment date must be today or later."],
      });
    }

    const sql = getSql();
    if (fromPublic) {
      const recent = await sql`
        SELECT GREATEST(
          (SELECT COUNT(*) FROM appointments WHERE created_at > NOW() - INTERVAL '1 hour'),
          (SELECT COUNT(*) FROM patients WHERE created_at > NOW() - INTERVAL '1 hour')
        )::int AS count`;
      if (Number(recent[0].count) >= PUBLIC_HOURLY_LIMIT) throw new ApiException(429, "Too many requests right now. Call the clinic, or try again later.");
    }

    // 1. Resolve the package (by id or slug) and make sure it is active.
    const pkgRows = input.package_id
      ? await sql`SELECT id, name, technique, is_active FROM hair_packages WHERE id = ${input.package_id}`
      : await sql`SELECT id, name, technique, is_active FROM hair_packages WHERE slug = ${input.package_slug ?? ""}`;
    const pkg = pkgRows[0] as PackageLookup | undefined;
    if (!pkg || !pkg.is_active) {
      throw new ApiException(422, "Selected package is not available.", {
        package_id: ["Select an active package."],
      });
    }

    // 2. Resolve the doctor and make sure they are active.
    const doctorRows = await sql`
      SELECT id FROM doctors WHERE id = ${input.doctor_id} AND is_active = TRUE
    `;
    if (doctorRows.length === 0) {
      throw new ApiException(422, "Selected doctor is not available.", {
        doctor_id: ["Select an active doctor."],
      });
    }

    // 3. Resolve the patient: existing id, existing phone, or a new profile.
    let patientId: string;
    let patientCreated = false;
    let notes = input.notes ?? null;

    if (input.patient_id && !fromPublic) {
      const found = await sql`SELECT id FROM patients WHERE id = ${input.patient_id}`;
      if (found.length === 0) {
        throw new ApiException(422, "Patient not found.", { patient_id: ["Patient does not exist."] });
      }
      patientId = input.patient_id;
    } else {
      const p = input.patient!;
      const existing = await sql`
        SELECT id FROM patients WHERE phone = ${p.phone} ORDER BY created_at ASC LIMIT 1
      `;
      if (existing.length > 0) {
        patientId = existing[0].id as string;
        if (fromPublic) {
          // Knowing a phone number must not be enough to change a medical file.
          // What the visitor typed goes to the booking, and the clinic decides.
          const typed = [p.full_name, p.allergies, p.chronic_conditions].filter(Boolean).join(" · ");
          notes = [notes, `${typed}`].filter(Boolean).join("\n").slice(0, 2000);
        } else {
        // Refresh the profile with the latest details without erasing clinical notes.
        await sql`
          UPDATE patients SET
            full_name = ${p.full_name},
            email = COALESCE(${p.email ?? null}::text, email),
            age = COALESCE(${p.age ?? null}::int, age),
            norwood_stage = ${p.norwood_stage},
            donor_density = COALESCE(${p.donor_density ?? null}::text, donor_density),
            allergies = COALESCE(${p.allergies ?? null}::text, allergies),
            chronic_conditions = COALESCE(${p.chronic_conditions ?? null}::text, chronic_conditions)
          WHERE id = ${patientId}
        `;
        }
      } else {
        const inserted = await sql`
          INSERT INTO patients (full_name, phone, email, age, norwood_stage, donor_density, allergies, chronic_conditions)
          VALUES (${p.full_name}, ${p.phone}, ${p.email ?? null}, ${p.age ?? null}, ${p.norwood_stage},
                  ${p.donor_density ?? null}, ${p.allergies ?? null}, ${p.chronic_conditions ?? null})
          RETURNING id
        `;
        patientId = inserted[0].id as string;
        patientCreated = true;
      }
    }

    // 4. PRP sessions never carry a graft count.
    const isPrp = pkg.technique === "PRP Boost";
    const minGrafts = isPrp ? 0 : input.estimated_min_grafts;
    const maxGrafts = isPrp ? 0 : input.estimated_max_grafts;

    // 5. Insert atomically; the partial unique index guards against double booking.
    let rows: Record<string, unknown>[] = [];
    try {
      rows = await sql`
        INSERT INTO appointments (
          patient_id, doctor_id, package_id, selected_zones,
          estimated_min_grafts, estimated_max_grafts,
          appointment_date, time_slot, status, booking_source, notes
        )
        VALUES (
          ${patientId}, ${input.doctor_id}, ${pkg.id}, ${JSON.stringify(input.selected_zones)}::jsonb,
          ${minGrafts}, ${maxGrafts},
          ${input.appointment_date}::date, ${input.time_slot}, 'pending', ${input.booking_source}, ${notes}
        )
        ON CONFLICT (doctor_id, appointment_date, time_slot) WHERE status IN ('pending', 'confirmed') DO NOTHING
        RETURNING *
      `;
    } catch (error) {
      if (isSlotConflictError(error)) rows = [];
      else throw error;
    }

    if (rows.length === 0) {
      const alternatives = await findAlternativeSlots(
        sql,
        input.doctor_id,
        input.appointment_date,
        input.time_slot,
      );
      throw new ApiException(
        409,
        "This doctor already has an active booking in this time slot.",
        { time_slot: ["This time slot is already booked. Choose an alternative."] },
        { code: "SLOT_CONFLICT", alternatives },
      );
    }

    const created = rows[0];
    if (fromPublic) {
      // Nothing here tells a visitor whether the phone number is already on file.
      return ok({
        id: created.id, status: created.status, appointment_date: toISODate(created.appointment_date), time_slot: created.time_slot,
        estimated_min_grafts: created.estimated_min_grafts, estimated_max_grafts: created.estimated_max_grafts,
      }, 201);
    }
    return ok(
      {
        ...created,
        appointment_date: toISODate(created.appointment_date),
        patient_created: patientCreated,
      },
      201,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
