import type { Metadata } from "next";
import { AssessmentSection } from "@/components/landing/AssessmentSection";
import { SiteShell } from "@/components/landing/SiteShell";
import { isAdminLocked } from "@/lib/adminAuth";
import { CASE_TYPES } from "@/lib/clinicRecords";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";
import { loadPublicPage } from "@/lib/publicPage";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()];
  return { title: `${t.assessment.short} — NUV`, description: t.assessment.lead };
}

export default async function AssessmentPage({ searchParams }: { searchParams: Promise<{ case?: string }> }) {
  const { lang, packages, doctors, now } = await loadPublicPage();
  const wanted = (await searchParams).case;
  return (
    <SiteShell inner lang={lang} packages={packages} doctors={doctors} today={now.date}>
      <AssessmentSection lang={lang} keepsPhotos={isAdminLocked()} startCase={CASE_TYPES.find((item) => item === wanted)} />
    </SiteShell>
  );
}
