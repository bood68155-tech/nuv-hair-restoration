/**
 * Apply db/schema.sql and db/seed.sql to the Neon database.
 * Usage: npm run db:setup
 * Safe to re-run: schema uses IF NOT EXISTS and seed uses conflict guards.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPool, printCounts, projectRoot } from "./env.mjs";

const pool = await createPool();
try {
  for (const file of ["db/schema.sql", "db/seed.sql"]) {
    const sql = readFileSync(path.join(projectRoot, file), "utf8");
    await pool.query(sql);
    console.log(`Applied ${file}`);
  }
  await printCounts(pool);
} catch (error) {
  console.error("Database setup failed:", error.message ?? error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
