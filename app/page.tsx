import { BookingProvider } from "@/components/BookingProvider";
import { ScrollReveal } from "@/components/ScrollReveal";
import { AboutPhilosophy } from "@/components/landing/AboutPhilosophy";
import { BookingEngine } from "@/components/landing/BookingEngine";
import { GraftCalculator } from "@/components/landing/GraftCalculator";
import { HairClinicSceneSlot } from "@/components/landing/HairClinicSceneSlot";
import { Hero } from "@/components/landing/Hero";
import { PackagesSection } from "@/components/landing/PackagesSection";
import { RecoveryTimeline } from "@/components/landing/RecoveryTimeline";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { getActiveDoctors, getActivePackages } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const lang = await getLang();
  const d = getDictionary(lang);

  // Packages come from Neon with a graceful mock fallback; doctors feed the booking form.
  const [{ packages, fallback }, doctors] = await Promise.all([getActivePackages(), getActiveDoctors()]);

  return (
    <BookingProvider>
      <ScrollReveal />
      <SiteHeader d={d} lang={lang} />
      <main>
        <Hero d={d} lang={lang} />
        <AboutPhilosophy d={d} lang={lang} />
        <PackagesSection d={d} lang={lang} packages={packages} fallback={fallback} />
        <GraftCalculator d={d} lang={lang} />
        <HairClinicSceneSlot d={d} lang={lang} />
        <RecoveryTimeline d={d} lang={lang} />
        <BookingEngine d={d} lang={lang} packages={packages} doctors={doctors} minDate={todayISO()} />
      </main>
      <SiteFooter d={d} lang={lang} />
    </BookingProvider>
  );
}
