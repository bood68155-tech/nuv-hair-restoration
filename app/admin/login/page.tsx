import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminSession } from "@/lib/auth";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { LanguageToggle } from "@/components/LanguageToggle";
import { getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "NUV — Clinic Admin",
  robots: { index: false, follow: false },
};

/** Only same-site admin paths are accepted as a post-login redirect. */
function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith("/admin")) return "/admin";
  if (value.startsWith("/admin/login")) return "/admin";
  return value;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const lang = await getLang();
  const d = getDictionary(lang);
  const { next } = await searchParams;
  const target = safeNext(next);

  if (await isAdminSession()) redirect(target);

  return (
    <div className="blueprint-fine flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line bg-canvas">
        <div className="shell flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label={d.brand.full}>
            <span className="font-en text-2xl font-semibold leading-none tracking-[-0.05em]">NUV</span>
            <span className="hidden border-s border-line ps-3 text-[13px] font-medium sm:block">
              {d.admin.brand}
            </span>
          </Link>
          <LanguageToggle lang={lang} label={d.nav.langLabel} />
        </div>
      </header>

      <main className="shell flex flex-1 items-center justify-center py-12 sm:py-16">
        <div className="w-full max-w-md">
          <AdminLoginForm d={d} next={target} />
          <Link href="/" className="link-line mt-6 text-sm text-muted hover:text-ink">
            {d.admin.backToSite}
          </Link>
        </div>
      </main>
    </div>
  );
}
