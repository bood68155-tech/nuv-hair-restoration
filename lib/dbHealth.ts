import {
  DATABASE_URL_KEYS,
  describeDatabaseTarget,
  getSql,
  isTransientNetworkError,
  resolveDatabaseUrl,
  type DatabaseTarget,
  type DatabaseUrlSource,
} from "@/lib/db";

/** Machine-readable cause of the current data state. */
export type DatabaseHealthCode =
  | "DB_OK"
  | "DB_NOT_CONFIGURED"
  | "DB_UNREACHABLE"
  | "DB_AUTH_FAILED"
  | "DB_SCHEMA_MISSING"
  | "DB_EMPTY";

export type DatabaseHealthStatus = "ok" | "not_configured" | "unreachable" | "schema_missing" | "empty";

export type HealthStageKey = "env" | "connect" | "schema" | "data";
export type HealthStageState = "ok" | "failed" | "skipped";

export interface HealthStage {
  key: HealthStageKey;
  state: HealthStageState;
  /** Short technical detail (English, safe to show in the UI). */
  detail: string | null;
}

export const CLINIC_TABLES = ["doctors", "patients", "hair_packages", "appointments", "consent_documents"] as const;
export type ClinicTableName = (typeof CLINIC_TABLES)[number];

export interface HealthTable {
  name: ClinicTableName;
  exists: boolean;
  rows: number | null;
}

export interface DatabaseHealth {
  status: DatabaseHealthStatus;
  code: DatabaseHealthCode;
  /** Env var that supplied the URL, or null. Never the value. */
  envVar: DatabaseUrlSource | null;
  envCandidates: readonly string[];
  target: DatabaseTarget | null;
  stages: HealthStage[];
  tables: HealthTable[];
  latencyMs: number | null;
  server: string | null;
  error: { message: string; code: string | null } | null;
  checkedAt: string;
  runtime: { node: string; vercel: boolean; region: string | null; vercelEnv: string | null };
}

const TABLES = CLINIC_TABLES;

