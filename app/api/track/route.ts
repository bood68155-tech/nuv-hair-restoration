import { z } from "zod";
import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import { toISODate } from "@/lib/appointments";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

const trackSchema = z.object({
  reference: z.uuid(),
  phone: z.string().trim().min(7).max(24),
});

/** Compare numbers by their digits, so "+966 55…" and "96655…" match. */
const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "");

/**
 * POST /api/track — a patient checks one request with its reference AND phone.
 * Returns the status and schedule only: no name, phone or medical data. A wrong
 * reference and a wrong phone give the same 404, so neither can be probed.
 */
export async function POST(request: Request) {
  try {
    const { reference, phone } = parseWith(trackSchema, await readJson(request));
    const rows = await getSql()`
      SELECT a.status, a.appointment_date, a.time_slot, p.phone, d.full_name AS doctor_name, k.name AS package_name
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN hair_packages k ON k.id = a.package_id
      WHERE a.id = ${reference}
    `;
    const row = rows[0];
    if (!row || digits(row.phone) !== digits(phone)) throw new ApiException(404, "Request not found.");
    return ok({
      status: row.status,
      appointment_date: toISODate(row.appointment_date),
      time_slot: row.time_slot,
      doctor_name: row.doctor_name,
      package_name: row.package_name,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
