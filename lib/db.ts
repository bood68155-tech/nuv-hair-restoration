import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/** Row-returning HTTP client: objects per row, no full-result wrapper. */
export type NeonSql = NeonQueryFunction<false, false>;

declare global {
  var __nuvSql: NeonSql | undefined;
}

/** Thrown when DATABASE_URL is missing so routes can return a clean 503. */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not configured. Copy .env.example to .env.local and set your Neon connection string.");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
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
function isTransientNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { message?: string; code?: string; name?: string; cause?: { code?: string; message?: string } };
  if (err.code && TRANSIENT_CODES.has(err.code)) return true;
  if (err.cause?.code && TRANSIENT_CODES.has(err.cause.code)) return true;
  const text = `${err.name ?? ""} ${err.message ?? ""} ${err.cause?.message ?? ""}`;
  return /error connecting to database|fetch failed|connect timeout|network/i.test(text);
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
  return retrying as unknown as NeonSql;
}

/**
 * Lazy singleton Neon HTTP client. The tagged-template function is safe to
 * reuse across requests and needs no connection pooling.
 */
export function getSql(): NeonSql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();
  if (!globalThis.__nuvSql) {
    globalThis.__nuvSql = createResilientSql(url);
  }
  return globalThis.__nuvSql;
}
