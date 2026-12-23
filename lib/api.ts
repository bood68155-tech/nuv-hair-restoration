import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { DatabaseNotConfiguredError } from "@/lib/db";
import { classifyDatabaseError, isDatabaseError } from "@/lib/dbHealth";

/** Error type that route handlers can throw to produce a controlled JSON response. */
export class ApiException extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, string[]>,
    public readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiException";
  }
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(
  error: string,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error, ...(extra ?? {}) }, { status });
}

function issuesToDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    details[key] = [...(details[key] ?? []), issue.message];
  }
  return details;
}

/** Parse a JSON request body; throws a 400 ApiException on malformed JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiException(400, "Request body must be valid JSON.");
  }
}

/** Validate unknown input with Zod; throws a 422 ApiException with field details. */
export function parseWith<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiException(422, "Validation failed.", issuesToDetails(result.error));
  }
  return result.data;
}

type PgError = { code?: string; constraint?: string; detail?: string; message?: string };

/** Central error mapper used by every route handler. */
export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof ApiException) {
    return NextResponse.json(
      { error: error.message, ...(error.details ? { details: error.details } : {}), ...(error.extra ?? {}) },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed.", details: issuesToDetails(error) },
      { status: 422 },
    );
  }

  if (error instanceof DatabaseNotConfiguredError) {
    return fail("The clinic database is not configured yet. Set DATABASE_URL in the deployment environment.", 503, {
      code: "DB_NOT_CONFIGURED",
      hint: "Open /api/health for the exact missing environment variable and setup steps.",
    });
  }

  const pg = error as PgError;
  switch (pg?.code) {
    case "23505":
      if (pg.constraint === "uniq_doctor_active_slot") {
        return fail("This doctor already has an active booking in this time slot.", 409, {
          code: "SLOT_CONFLICT",
        });
      }
      return fail("A record with these unique details already exists.", 409, {
        code: "UNIQUE_VIOLATION",
        constraint: pg.constraint,
      });
    case "23503":
      return fail("A referenced record does not exist.", 409, { code: "FOREIGN_KEY_VIOLATION" });
    case "23514":
      return fail("A value violates a database rule.", 422, {
        code: "CHECK_VIOLATION",
        constraint: pg.constraint,
      });
    case "22P02":
    case "22007":
    case "22008":
      return fail("One of the submitted values has an invalid format.", 400, {
        code: "INVALID_INPUT",
      });
    default:
      break;
  }

  // Connection, auth and missing-schema failures get a precise code so the
  // admin UI can explain the real cause and the next step.
  if (isDatabaseError(error)) {
    const classified = classifyDatabaseError(error);
    console.error("[api] Database error:", classified.code, error);
    return fail(classified.message, 503, {
      code: classified.code,
      hint: "Open /api/health for a staged diagnosis and setup steps.",
    });
  }

  console.error("[api] Unhandled error:", error);
  return fail("Unexpected server error. Please try again.", 500);
}

/** Read a single query-string value. */
export function queryValue(url: URL, key: string): string | undefined {
  const raw = url.searchParams.get(key);
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

/** Read a bounded integer query-string value. */
export function queryInt(url: URL, key: string, fallback: number, min: number, max: number): number {
  const raw = queryValue(url, key);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
