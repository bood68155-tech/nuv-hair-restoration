import type { Metadata } from "next";
import { ApproachSection, TeamSection } from "@/components/landing/HomeSections";
import { TrustSection } from "@/components/landing/TrustSection";
import { PageIntro, PageNext } from "@/components/landing/PageParts";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";
import { loadPublicPage } from "@/lib/publicPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()].pages.about;
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function AboutPage() {
  const { lang, doctors } = await loadPublicPage();
  return (
    <>
      <PageIntro lang={lang} title={landing[lang].pages.about.title} lead={landing[lang].pages.about.lead} />
      <ApproachSection lang={lang} />
      <TeamSection lang={lang} doctors={doctors} />
      <TrustSection lang={lang} />
      <PageNext lang={lang} current="/about" />
    </>
  );
}