const CONNECT_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Database did not answer within ${ms / 1000}s.`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

interface DbErrorLike {
  message?: string;
  code?: string;
  cause?: { code?: string; message?: string };
}

const CONNECTION_PG_CODES = new Set(["28P01", "28000", "3D000", "42P01", "57P01", "53300", "08006", "08001"]);

/** True when an error came from the database/network layer (not a code bug). */
export function isDatabaseError(error: unknown): boolean {
  const err = (error ?? {}) as DbErrorLike;
  const code = err.code ?? err.cause?.code ?? null;
  if (code && (CONNECTION_PG_CODES.has(code) || /^08/.test(code))) return true;
  if (isTransientNetworkError(error)) return true;
  return /error connecting to database|fetch failed|connect timeout|ECONN|ENOTFOUND|EAI_AGAIN|socket hang up|password authentication failed|does not exist|permission denied for/i.test(
    `${err.message ?? ""} ${err.cause?.message ?? ""}`,
  );
}

/** Map a driver/Postgres error to a health code so the UI can act on it. */
export function classifyDatabaseError(error: unknown): {
  code: DatabaseHealthCode;
  message: string;
  pgCode: string | null;
} {
  const err = (error ?? {}) as DbErrorLike;
  const pgCode = err.code ?? err.cause?.code ?? null;
  const message = err.message ?? String(error);

  if (pgCode === "28P01" || pgCode === "28000" || /password authentication failed/i.test(message)) {
    return {
      code: "DB_AUTH_FAILED",
      message: "The database rejected the connection string. Check the user, password and database name.",
      pgCode,
    };
  }
  if (pgCode === "3D000" || /database .* does not exist/i.test(message)) {
    return {
      code: "DB_AUTH_FAILED",
      message: "The database name in the connection string does not exist.",
      pgCode,
    };
  }
  if (pgCode === "42P01" || /relation .* does not exist/i.test(message)) {
    return {
      code: "DB_SCHEMA_MISSING",
      message: "The database answered, but one of the clinic tables is missing.",
      pgCode,
    };
  }
  if (isTransientNetworkError(error) || /timeout|fetch failed|ENOTFOUND|ECONN|socket/i.test(`${message} ${err.cause?.message ?? ""}`)) {
    return {
      code: "DB_UNREACHABLE",
      message: "The app could not reach the database. Check the host, network access and SSL mode.",
      pgCode,
    };
  }
  return { code: "DB_UNREACHABLE", message: "The database query failed.", pgCode };
}

/**
 * Full, non-destructive health report for the clinic workspace.
 * It separates environment, connection, schema and data problems so the admin
 * UI can show the real cause instead of a generic failure banner.
 */
export async function getDatabaseHealth(): Promise<DatabaseHealth> {
  const runtime = {
    node: process.version,
    vercel: Boolean(process.env.VERCEL),
    region: process.env.VERCEL_REGION ?? null,
    vercelEnv: process.env.VERCEL_ENV ?? null,
  };
  const checkedAt = new Date().toISOString();
  const { url, source } = resolveDatabaseUrl();
  const target = describeDatabaseTarget(url);
  const base = {
    envVar: source,
    envCandidates: DATABASE_URL_KEYS,
    target,
    checkedAt,
    runtime,
    server: null,
    latencyMs: null,
    error: null,
  } as const;

  if (!url) {
    return {
      ...base,
      status: "not_configured",
      code: "DB_NOT_CONFIGURED",
      stages: [
        { key: "env", state: "failed", detail: `None of ${DATABASE_URL_KEYS.join(", ")} is set.` },
        { key: "connect", state: "skipped", detail: null },
        { key: "schema", state: "skipped", detail: null },
        { key: "data", state: "skipped", detail: null },
      ],
      tables: TABLES.map((name) => ({ name, exists: false, rows: null })),
    };
  }

  const startedAt = Date.now();
  let server: string | null = null;

  try {
    const sql = getSql();
    const rows = (await withTimeout(
      sql`SELECT current_database() AS database, version() AS version`,
      CONNECT_TIMEOUT_MS,
    )) as unknown as { database: string; version: string }[];
    server = rows[0]?.version?.split(" ").slice(0, 2).join(" ") ?? null;
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return {
      ...base,
      status: "unreachable",
      code: classified.code,
      latencyMs: Date.now() - startedAt,
      error: { message: classified.message, code: classified.pgCode },
      stages: [
        { key: "env", state: "ok", detail: `${source} is set.` },
        { key: "connect", state: "failed", detail: classified.message },
        { key: "schema", state: "skipped", detail: null },
        { key: "data", state: "skipped", detail: null },
      ],
      tables: TABLES.map((name) => ({ name, exists: false, rows: null })),
    };
  }

  const latencyMs = Date.now() - startedAt;

  try {
    const sql = getSql();
    const existsRows = (await withTimeout(
      sql`SELECT
            to_regclass('public.doctors') IS NOT NULL AS doctors,
            to_regclass('public.patients') IS NOT NULL AS patients,
            to_regclass('public.hair_packages') IS NOT NULL AS hair_packages,
            to_regclass('public.appointments') IS NOT NULL AS appointments,
            to_regclass('public.consent_documents') IS NOT NULL AS consent_documents`,
      CONNECT_TIMEOUT_MS,
    )) as unknown as Record<(typeof TABLES)[number], boolean>[];

    const exists = existsRows[0] ?? ({} as Record<(typeof TABLES)[number], boolean>);
    const tables: HealthTable[] = TABLES.map((name) => ({ name, exists: Boolean(exists[name]), rows: null }));
    const missing = tables.filter((table) => !table.exists).map((table) => table.name);

    if (missing.length > 0) {
      return {
        ...base,
        server,
        latencyMs,
        status: "schema_missing",
        code: "DB_SCHEMA_MISSING",
        error: { message: `Missing tables: ${missing.join(", ")}.`, code: null },
        stages: [
          { key: "env", state: "ok", detail: `${source} is set.` },
          { key: "connect", state: "ok", detail: `${latencyMs} ms` },
          { key: "schema", state: "failed", detail: `Missing: ${missing.join(", ")}` },
          { key: "data", state: "skipped", detail: null },
        ],
        tables,
      };
    }

    const countRows = (await withTimeout(
      sql`SELECT
            (SELECT count(*) FROM doctors)::int AS doctors,
            (SELECT count(*) FROM patients)::int AS patients,
            (SELECT count(*) FROM hair_packages)::int AS hair_packages,
            (SELECT count(*) FROM appointments)::int AS appointments,
            (SELECT count(*) FROM consent_documents)::int AS consent_documents`,
      CONNECT_TIMEOUT_MS,
    )) as unknown as Record<(typeof TABLES)[number], number>[];

    const counts = countRows[0] ?? ({} as Record<(typeof TABLES)[number], number>);
    const counted = tables.map((table) => ({ ...table, rows: Number(counts[table.name] ?? 0) }));
    const empty = counted.every((table) => (table.rows ?? 0) === 0);

    return {
      ...base,
      server,
      latencyMs,
      status: empty ? "empty" : "ok",
      code: empty ? "DB_EMPTY" : "DB_OK",
      stages: [
        { key: "env", state: "ok", detail: `${source} is set.` },
        { key: "connect", state: "ok", detail: `${latencyMs} ms` },
        { key: "schema", state: "ok", detail: `${TABLES.length}/${TABLES.length} tables` },
        { key: "data", state: empty ? "failed" : "ok", detail: empty ? "All tables are empty." : null },
      ],
      tables: counted,
    };
  } catch (error) {
    const classified = classifyDatabaseError(error);
    return {
      ...base,
      server,
      latencyMs,
      status: "unreachable",
      code: classified.code,
      error: { message: classified.message, code: classified.pgCode },
      stages: [
        { key: "env", state: "ok", detail: `${source} is set.` },
        { key: "connect", state: "ok", detail: `${latencyMs} ms` },
        { key: "schema", state: "failed", detail: classified.message },
        { key: "data", state: "skipped", detail: null },
      ],
      tables: TABLES.map((name) => ({ name, exists: false, rows: null })),
    };
  }
}
