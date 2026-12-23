import {
  ApiException,
  handleRouteError,
  ok,
  parseWith,
  queryInt,
  queryValue,
  readJson,
} from "@/lib/api";
import { assertAdminRequest } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { idQuerySchema, patientCreateSchema, patientQuerySchema, patientUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/patients — list/search patient medical profiles, or fetch one with ?id=. */
export async function GET(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const sql = getSql();

    const id = queryValue(url, "id");
    if (id) {
      const { id: patientId } = parseWith(idQuerySchema, { id });
      const rows = await sql`SELECT * FROM patients WHERE id = ${patientId}`;
      if (rows.length === 0) throw new ApiException(404, "Patient not found.");
      return ok(rows[0]);
    }

    const query = parseWith(patientQuerySchema, {
      q: queryValue(url, "q"),
      norwood_stage: queryValue(url, "norwood_stage"),
    });
    const limit = queryInt(url, "limit", 200, 1, 500);
    const q = query.q ?? null;
    const like = q ? `%${q}%` : null;
    const stage = query.norwood_stage ?? null;

    const rows = await sql`
      SELECT *
      FROM patients
      WHERE (${like}::text IS NULL OR full_name ILIKE ${like}::text OR phone ILIKE ${like}::text OR COALESCE(email, '') ILIKE ${like}::text)
        AND (${stage}::text IS NULL OR norwood_stage = ${stage}::text)
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;

    return ok(rows);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/patients — create a patient medical profile. */
export async function POST(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(patientCreateSchema, await readJson(request));
    const sql = getSql();

    const rows = await sql`
      INSERT INTO patients (full_name, phone, email, age, norwood_stage, donor_density, allergies, chronic_conditions, surgeon_notes)
      VALUES (${input.full_name}, ${input.phone}, ${input.email ?? null}, ${input.age ?? null}, ${input.norwood_stage},
              ${input.donor_density ?? null}, ${input.allergies ?? null}, ${input.chronic_conditions ?? null},
              ${input.surgeon_notes ?? null})
      RETURNING *
    `;

    return ok(rows[0], 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** PATCH /api/patients — update a medical profile (Norwood stage, donor density, notes, ...). */
export async function PATCH(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(patientUpdateSchema, await readJson(request));
    const sql = getSql();
    const has = (key: keyof typeof input) => input[key] !== undefined;

    const rows = await sql`
      UPDATE patients SET
        full_name = CASE WHEN ${has("full_name")}::boolean THEN ${input.full_name ?? null}::text ELSE full_name END,
        phone = CASE WHEN ${has("phone")}::boolean THEN ${input.phone ?? null}::text ELSE phone END,
        email = CASE WHEN ${has("email")}::boolean THEN ${input.email ?? null}::text ELSE email END,
        age = CASE WHEN ${has("age")}::boolean THEN ${input.age ?? null}::int ELSE age END,
        norwood_stage = CASE WHEN ${has("norwood_stage")}::boolean THEN ${input.norwood_stage ?? null}::text ELSE norwood_stage END,
        donor_density = CASE WHEN ${has("donor_density")}::boolean THEN ${input.donor_density ?? null}::text ELSE donor_density END,
        allergies = CASE WHEN ${has("allergies")}::boolean THEN ${input.allergies ?? null}::text ELSE allergies END,
        chronic_conditions = CASE WHEN ${has("chronic_conditions")}::boolean THEN ${input.chronic_conditions ?? null}::text ELSE chronic_conditions END,
        surgeon_notes = CASE WHEN ${has("surgeon_notes")}::boolean THEN ${input.surgeon_notes ?? null}::text ELSE surgeon_notes END
      WHERE id = ${input.id}
      RETURNING *
    `;
    if (rows.length === 0) throw new ApiException(404, "Patient not found.");
    return ok(rows[0]);
  } catch (error) {
    return handleRouteError(error);
  }
}
