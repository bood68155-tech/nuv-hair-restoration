import { NextResponse } from "next/server";
import { ADMIN_COOKIE, createSession, isAdminLocked, isPasswordCorrect } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILURES = 8;
/** Per server instance: enough to slow guessing, not a replacement for a strong password. */
const failures = new Map<string, { count: number; since: number }>();

function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** POST /api/admin/session — sign in with the clinic password. */
export async function POST(request: Request) {
  if (!isAdminLocked()) return NextResponse.json({ ok: true });

  const key = clientKey(request);
  const now = Date.now();
  const entry = failures.get(key);
  if (entry && now - entry.since > WINDOW_MS) failures.delete(key);
  if ((failures.get(key)?.count ?? 0) >= MAX_FAILURES) {
    return NextResponse.json({ error: "Too many attempts.", code: "TOO_MANY" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== "string" || !isPasswordCorrect(body.password)) {
    const current = failures.get(key) ?? { count: 0, since: now };
    failures.set(key, { ...current, count: current.count + 1 });
    await new Promise((resolve) => setTimeout(resolve, 500));
    return NextResponse.json({ error: "Wrong password.", code: "WRONG_PASSWORD" }, { status: 401 });
  }

  failures.delete(key);
  const session = createSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && !new URL(request.url).hostname.match(/^(localhost|127\.0\.0\.1)$/),
    path: "/",
    maxAge: session.maxAge,
  });
  return response;
}

/** DELETE /api/admin/session — sign out. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(ADMIN_COOKIE);
  return response;
}
