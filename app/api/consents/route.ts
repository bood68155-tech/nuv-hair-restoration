import { ApiException, handleRouteError, ok, parseWith, queryValue, readJson } from "@/lib/api";
import { toISODate } from "@/lib/appointments";
import { assertAdminRequest } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { consentCreateSchema, consentQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/consents — list consent forms and medical documents (filter by patient/appointment/type). */
export async function GET(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const query = parseWith(consentQuerySchema, {
      patient_id: queryValue(url, "patient_id"),
      appointment_id: queryValue(url, "appointment_id"),
      doc_type: queryValue(url, "doc_type"),
      limit: queryValue(url, "limit"),
    });

    const patientId = query.patient_id ?? null;
    const appointmentId = query.appointment_id ?? null;
    const docType = query.doc_type ?? null;

    const sql = getSql();
    const rows = await sql`
      SELECT
        c.*,
        p.full_name AS patient_name,
        d.full_name AS doctor_name,
        a.appointment_date AS appointment_date
      FROM consent_documents c
      JOIN patients p ON p.id = c.patient_id
      LEFT JOIN appointments a ON a.id = c.appointment_id
      LEFT JOIN doctors d ON d.id = a.doctor_id
      WHERE (${patientId}::uuid IS NULL OR c.patient_id = ${patientId}::uuid)
        AND (${appointmentId}::uuid IS NULL OR c.appointment_id = ${appointmentId}::uuid)
        AND (${docType}::text IS NULL OR c.doc_type = ${docType}::text)
      ORDER BY c.created_at DESC
      LIMIT ${query.limit}
    `;

    return ok(
      rows.map((row) => ({
        ...row,
        appointment_date: row.appointment_date ? toISODate(row.appointment_date) : null,
      })),
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/consents — create a document, or update it (e.g. mark as signed) when `id` is supplied. */
export async function POST(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(consentCreateSchema, await readJson(request));
    const sql = getSql();

    // The appointment, when linked, must exist and belong to the same patient.
    if (input.appointment_id) {
      const appt = await sql`
        SELECT id, patient_id FROM appointments WHERE id = ${input.appointment_id}
      `;
      if (appt.length === 0) {
        throw new ApiException(422, "Linked appointment not found.", {
          appointment_id: ["Appointment does not exist."],
        });
      }
      if (appt[0].patient_id !== input.patient_id) {
        throw new ApiException(422, "Appointment does not belong to this patient.", {
          appointment_id: ["Select an appointment that belongs to the patient."],
        });
      }
    }

    if (input.id) {
      const rows = await sql`
        UPDATE consent_documents SET
          patient_id = ${input.patient_id},
          appointment_id = ${input.appointment_id ?? null}::uuid,
          doc_type = ${input.doc_type},
          file_url = ${input.file_url ?? null},
          signed_at = ${input.signed_at ?? null}::timestamptz
        WHERE id = ${input.id}
        RETURNING *
      `;
      if (rows.length === 0) throw new ApiException(404, "Document not found.");
      return ok(rows[0]);
    }

    const rows = await sql`
      INSERT INTO consent_documents (patient_id, appointment_id, doc_type, file_url, signed_at)
      VALUES (${input.patient_id}, ${input.appointment_id ?? null}::uuid, ${input.doc_type},
              ${input.file_url ?? null}, ${input.signed_at ?? null}::timestamptz)
      RETURNING *
    `;
    return ok(rows[0], 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
