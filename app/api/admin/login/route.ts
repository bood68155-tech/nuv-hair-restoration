import { ApiException, handleRouteError, ok, parseWith, readJson } from "@/lib/api";
import {
  ADMIN_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionValue,
  isAdminAuthConfigured,
  isAdminRequest,
  sessionCookieOptions,
  verifyAdminPassword,
} from "@/lib/auth";
import { adminLoginSchema } from "@/lib/validation";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/* Simple in-memory throttle: 8 failed attempts per IP per 10 minutes. */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 8;
const failures = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function isThrottled(key: string): boolean {
  const entry = failures.get(key);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
}

/** GET /api/admin/login — report whether auth is configured and a session is active. */
export async function GET(request: Request) {
  const response = ok({
    configured: isAdminAuthConfigured(),
    authenticated: await isAdminRequest(request),
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** POST /api/admin/login — exchange the clinic password for a signed session cookie. */
export async function POST(request: Request) {
  try {
    if (!isAdminAuthConfigured()) {
      throw new ApiException(
        503,
        "Admin access is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET.",
      );
    }

    const key = clientKey(request);
    if (isThrottled(key)) {
      throw new ApiException(429, "Too many failed attempts. Try again in a few minutes.");
    }

    const { password } = parseWith(adminLoginSchema, await readJson(request));
    if (!(await verifyAdminPassword(password))) {
      recordFailure(key);
      throw new ApiException(401, "Incorrect password.");
    }

    failures.delete(key);
    const response = ok({ authenticated: true });
    response.cookies.set({
      ...sessionCookieOptions,
      name: ADMIN_COOKIE,
      value: await createSessionValue(),
      maxAge: SESSION_TTL_SECONDS,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/admin/login — clear the session cookie (logout). */
export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set({ ...sessionCookieOptions, name: ADMIN_COOKIE, value: "", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
