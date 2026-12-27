import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { isAdminLocked } from "@/lib/adminAuth";
import { clinicNow } from "@/lib/clinic";
import { getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const d = getDictionary(lang);
  return {
    title: d.admin.metaTitle,
    description: d.admin.metaDescription,
    robots: { index: false, follow: false },
  };
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const lang = await getLang();
  const d = getDictionary(lang);
  return <AdminDashboard d={d} lang={lang} today={clinicNow().date} locked={isAdminLocked()} startTab={(await searchParams).tab === "leads" ? "leads" : "overview"} />;
}
