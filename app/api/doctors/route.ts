import { ApiException, ok, handleRouteError, parseWith, queryValue, readJson } from "@/lib/api";
import { assertAdminRequest } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { doctorCreateSchema, doctorQuerySchema, doctorUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/doctors — list doctors and credentials (active only by default). */
export async function GET(request: Request) {
  try {
    await assertAdminRequest(request);
    const url = new URL(request.url);
    const query = parseWith(doctorQuerySchema, {
      includeInactive: queryValue(url, "includeInactive"),
    });
    const includeInactive = query.includeInactive === "true";

    const sql = getSql();
    const rows = await sql`
      SELECT *
      FROM doctors
      WHERE (${!includeInactive}::boolean = FALSE OR is_active = TRUE)
      ORDER BY is_active DESC, years_experience DESC, full_name ASC
    `;

    return ok(rows);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/doctors — add a doctor, or update when `id` is included. */
export async function POST(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(doctorCreateSchema, await readJson(request));
    const sql = getSql();
    const certifications = JSON.stringify(input.certifications);

    if (input.id) {
      const rows = await sql`
        UPDATE doctors SET
          full_name = ${input.full_name},
          specialty = ${input.specialty},
          years_experience = ${input.years_experience},
          license_number = ${input.license_number},
          certifications = ${certifications}::jsonb,
          bio = ${input.bio ?? null},
          avatar_url = ${input.avatar_url ?? null},
          is_active = ${input.is_active}
        WHERE id = ${input.id}
        RETURNING *
      `;
      if (rows.length === 0) throw new ApiException(404, "Doctor not found.");
      return ok(rows[0]);
    }

    const rows = await sql`
      INSERT INTO doctors (full_name, specialty, years_experience, license_number, certifications, bio, avatar_url, is_active)
      VALUES (${input.full_name}, ${input.specialty}, ${input.years_experience}, ${input.license_number},
              ${certifications}::jsonb, ${input.bio ?? null}, ${input.avatar_url ?? null}, ${input.is_active})
      RETURNING *
    `;
    return ok(rows[0], 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** PATCH /api/doctors — partial update (for example, toggling is_active). */
export async function PATCH(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(doctorUpdateSchema, await readJson(request));
    const sql = getSql();
    const has = (key: keyof typeof input) => input[key] !== undefined;

    const rows = await sql`
      UPDATE doctors SET
        full_name = CASE WHEN ${has("full_name")}::boolean THEN ${input.full_name ?? null}::text ELSE full_name END,
        specialty = CASE WHEN ${has("specialty")}::boolean THEN ${input.specialty ?? null}::text ELSE specialty END,
        years_experience = CASE WHEN ${has("years_experience")}::boolean THEN ${input.years_experience ?? null}::int ELSE years_experience END,
        license_number = CASE WHEN ${has("license_number")}::boolean THEN ${input.license_number ?? null}::text ELSE license_number END,
        certifications = CASE WHEN ${has("certifications")}::boolean THEN ${JSON.stringify(input.certifications ?? [])}::jsonb ELSE certifications END,
        bio = CASE WHEN ${has("bio")}::boolean THEN ${input.bio ?? null}::text ELSE bio END,
        avatar_url = CASE WHEN ${has("avatar_url")}::boolean THEN ${input.avatar_url ?? null}::text ELSE avatar_url END,
        is_active = CASE WHEN ${has("is_active")}::boolean THEN ${input.is_active ?? true}::boolean ELSE is_active END
      WHERE id = ${input.id}
      RETURNING *
    `;
    if (rows.length === 0) throw new ApiException(404, "Doctor not found.");
    return ok(rows[0]);
  } catch (error) {
    return handleRouteError(error);
  }
}
