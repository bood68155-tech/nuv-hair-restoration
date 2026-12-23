import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Pin the workspace root to this folder so a stray lockfile in a parent
// directory is never picked up by Turbopack.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: projectRoot },
  // The guarded demo-data route reads the checked-in SQL files at runtime.
  // Include them in that route's serverless bundle.
  outputFileTracingIncludes: {
    "/api/admin/seed": ["./db/schema.sql", "./db/seed.sql"],
  },
};

export default nextConfig;
