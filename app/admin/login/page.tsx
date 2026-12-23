import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "NUV — Clinic Admin",
  robots: { index: false, follow: false },
};

/**
 * The clinic workspace has no password gate any more. Old links to
 * /admin/login go straight to the dashboard.
 */
export default function AdminLoginPage() {
  redirect("/admin");
}
