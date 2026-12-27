import { BookingProvider } from "@/components/BookingProvider";
import { AssessmentSection } from "@/components/landing/AssessmentSection";
import { BookingDialog } from "@/components/landing/BookingDialog";
import { BookingEngine } from "@/components/landing/BookingEngine";
import { GridLines, Opening } from "@/components/landing/Brand";
import {
  ApproachSection,
  ClosingSection,
  FaqSection,
  HeroSection,
  IntroSection,
  JourneySection,
  LooksSection,
  SiteFooter,
  TeamSection,
} from "@/components/landing/HomeSections";
import { SmoothScroll } from "@/components/landing/Motion";
import { ResultsSection } from "@/components/landing/ResultsSection";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { StudioSection } from "@/components/landing/StudioSection";
import { TechniquesSection } from "@/components/landing/TechniquesSection";
import { TrackRequest } from "@/components/landing/TrackRequest";
import { TrustSection } from "@/components/landing/TrustSection";
import { isAdminLocked } from "@/lib/adminAuth";
import { getNextSlot } from "@/lib/availability";
import { clinicNow, isClinicOpen, whatsappUrl } from "@/lib/clinic";
import { getActiveDoctors, getActivePackages } from "@/lib/data";
import { localizeDoctor } from "@/lib/demoTeam";
import { getDictionary } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const lang = await getLang();
  const d = getDictionary(lang);
  const t = landing[lang];
  const [{ packages, fallback }, team] = await Promise.all([getActivePackages(), getActiveDoctors()]);
  const doctors = team.map((doctor) => localizeDoctor(doctor, lang));
  const now = clinicNow();
  const next = await getNextSlot(doctors, now);

  return (
    <BookingProvider>
      <div className="site">
        <SmoothScroll />
        <a href="#intro" className="site-label fixed start-4 top-3 z-[210] -translate-y-24 bg-ink px-4 py-3 text-cream focus:translate-y-0">
          {t.skip}
        </a>
        <Opening left={t.hero.left} right={t.hero.right} />
        <SiteHeader lang={lang} />
        <main id="main" className="relative z-10 overflow-x-clip bg-cream">
          <HeroSection lang={lang} open={isClinicOpen(now)} next={next} />
          <IntroSection lang={lang} />
          <TechniquesSection d={d} lang={lang} packages={packages} fallback={fallback} />
          <LooksSection lang={lang} />
          <ApproachSection lang={lang} />
          <TeamSection lang={lang} doctors={doctors} />
          <TrustSection lang={lang} />
          <ResultsSection lang={lang} />
          <StudioSection d={d} lang={lang} />
          <AssessmentSection lang={lang} keepsPhotos={isAdminLocked()} />
          <JourneySection d={d} lang={lang} today={now.date} />
          <FaqSection lang={lang} />
          <TrackRequest d={d} lang={lang} />
          <ClosingSection lang={lang} />
        </main>
        <SiteFooter lang={lang} whatsapp={whatsappUrl(t.whatsappMessage)} />
        <GridLines />
        <BookingDialog lang={lang}>
          <BookingEngine d={d} lang={lang} packages={packages} doctors={doctors} minDate={now.date} />
        </BookingDialog>
      </div>
    </BookingProvider>
  );
}
