import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiException } from "@/lib/api";

/**
 * Cookie-based admin session.
 *
 * - `ADMIN_PASSWORD` is the single shared clinic password (no user table).
 * - `ADMIN_SESSION_SECRET` signs the session cookie (HMAC-SHA256).
 * Both must be set; otherwise admin access is disabled and login returns 503.
 */

export const ADMIN_COOKIE = "nuv_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const SIGNING_CONTEXT = "nuv-admin-session";
const encoder = new TextEncoder();

export function isAdminAuthConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET);
}

function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET ?? "";
}

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Length-independent comparison so failures do not leak byte positions. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** True when the submitted password matches ADMIN_PASSWORD. */
export async function verifyAdminPassword(candidate: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !sessionSecret()) return false;
  const submitted = await hmac(`password:${candidate}`);
  const reference = await hmac(`password:${expected}`);
  return safeEqual(submitted, reference);
}

/** Create a signed `expires.signature` cookie value. */
export async function createSessionValue(now = Date.now()): Promise<string> {
  const expires = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  return `${expires}.${await hmac(`${SIGNING_CONTEXT}:${expires}`)}`;
}

/** Verify the signature and the expiry of a session cookie value. */
export async function isValidSessionValue(value: string | undefined | null): Promise<boolean> {
  if (!value || !isAdminAuthConfigured()) return false;
  const [rawExpires, signature] = value.split(".");
  const expires = Number(rawExpires);
  if (!Number.isInteger(expires) || !signature) return false;
  if (expires * 1000 <= Date.now()) return false;
  return safeEqual(signature, await hmac(`${SIGNING_CONTEXT}:${expires}`));
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return undefined;
}

/** True when the request carries a valid admin session cookie. */
export async function isAdminRequest(request: Request): Promise<boolean> {
  return isValidSessionValue(readCookie(request.headers.get("cookie"), ADMIN_COOKIE));
}

/** Throw a 401 (or 503 when auth is not configured) for protected API routes. */
export async function assertAdminRequest(request: Request): Promise<void> {
  if (!isAdminAuthConfigured()) {
    throw new ApiException(
      503,
      "Admin access is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET.",
    );
  }
  if (!(await isAdminRequest(request))) {
    throw new ApiException(401, "Admin session required.", undefined, { code: "ADMIN_UNAUTHORIZED" });
  }
}

/** Server-component check: true when the visitor has a valid session cookie. */
export async function isAdminSession(): Promise<boolean> {
  const store = await cookies();
  return isValidSessionValue(store.get(ADMIN_COOKIE)?.value);
}

/** Server-component guard: send unauthenticated visitors to the login page. */
export async function requireAdminPage(returnTo = "/admin"): Promise<void> {
  if (await isAdminSession()) return;
  redirect(`/admin/login?next=${encodeURIComponent(returnTo)}`);
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
