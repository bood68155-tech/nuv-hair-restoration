import { ClosingSection, HeroSection, IntroSection } from "@/components/landing/HomeSections";
import { HairTypesExplorer } from "@/components/landing/HairTypesExplorer";
import { PagesSection } from "@/components/landing/PageParts";
import { getNextSlot } from "@/lib/availability";
import { isClinicOpen } from "@/lib/clinic";
import { loadPublicPage } from "@/lib/publicPage";

export default async function HomePage() {
  const { lang, doctors, now } = await loadPublicPage();
  const next = await getNextSlot(doctors, now);
  return (
    <>
      <HeroSection lang={lang} open={isClinicOpen(now)} next={next} />
      <IntroSection lang={lang} />
      <HairTypesExplorer lang={lang} teaser />
      <PagesSection lang={lang} />
      <ClosingSection lang={lang} />
    </>
  );
}
