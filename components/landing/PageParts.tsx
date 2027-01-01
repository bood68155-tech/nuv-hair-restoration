import Image from "next/image";
import Link from "next/link";
import { HairRule } from "@/components/landing/HairRule";
import { Go, RiseText } from "@/components/landing/Pieces";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { WRAP } from "@/lib/wrap";

export function Crumbs({ lang, trail = [], here }: { lang: Lang; trail?: { label: string; href: string }[]; here: string }) {
  const t = landing[lang];
  return (
    <nav aria-label={t.footerPages}>
      <ol className="site-label flex flex-wrap gap-x-2 opacity-80">
        {[{ label: t.home, href: "/" }, ...trail].map((item) => (
          <li key={item.href} className="flex gap-2"><Link href={item.href} className="hover-line">{item.label}</Link><span aria-hidden>/</span></li>
        ))}
        <li aria-current="page" className="font-bold">{here}</li>
      </ol>
    </nav>
  );
}

/** The clinic at night, behind the top of a page. */
export function NightRoom() {
  return <div aria-hidden className="night-room"><Image src="/images/clinic-night.webp" alt="" fill priority sizes="100vw" className="object-cover object-[50%_30%]" /></div>;
}

/** Top of every inner page: where you are, what the page is for. */
export function PageIntro({ lang, title, lead }: { lang: Lang; title: string; lead: string }) {
  return (
    <section className="night">
      <NightRoom />
      <div className={cn(WRAP, "grid items-end gap-6 pb-10 pt-40 md:pb-14 md:pt-56 lg:grid-cols-12 lg:gap-5")}>
        <RiseText as="h1" className="site-heading max-w-[24ch] lg:col-span-6" text={title} />
        <p className="site-body max-w-[52ch] text-cream/85 lg:col-span-5 lg:col-start-8">{lead}</p>
      </div>
      <div className={WRAP}><HairRule seed={title.length} density={0.35} className="text-glow/80" /></div>
      <span className="sr-only">{landing[lang].brand}</span>
    </section>
  );
}

/** The way through the site, in the order of the menu. */
export function PageNext({ lang, current }: { lang: Lang; current: string }) {
  const t = landing[lang];
  const at = t.nav.findIndex((item) => item.href === current);
  const next = t.nav[(at + 1) % t.nav.length];
  return (
    <section className="bg-sand">
      <Link href={next.href} className="group block">
        <div className={cn(WRAP, "grid items-baseline gap-x-5 gap-y-2 py-14 md:py-20 lg:grid-cols-12")}>
          <p className="site-label text-muted lg:col-span-3">{t.nextPage}</p>
          <p className="site-heading lg:col-span-4">{next.label} <Go /></p>
          <p className="site-body text-muted lg:col-span-5">{next.note}</p>
        </div>
      </Link>
    </section>
  );
}

/** Home page index: one row for each page. The hairlines between them get fuller on the way down. */
export function PagesSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="pages" className="bg-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <RiseText className="site-heading" text={t.pagesTitle} />
        <ul className="mt-6 md:mt-8">
          {t.nav.map((item, index) => (
            <li key={item.href} className="hair-row">
              <Link href={item.href} className="group block pt-5 md:pt-6">
                <span className="grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-1 md:grid-cols-12 md:gap-5">
                  <span className="index-name transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-4 md:col-span-7 rtl:group-hover:-translate-x-4">{item.label}</span>
                  <span className="site-title pb-1 md:order-last md:text-end"><Go /></span>
                  <span className="site-body col-span-2 pb-1 text-muted md:col-span-4">{item.note}</span>
                </span>
                <HairRule seed={index + 3} density={0.08 + (index / (t.nav.length - 1)) * 0.92} className="-mt-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
