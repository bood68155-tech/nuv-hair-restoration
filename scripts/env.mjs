/**
 * Minimal .env loader for Node scripts (no extra dependency).
 * Loads .env.local first, then .env. Existing process.env values win.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(projectRoot, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(match[1] in process.env)) process.env[match[1]] = value;
    }
    break;
  }
}

export function requireDatabaseUrl() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is missing. Copy .env.example to .env.local and set your Neon URL.");
    process.exit(1);
  }
  return url;
}

export async function createPool() {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  const { default: ws } = await import("ws");
  neonConfig.webSocketConstructor = ws;
  return new Pool({ connectionString: requireDatabaseUrl(), max: 1 });
}

export async function printCounts(pool) {
  const { rows } = await pool.query(`
    SELECT 'doctors' AS table_name, COUNT(*)::int AS rows FROM doctors
    UNION ALL SELECT 'patients', COUNT(*)::int FROM patients
    UNION ALL SELECT 'hair_packages', COUNT(*)::int FROM hair_packages
    UNION ALL SELECT 'appointments', COUNT(*)::int FROM appointments
    UNION ALL SELECT 'consent_documents', COUNT(*)::int FROM consent_documents
  `);
  console.table(rows);
}
