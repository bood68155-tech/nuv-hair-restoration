import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { requireAdminPage } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const d = getDictionary(lang);
  return {
    title: d.admin.metaTitle,
    description: d.admin.metaDescription,
  };
}

export default async function AdminPage() {
  await requireAdminPage("/admin");
  const lang = await getLang();
  const d = getDictionary(lang);
  return <AdminDashboard d={d} lang={lang} today={todayISO()} />;
}
