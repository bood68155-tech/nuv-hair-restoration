import type { Metadata } from "next";
import { HairTypeCards } from "@/components/landing/HairTypeCards";
import { HairTypesExplorer } from "@/components/landing/HairTypesExplorer";
import { PageIntro, PageNext } from "@/components/landing/PageParts";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = hairTypesCopy[await getLang()];
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function HairTypesPage() {
  const lang = await getLang();
  const t = hairTypesCopy[lang];
  return (
    <>
      <PageIntro lang={lang} title={t.title} lead={t.lead} />
      <HairTypesExplorer lang={lang} />
      <HairTypeCards lang={lang} />
      <PageNext lang={lang} current="/hair-types" />
    </>
  );
}
