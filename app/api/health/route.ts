import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminLocked, isSessionValid } from "@/lib/adminAuth";
import { getDatabaseHealth } from "@/lib/dbHealth";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — staged clinic database diagnosis.
 *
 * Reports, in order: environment variable, connection, schema, row counts.
 * The host name is shown only to signed-in staff.
 * It never returns the connection string or the password.
 */
export async function GET() {
  const report = await getDatabaseHealth();
  const staff = isAdminLocked() && isSessionValid((await cookies()).get(ADMIN_COOKIE)?.value);
  const health = staff ? report : { ...report, target: null };
  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
