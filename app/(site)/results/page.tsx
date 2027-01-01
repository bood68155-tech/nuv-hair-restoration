import type { Metadata } from "next";
import { JourneySection, LooksSection } from "@/components/landing/HomeSections";
import { ResultsSection } from "@/components/landing/ResultsSection";
import { PageIntro, PageNext } from "@/components/landing/PageParts";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()].pages.results;
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function ResultsPage() {
  const lang = await getLang();
  return (
    <>
      <PageIntro lang={lang} title={landing[lang].pages.results.title} lead={landing[lang].pages.results.lead} />
      <ResultsSection lang={lang} />
      <JourneySection d={getDictionary(lang)} lang={lang} />
      <LooksSection lang={lang} />
      <PageNext lang={lang} current="/results" />
    </>
  );
}
