import type { ReactNode } from "react";
import { BookingProvider } from "@/components/BookingProvider";
import { BookingDialog } from "@/components/landing/BookingDialog";
import { BookingEngine } from "@/components/landing/BookingEngine";
import { GridLines } from "@/components/landing/Brand";
import { SiteFooter } from "@/components/landing/HomeSections";
import { SmoothScroll } from "@/components/landing/Motion";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { whatsappUrl } from "@/lib/clinic";
import { getDictionary, type Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { Doctor, HairPackage } from "@/types/clinic";

/** Header, footer and booking form around every public page. It stays mounted, so choices carry from page to page. */
export function SiteShell({ lang, packages, doctors, today, before, children }: {
  lang: Lang;
  packages: HairPackage[];
  doctors: Doctor[];
  today: string;
  before?: ReactNode;
  children: ReactNode;
}) {
  const t = landing[lang];
  return (
    <BookingProvider>
      <div className="site">
        <SmoothScroll />
        <a href="#main" className="site-label fixed start-4 top-3 z-[210] -translate-y-24 bg-ink px-4 py-3 text-cream focus:translate-y-0">
          {t.skip}
        </a>
        {before}
        <SiteHeader lang={lang} />
        <main id="main" className="relative z-10 overflow-x-clip bg-cream">{children}</main>
        <SiteFooter lang={lang} whatsapp={whatsappUrl(t.whatsappMessage)} />
        <GridLines />
        <BookingDialog lang={lang}>
          <BookingEngine d={getDictionary(lang)} lang={lang} packages={packages} doctors={doctors} minDate={today} />
        </BookingDialog>
      </div>
    </BookingProvider>
  );
}
