import { z } from "zod";
import { isAdminLocked } from "@/lib/adminAuth";
import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import { PHOTO_POINT_KEYS } from "@/lib/clinicRecords";
import { ensureClinicTools } from "@/lib/clinicSetup";
import { getSql } from "@/lib/db";
import { angleSchema, jpegSchema } from "@/lib/photoUpload";
import { idQuerySchema, uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const uploadSchema = z.object({ patient_id: uuidSchema, angle: angleSchema, point: z.enum(PHOTO_POINT_KEYS), image: jpegSchema });
const attachSchema = z.object({ record_id: uuidSchema, patient_id: uuidSchema });
const listSchema = z.object({ patient_id: uuidSchema.optional(), record_id: uuidSchema.optional() }).refine((value) => value.patient_id || value.record_id, "Give patient_id or record_id.");

/** Without a password anyone could open the photos, so the open demo stores none. */
function requireLock() {
  if (!isAdminLocked()) throw new ApiException(403, "Set ADMIN_PASSWORD before storing patient photos.", undefined, { code: "PHOTOS_NEED_PASSWORD" });
}

/** GET /api/photos?patient_id= | ?record_id= — what exists, without the images. */
export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams;
    const input = parseWith(listSchema, { patient_id: query.get("patient_id") ?? undefined, record_id: query.get("record_id") ?? undefined });
    await ensureClinicTools();
    const rows = await getSql()`
      SELECT id, angle, point FROM clinic_photos
      WHERE (${input.patient_id ?? null}::uuid IS NOT NULL AND patient_id = ${input.patient_id ?? null}::uuid)
         OR (${input.record_id ?? null}::uuid IS NOT NULL AND record_id = ${input.record_id ?? null}::uuid)
      ORDER BY created_at DESC`;
    return ok(rows);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/photos — one timeline photo; it takes the place of an earlier one in the same slot. */
export async function POST(request: Request) {
  try {
    requireLock();
    const input = parseWith(uploadSchema, await readJson(request));
    await ensureClinicTools();
    const rows = await getSql()`
      WITH old AS (
        DELETE FROM clinic_photos WHERE patient_id = ${input.patient_id} AND angle = ${input.angle} AND point = ${input.point}
      )
      INSERT INTO clinic_photos (patient_id, angle, point, image)
      VALUES (${input.patient_id}, ${input.angle}, ${input.point}, decode(${input.image}, 'base64'))
      RETURNING id, angle, point`;
    return ok(rows[0], 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** PATCH /api/photos — a lead became a patient: its photos move to the patient file, so deleting the lead keeps them. */
export async function PATCH(request: Request) {
  try {
    const input = parseWith(attachSchema, await readJson(request));
    await ensureClinicTools();
    const rows = await getSql()`UPDATE clinic_photos SET patient_id = ${input.patient_id}, record_id = NULL WHERE record_id = ${input.record_id} RETURNING id`;
    return ok({ moved: rows.length });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/photos?id= */
export async function DELETE(request: Request) {
  try {
    const { id } = parseWith(idQuerySchema, { id: new URL(request.url).searchParams.get("id") ?? "" });
    const rows = await getSql()`DELETE FROM clinic_photos WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) throw new ApiException(404, "Photo not found.");
    return ok(rows[0]);
  } catch (error) {
    return handleRouteError(error);
  }
}
