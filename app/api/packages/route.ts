import { ApiException, ok, handleRouteError, parseWith, queryValue, readJson } from "@/lib/api";
import { assertAdminRequest } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { packageInputSchema, packageQuerySchema } from "@/lib/validation";
import type { HairPackage } from "@/types/clinic";

export const dynamic = "force-dynamic";

function normalizePackage(row: Record<string, unknown>): HairPackage {
  return { ...(row as unknown as HairPackage), price_usd: Number(row.price_usd) };
}

/** GET /api/packages — list packages (active only by default; ?includeInactive=true for admin). */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const raw = {
      includeInactive: queryValue(url, "includeInactive"),
      technique: queryValue(url, "technique"),
    };
    const query = parseWith(packageQuerySchema, raw);
    const includeInactive = query.includeInactive === "true";
    // Inactive packages are clinic data; the public list only shows active ones.
    if (includeInactive) await assertAdminRequest(request);
    const technique = query.technique ?? null;

    const sql = getSql();
    const rows = await sql`
      SELECT *
      FROM hair_packages
      WHERE (${!includeInactive}::boolean = FALSE OR is_active = TRUE)
        AND (${technique}::text IS NULL OR technique = ${technique}::text)
      ORDER BY
        CASE technique WHEN 'DHI Sapphire' THEN 1 WHEN 'FUE Micro' THEN 2 ELSE 3 END,
        price_usd ASC
    `;

    return ok(rows.map(normalizePackage));
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/packages — create a package, or update one when `id` or an existing `slug` is supplied. */
export async function POST(request: Request) {
  try {
    await assertAdminRequest(request);
    const input = parseWith(packageInputSchema, await readJson(request));
    const sql = getSql();

    if (input.id) {
      const rows = await sql`
        UPDATE hair_packages SET
          slug = ${input.slug},
          name = ${input.name},
          technique = ${input.technique},
          min_grafts = ${input.min_grafts},
          max_grafts = ${input.max_grafts},
          duration_label = ${input.duration_label},
          price_usd = ${input.price_usd},
          description = ${input.description},
          is_active = ${input.is_active}
        WHERE id = ${input.id}
        RETURNING *
      `;
      if (rows.length === 0) throw new ApiException(404, "Package not found.");
      return ok(normalizePackage(rows[0]));
    }

    const rows = await sql`
      INSERT INTO hair_packages (slug, name, technique, min_grafts, max_grafts, duration_label, price_usd, description, is_active)
      VALUES (${input.slug}, ${input.name}, ${input.technique}, ${input.min_grafts}, ${input.max_grafts},
              ${input.duration_label}, ${input.price_usd}, ${input.description}, ${input.is_active})
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        technique = EXCLUDED.technique,
        min_grafts = EXCLUDED.min_grafts,
        max_grafts = EXCLUDED.max_grafts,
        duration_label = EXCLUDED.duration_label,
        price_usd = EXCLUDED.price_usd,
        description = EXCLUDED.description,
        is_active = EXCLUDED.is_active
      RETURNING *, (xmax = 0) AS inserted
    `;
    const { inserted, ...row } = rows[0] as Record<string, unknown> & { inserted?: boolean };
    return ok(normalizePackage(row), inserted === false ? 200 : 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
