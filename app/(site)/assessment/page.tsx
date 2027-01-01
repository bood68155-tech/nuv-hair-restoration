import type { Metadata } from "next";
import { AssessmentSection } from "@/components/landing/AssessmentSection";
import { isAdminLocked } from "@/lib/adminAuth";
import { CASE_TYPES } from "@/lib/clinicRecords";
import { isHairType } from "@/lib/hairTypes";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()];
  return { title: `${t.assessment.short} — NUV`, description: t.assessment.lead };
}

export default async function AssessmentPage({ searchParams }: { searchParams: Promise<{ case?: string; type?: string }> }) {
  const lang = await getLang();
  const { case: wanted, type } = await searchParams;
  return (
    <AssessmentSection
      key={`${wanted}-${type}`}
      lang={lang}
      keepsPhotos={isAdminLocked()}
      startCase={CASE_TYPES.find((item) => item === wanted) ?? (type === "women" ? "thinning" : undefined)}
      startType={isHairType(type) ? type : undefined}
    />
  );
}
