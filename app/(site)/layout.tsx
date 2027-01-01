import type { ReactNode } from "react";
import { FirstVisit } from "@/components/landing/FirstVisit";
import { SiteShell } from "@/components/landing/SiteShell";
import { Opening } from "@/components/landing/Brand";
import { landing } from "@/lib/landing";
import { loadPublicPage } from "@/lib/publicPage";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { lang, packages, doctors, now } = await loadPublicPage();
  const t = landing[lang].hero;
  return (
    <SiteShell lang={lang} packages={packages} doctors={doctors} today={now.date} before={<FirstVisit><Opening left={t.left} right={t.right} /></FirstVisit>}>
      {children}
    </SiteShell>
  );
}
