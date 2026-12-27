import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Pin the workspace root to this folder so a stray lockfile in a parent
// directory is never picked up by Turbopack.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

// Next.js puts small inline scripts in every page, so scripts keep 'unsafe-inline';
// everything else is limited to this site and the two photo sources.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${process.env.NODE_ENV === "development" ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // The NUV studio site may show this page in a frame; nobody else can.
  "frame-ancestors 'self' https://nuv-olive.vercel.app",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  poweredByHeader: false,
  turbopack: { root: projectRoot },
  // The guarded demo-data route reads the checked-in SQL files at runtime.
  // Include them in that route's serverless bundle.
  outputFileTracingIncludes: {
    "/api/admin/seed": ["./db/schema.sql", "./db/seed.sql"],
  },
};

export default nextConfig;
