import { AssessmentTeaser } from "@/components/landing/AssessmentTeaser";
import { Opening } from "@/components/landing/Brand";
import {
  ApproachSection,
  ClosingSection,
  FaqSection,
  HeroSection,
  IntroSection,
  JourneySection,
  LooksSection,
  TeamSection,
} from "@/components/landing/HomeSections";
import { ResultsSection } from "@/components/landing/ResultsSection";
import { SiteShell } from "@/components/landing/SiteShell";
import { StudioSection } from "@/components/landing/StudioSection";
import { TechniquesSection } from "@/components/landing/TechniquesSection";
import { TrustSection } from "@/components/landing/TrustSection";
import { getNextSlot } from "@/lib/availability";
import { isClinicOpen } from "@/lib/clinic";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { loadPublicPage } from "@/lib/publicPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { lang, packages, fallback, doctors, now } = await loadPublicPage();
  const d = getDictionary(lang);
  const t = landing[lang];
  const next = await getNextSlot(doctors, now);

  return (
    <SiteShell lang={lang} packages={packages} doctors={doctors} today={now.date} before={<Opening left={t.hero.left} right={t.hero.right} />}>
      <HeroSection lang={lang} open={isClinicOpen(now)} next={next} />
      <IntroSection lang={lang} />
      <TechniquesSection d={d} lang={lang} packages={packages} fallback={fallback} />
      <LooksSection lang={lang} />
      <ApproachSection lang={lang} />
      <TeamSection lang={lang} doctors={doctors} />
      <TrustSection lang={lang} />
      <ResultsSection lang={lang} />
      <StudioSection d={d} lang={lang} />
      <AssessmentTeaser lang={lang} />
      <JourneySection d={d} lang={lang} />
      <FaqSection lang={lang} />
      <ClosingSection lang={lang} />
    </SiteShell>
  );
}
