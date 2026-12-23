/**
 * Quick health check for the Neon connection and table counts.
 * Usage: npm run db:check
 */
import { createPool, printCounts } from "./env.mjs";

const pool = await createPool();
try {
  const { rows } = await pool.query("SELECT NOW() AS now, current_database() AS database");
  console.log(`Connected to ${rows[0].database} at ${rows[0].now.toISOString()}`);
  await printCounts(pool);
} catch (error) {
  console.error("Database check failed:", error.message ?? error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
