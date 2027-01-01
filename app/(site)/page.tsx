import { ClosingSection, IntroSection } from "@/components/landing/HomeSections";
import { HairJourney } from "@/components/landing/HairJourney";
import { PagesSection } from "@/components/landing/PageParts";
import { getNextSlot } from "@/lib/availability";
import { isClinicOpen } from "@/lib/clinic";
import { loadPublicPage } from "@/lib/publicPage";

export default async function HomePage() {
  const { lang, doctors, now } = await loadPublicPage();
  const next = await getNextSlot(doctors, now);
  return (
    <>
      <HairJourney lang={lang} open={isClinicOpen(now)} next={next} />
      <IntroSection lang={lang} />
      <PagesSection lang={lang} />
      <ClosingSection lang={lang} />
    </>
  );
}
