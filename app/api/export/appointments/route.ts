import { handleRouteError, parseWith, queryValue } from "@/lib/api";
import { toISODate } from "@/lib/appointments";
import { assertAdminRequest } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { monthKey } from "@/lib/format";
import { exportQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Escape a CSV cell and neutralise spreadsheet formula injection. */
function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * GET /api/export/appointments?month=YYYY-MM
 * Returns the month's appointments as a CSV file for clinic accounting.
 * Optional filters: status, doctor_id. Defaults to the current month.
 */
export async function GET(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const query = parseWith(exportQuerySchema, {
      month: queryValue(url, "month") ?? monthKey(),
      status: queryValue(url, "status"),
      doctor_id: queryValue(url, "doctor_id"),
    });

    const monthStart = `${query.month}-01`;
    const status = query.status ?? null;
    const doctorId = query.doctor_id ?? null;

    const sql = getSql();
    const rows = await sql`
      SELECT
        a.id, a.appointment_date, a.time_slot, a.status, a.booking_source,
        a.estimated_min_grafts, a.estimated_max_grafts, a.selected_zones, a.notes, a.created_at,
        p.full_name AS patient_name, p.phone AS patient_phone,
        d.full_name AS doctor_name,
        k.name AS package_name, k.technique AS package_technique, k.price_usd
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN hair_packages k ON k.id = a.package_id
      WHERE a.appointment_date >= ${monthStart}::date
        AND a.appointment_date < (${monthStart}::date + INTERVAL '1 month')
        AND (${status}::text IS NULL OR a.status = ${status}::text)
        AND (${doctorId}::uuid IS NULL OR a.doctor_id = ${doctorId}::uuid)
      ORDER BY a.appointment_date ASC, a.time_slot ASC
    `;

    const header = [
      "Reference",
      "Date",
      "Time",
      "Patient",
      "Phone",
      "Doctor",
      "Package",
      "Technique",
      "Zones",
      "Min Grafts",
      "Max Grafts",
      "Status",
      "Booking Source",
      "Package Price (USD)",
      "Notes",
      "Created At",
    ];

    const lines = [header.join(",")];
    for (const row of rows) {
      const zones = Array.isArray(row.selected_zones)
        ? (row.selected_zones as string[]).join(" / ")
        : String(row.selected_zones ?? "");
      const createdAt = row.created_at ? new Date(row.created_at).toISOString() : "";
      lines.push(
        [
          row.id,
          toISODate(row.appointment_date),
          row.time_slot,
          row.patient_name,
          row.patient_phone,
          row.doctor_name,
          row.package_name,
          row.package_technique,
          zones,
          row.estimated_min_grafts,
          row.estimated_max_grafts,
          row.status,
          row.booking_source,
          Number(row.price_usd).toFixed(2),
          row.notes ?? "",
          createdAt,
        ]
          .map(csvCell)
          .join(","),
      );
    }

    // UTF-8 BOM so Excel opens Arabic text correctly.
    const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
    const filename = `nuv-appointments-${query.month}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
