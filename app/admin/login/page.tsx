import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { ADMIN_COOKIE, isSessionValid } from "@/lib/adminAuth";
import { getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = {
  title: "NUV — Clinic workspace",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  // Open workspace, or already signed in: nothing to ask.
  if (isSessionValid((await cookies()).get(ADMIN_COOKIE)?.value)) redirect("/admin");
  const lang = await getLang();
  return <LoginForm d={getDictionary(lang)} lang={lang} />;
}
