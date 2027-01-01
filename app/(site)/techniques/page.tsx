import type { Metadata } from "next";
import { TechniquesSection } from "@/components/landing/TechniquesSection";
import { PageIntro, PageNext } from "@/components/landing/PageParts";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";
import { loadPublicPage } from "@/lib/publicPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()].pages.techniques;
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function TechniquesPage() {
  const { lang, packages, fallback } = await loadPublicPage();
  return (
    <>
      <PageIntro lang={lang} title={landing[lang].pages.techniques.title} lead={landing[lang].pages.techniques.lead} />
      <TechniquesSection d={getDictionary(lang)} lang={lang} packages={packages} fallback={fallback} />
      <PageNext lang={lang} current="/techniques" />
    </>
  );
}
