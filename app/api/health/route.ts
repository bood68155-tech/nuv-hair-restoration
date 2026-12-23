import { getDatabaseHealth } from "@/lib/dbHealth";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — staged clinic database diagnosis.
 *
 * Reports, in order: environment variable, connection, schema, row counts.
 * It never returns the connection string or the password.
 */
export async function GET() {
  const health = await getDatabaseHealth();
  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
