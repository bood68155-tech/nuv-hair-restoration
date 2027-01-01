import { z } from "zod";
import { isAdminLocked } from "@/lib/adminAuth";
import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import { CASE_TYPES, recordSchemas } from "@/lib/clinicRecords";
import { ensureClinicTools } from "@/lib/clinicSetup";
import { getSql } from "@/lib/db";
import { HAIR_TYPES } from "@/lib/hairTypes";
import { angleSchema, jpegSchema } from "@/lib/photoUpload";
import { NORWOOD_STAGES } from "@/types/clinic";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/),
  case_type: z.enum(CASE_TYPES),
  norwood: z.enum(NORWOOD_STAGES).nullable().default(null),
  hair_type: z.enum(HAIR_TYPES).nullable().default(null),
  notes: z.string().trim().max(600).default(""),
  consent: z.literal(true),
  angles: z.array(angleSchema).max(5).default([]),
  photos: z.array(z.object({ angle: angleSchema, image: jpegSchema })).max(5).default([]),
  /** Hidden field: people leave it empty, form bots fill it. */
  website: z.string().max(200).default(""),
});

const HOURLY_LIMIT = 30;

/**
 * POST /api/assessments — public request for a first opinion from photos.
 * It becomes a new lead. Photos are kept only when the workspace has a password;
 * in the open demo they never leave the visitor's device, and any sent here are dropped.
 */
export async function POST(request: Request) {
  try {
    const input = parseWith(schema, await readJson(request));
    if (input.website) return ok({ received: true, photos_saved: 0 }, 201);
    await ensureClinicTools();
    const sql = getSql();
    const recent = await sql`
      SELECT COUNT(*)::int AS count FROM workspace_records
      WHERE kind = 'lead' AND data->>'source' = 'website' AND created_at > NOW() - INTERVAL '1 hour'`;
    if (Number(recent[0].count) >= HOURLY_LIMIT) throw new ApiException(429, "Too many requests right now. Call the clinic, or try again later.");

    const photos = isAdminLocked() ? [...new Map(input.photos.map((item) => [item.angle, item])).values()] : [];
    const data = parseWith(recordSchemas.lead, {
      name: input.name,
      phone: input.phone,
      source: "website",
      stage: "new",
      case_type: input.case_type,
      norwood: input.norwood,
      hair_type: input.hair_type,
      value: 0,
      received_at: new Date().toISOString(),
      contacted_at: null,
      next_date: null,
      photos: isAdminLocked() ? photos.length : new Set(input.angles).size,
      notes: input.notes,
    });
    await sql`
      WITH lead AS (
        INSERT INTO workspace_records (kind, data) VALUES ('lead', ${JSON.stringify(data)}::jsonb) RETURNING id
      ), saved AS (
        INSERT INTO clinic_photos (record_id, angle, image)
        SELECT lead.id, p.angle, decode(p.image, 'base64')
        FROM lead, jsonb_to_recordset(${JSON.stringify(photos)}::jsonb) AS p(angle text, image text)
        RETURNING 1
      )
      SELECT id FROM lead`;
    return ok({ received: true, photos_saved: photos.length }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
