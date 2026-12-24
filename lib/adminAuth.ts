import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Optional password for the clinic workspace.
 * With ADMIN_PASSWORD set, /admin and every clinic API need a signed session
 * cookie. Without it the workspace stays open, which suits a demo only.
 */
export const ADMIN_COOKIE = "nuv_admin";
const SESSION_HOURS = 12;

function password(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

export function isAdminLocked(): boolean {
  return password() !== null;
}

function sign(value: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim() || `nuv-hair:${password()}`;
  return createHmac("sha256", secret).update(`${value}:${password()}`).digest("base64url");
}

function same(a: string, b: string): boolean {
  const left = createHmac("sha256", "nuv").update(a).digest();
  const right = createHmac("sha256", "nuv").update(b).digest();
  return timingSafeEqual(left, right);
}

export function isPasswordCorrect(input: string): boolean {
  const expected = password();
  return expected !== null && same(input, expected);
}

/** "expiry.signature". Changing the password signs everyone out. */
export function createSession(): { value: string; maxAge: number } {
  const expires = String(Date.now() + SESSION_HOURS * 3_600_000);
  return { value: `${expires}.${sign(expires)}`, maxAge: SESSION_HOURS * 3600 };
}

export function isSessionValid(cookie: string | undefined): boolean {
  if (!isAdminLocked()) return true;
  const [expires, signature] = (cookie ?? "").split(".");
  if (!expires || !signature || !same(signature, sign(expires))) return false;
  return Number(expires) > Date.now();
}
