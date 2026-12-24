import { BookingProvider } from "@/components/BookingProvider";
import { BookingDialog } from "@/components/landing/BookingDialog";
import { BookingEngine } from "@/components/landing/BookingEngine";
import {
  ApproachSection,
  ClosingSection,
  FaqSection,
  FocusSection,
  HeroSection,
  IntroSection,
  JourneySection,
  SiteFooter,
  StatementSection,
} from "@/components/landing/HomeSections";
import { SmoothScroll } from "@/components/landing/Motion";
import { ResultsSection } from "@/components/landing/ResultsSection";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { StudioSection } from "@/components/landing/StudioSection";
import { TechniquesSection } from "@/components/landing/TechniquesSection";
import { TrackRequest } from "@/components/landing/TrackRequest";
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
      <SmoothScroll />
      <a
        href="#main"
        className="fixed start-4 top-3 z-[120] -translate-y-24 rounded-full bg-ink px-4 py-2 text-xs font-medium text-cream transition-transform focus:translate-y-0"
      >
        {t.skip}
      </a>
      <SiteHeader lang={lang} />
      <main id="main" className="overflow-x-clip">
        <HeroSection lang={lang} open={isClinicOpen(now)} next={next} />
        <IntroSection lang={lang} />
        <FocusSection lang={lang} />
        <ApproachSection lang={lang} />
        <TechniquesSection d={d} lang={lang} packages={packages} fallback={fallback} />
        <StatementSection lang={lang} doctors={doctors} />
        <ResultsSection lang={lang} />
        <StudioSection d={d} lang={lang} />
        <JourneySection d={d} lang={lang} today={now.date} />
        <FaqSection lang={lang} />
        <ClosingSection lang={lang} />
        <TrackRequest d={d} lang={lang} />
      </main>
      <SiteFooter lang={lang} whatsapp={whatsappUrl(t.whatsappMessage)} />
      <BookingDialog lang={lang}>
        <BookingEngine d={d} lang={lang} packages={packages} doctors={doctors} minDate={now.date} />
      </BookingDialog>
    </BookingProvider>
  );
}
