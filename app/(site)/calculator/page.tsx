import type { Metadata } from "next";
import { StudioSection } from "@/components/landing/StudioSection";
import { PageNext } from "@/components/landing/PageParts";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()].pages.calculator;
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function CalculatorPage() {
  const lang = await getLang();
  return (
    <>
      <StudioSection d={getDictionary(lang)} lang={lang} />
      <PageNext lang={lang} current="/calculator" />
    </>
  );
}
