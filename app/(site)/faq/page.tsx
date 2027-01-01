import type { Metadata } from "next";
import { FaqSection } from "@/components/landing/HomeSections";
import { PageNext } from "@/components/landing/PageParts";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = landing[await getLang()].pages.faq;
  return { title: `${t.title} — NUV`, description: t.lead };
}

export default async function FaqPage() {
  const lang = await getLang();
  return (
    <>
      <FaqSection lang={lang} />
      <PageNext lang={lang} current="/faq" />
    </>
  );
}
