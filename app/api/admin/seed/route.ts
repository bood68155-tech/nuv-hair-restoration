import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiException, fail, handleRouteError, ok, readJson } from "@/lib/api";
import { getOwnerSql } from "@/lib/db";
import { getDatabaseHealth } from "@/lib/dbHealth";
import { splitSqlStatements } from "@/lib/sqlFile";

export const dynamic = "force-dynamic";

const CONFIRM_WORD = "SEED";

// Literal segments keep the Turbopack file tracing static (see next.config.ts).
const FILES = [
  { label: "db/schema.sql", file: path.join(process.cwd(), "db", "schema.sql") },
  { label: "db/seed.sql", file: path.join(process.cwd(), "db", "seed.sql") },
] as const;

async function runFile(file: string): Promise<number> {
  const sql = getOwnerSql();
  const source = await readFile(file, "utf8");
  const statements = splitSqlStatements(source);
  for (const statement of statements) {
    // Statements come from the checked-in schema/seed files, not user input.
    await sql.query(statement, []);
  }
  return statements.length;
}

/**
 * POST /api/admin/seed — guarded demo data loader.
 *
 * Body: { confirm: "SEED" }
 * Applies db/schema.sql and db/seed.sql (both idempotent). It refuses to run
 * when the database already has clinic rows, so it cannot overwrite real data.
 */
export async function POST(request: Request) {
  try {
    const body = (await readJson(request)) as { confirm?: unknown } | null;
    if (!body || body.confirm !== CONFIRM_WORD) {
      return fail("Send { \"confirm\": \"SEED\" } to load demo data.", 400, { code: "SEED_NOT_CONFIRMED" });
    }

    const before = await getDatabaseHealth();
    if (before.status === "not_configured") {
      return fail("The clinic database is not configured yet.", 503, {
        code: "DB_NOT_CONFIGURED",
        hint: "Set DATABASE_URL in the deployment environment, then retry.",
      });
    }
    if (before.status === "unreachable") {
      return fail("The database could not be reached, so demo data was not loaded.", 503, {
        code: before.code,
        hint: "Open /api/health for the staged diagnosis.",
      });
    }
    if (before.status === "ok") {
      const rows = before.tables.reduce((sum, table) => sum + (table.rows ?? 0), 0);
      return fail("The database already contains clinic data, so demo data was not loaded.", 409, {
        code: "SEED_NOT_EMPTY",
        rows,
      });
    }

    const statements: Record<string, number> = {};
    for (const entry of FILES) {
      try {
        statements[entry.label] = await runFile(entry.file);
      } catch (error) {
        throw new ApiException(500, `Could not apply ${entry.label}.`, undefined, {
          code: "SEED_FILE_FAILED",
          detail: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const after = await getDatabaseHealth();
    return ok({ seeded: after.status === "ok", statements, health: after }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
