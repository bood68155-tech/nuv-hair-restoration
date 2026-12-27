import { z } from "zod";
import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import { EMPTY_TOOLS, RECORD_KINDS, recordSchemas, type ClinicRecord, type ClinicTools, type RecordKind } from "@/lib/clinicRecords";
import { ensureClinicTools } from "@/lib/clinicSetup";
import { getSql } from "@/lib/db";
import { closeSandbox, enterSandbox, isDemo } from "@/lib/sandbox";
import { idQuerySchema, uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  kind: z.enum(RECORD_KINDS),
  patient_id: uuidSchema.nullable().default(null),
  doctor_id: uuidSchema.nullable().default(null),
  data: z.unknown(),
});
const updateSchema = z.union([
  z.object({ id: uuidSchema, delta: z.number().int().min(-1000).max(1000) }),
  z.object({ id: uuidSchema, data: z.record(z.string(), z.unknown()) }),
]);

/** GET /api/workspace — every doctor-tool record, grouped by kind. */
export async function GET() {
  try {
    await ensureClinicTools();
    if (isDemo()) await enterSandbox();
    const rows = (await getSql()`
      SELECT r.id, r.kind, r.patient_id, r.doctor_id, r.data, p.full_name AS patient_name, p.phone AS patient_phone, d.full_name AS doctor_name
      FROM workspace_records r
      LEFT JOIN patients p ON p.id = r.patient_id
      LEFT JOIN doctors d ON d.id = r.doctor_id
      WHERE r.kind <> 'meta'
      ORDER BY r.created_at DESC, r.id
      LIMIT 1000
    `) as unknown as ClinicRecord[];
    const tools: ClinicTools = structuredClone(EMPTY_TOOLS);
    for (const row of rows) (tools[row.kind] as ClinicRecord[] | undefined)?.push(row);
    return ok(tools);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/workspace — add a record, or { "reset": true } to go back to the original demo data. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if ((body as { reset?: unknown } | null)?.reset === true) {
      if (isDemo()) await closeSandbox();
      else await ensureClinicTools(true);
      return ok({ reset: true });
    }
    const input = parseWith(createSchema, body);
    if (input.kind !== "stock" && input.kind !== "lead" && !input.patient_id) throw new ApiException(422, "Choose a patient.", { patient_id: ["Required."] });
    const data = parseWith(recordSchemas[input.kind] as z.ZodType, input.data);
    await ensureClinicTools();
    const rows = await getSql()`
      INSERT INTO workspace_records (kind, patient_id, doctor_id, data)
      VALUES (${input.kind}, ${input.patient_id}, ${input.doctor_id}, ${JSON.stringify(data)}::jsonb)
      RETURNING id`;
    return ok(rows[0], 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** PATCH /api/workspace — change some fields, or { id, delta } to move a stock quantity. */
export async function PATCH(request: Request) {
  try {
    const input = parseWith(updateSchema, await readJson(request));
    const sql = getSql();
    if ("delta" in input) {
      const rows = await sql`
        UPDATE workspace_records
        SET data = jsonb_set(data, '{quantity}', to_jsonb(LEAST(20000, GREATEST(0, (data->>'quantity')::int + ${input.delta}::int)))), updated_at = NOW()
        WHERE id = ${input.id} AND kind = 'stock' RETURNING id, data`;
      if (rows.length === 0) throw new ApiException(404, "Record not found.");
      return ok(rows[0]);
    }
    const found = await sql`SELECT kind, data FROM workspace_records WHERE id = ${input.id} AND kind <> 'meta'`;
    if (found.length === 0) throw new ApiException(404, "Record not found.");
    const data = parseWith(recordSchemas[found[0].kind as RecordKind] as z.ZodType, { ...(found[0].data as object), ...input.data });
    const rows = await sql`
      UPDATE workspace_records SET data = ${JSON.stringify(data)}::jsonb, updated_at = NOW() WHERE id = ${input.id} RETURNING id, data`;
    return ok(rows[0]);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/workspace?id= */
export async function DELETE(request: Request) {
  try {
    const { id } = parseWith(idQuerySchema, { id: new URL(request.url).searchParams.get("id") ?? "" });
    const rows = await getSql()`DELETE FROM workspace_records WHERE id = ${id} AND kind <> 'meta' RETURNING id`;
    if (rows.length === 0) throw new ApiException(404, "Record not found.");
    return ok(rows[0]);
  } catch (error) {
    return handleRouteError(error);
  }
}
