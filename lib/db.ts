import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/** Row-returning HTTP client: objects per row, no full-result wrapper. */
export type NeonSql = NeonQueryFunction<false, false>;

declare global {
  var __nuvSql: NeonSql | undefined;
  var __nuvSqlUrl: string | undefined;
}

/**
 * Env names that can hold the Postgres connection string.
 * Neon's Vercel integration sets DATABASE_URL; the Vercel Postgres/Neon
 * marketplace integrations inject POSTGRES_URL or POSTGRES_PRISMA_URL. Accept
 * all of them so a correct integration is never reported as "not configured".
 */
export const DATABASE_URL_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "NEON_DATABASE_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL_NON_POOLING",
] as const;

export type DatabaseUrlSource = (typeof DATABASE_URL_KEYS)[number];

/** Resolve the connection string and the env var it came from (never the value). */
export function resolveDatabaseUrl(): { url: string | null; source: DatabaseUrlSource | null } {
  for (const key of DATABASE_URL_KEYS) {
    const value = process.env[key]?.trim();
    if (value) return { url: value, source: key };
  }
  return { url: null, source: null };
}

/** Thrown when DATABASE_URL is missing so routes can return a clean 503. */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      `No database connection string found. Set one of: ${DATABASE_URL_KEYS.join(", ")} ` +
        "in .env.local (local) or in the Vercel project environment variables (production).",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDbConfigured(): boolean {
  return resolveDatabaseUrl().url !== null;
}

const RETRY_DELAYS_MS = [300, 900];
const TRANSIENT_CODES = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

/** True for transport-level failures that are safe to retry (never for Postgres errors). */
export function isTransientNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { message?: string; code?: string; name?: string; cause?: { code?: string; message?: string } };
  if (err.code && TRANSIENT_CODES.has(err.code)) return true;
  if (err.cause?.code && TRANSIENT_CODES.has(err.cause.code)) return true;
  const text = `${err.name ?? ""} ${err.message ?? ""} ${err.cause?.message ?? ""}`;
  return /error connecting to database|fetch failed|connect timeout|network|terminated|socket/i.test(text);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wrap the Neon HTTP tagged-template client with a short retry for transient
 * network errors (connection timeouts, resets). Database errors are not retried.
 */
function createResilientSql(url: string): NeonSql {
  const base = neon(url);
  const retrying = async (strings: TemplateStringsArray, ...params: unknown[]) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await base(strings, ...params);
      } catch (error) {
        const canRetry = isTransientNetworkError(error) && attempt < RETRY_DELAYS_MS.length;
        if (!canRetry) throw error;
        await wait(RETRY_DELAYS_MS[attempt]);
      }
    }
  };
  // Plain-text statements (the demo loader) go straight to the driver.
  return Object.assign(retrying, { query: base.query.bind(base) }) as unknown as NeonSql;
}

/**
 * Lazy singleton Neon HTTP client. The tagged-template function is safe to
 * reuse across requests and needs no connection pooling. The cache is keyed on
 * the URL so a changed environment (or a preview deployment) rebuilds it.
 */
export function getSql(): NeonSql {
  const { url, source } = resolveDatabaseUrl();
  if (!url) throw new DatabaseNotConfiguredError();
  if (!globalThis.__nuvSql || globalThis.__nuvSqlUrl !== url) {
    globalThis.__nuvSql = createResilientSql(url);
    globalThis.__nuvSqlUrl = url;
    console.info(`[db] Using connection string from ${source}.`);
  }
  return globalThis.__nuvSql;
}

export interface DatabaseTarget {
  host: string;
  database: string;
  pooled: boolean;
  ssl: boolean;
}

/** Describe the connection target without exposing the password. */
export function describeDatabaseTarget(url: string | null): DatabaseTarget | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      database: parsed.pathname.replace(/^\//, "") || "(default)",
      pooled: parsed.hostname.includes("-pooler"),
      ssl: parsed.searchParams.get("sslmode") !== "disable",
    };
  } catch {
    return null;
  }
}
