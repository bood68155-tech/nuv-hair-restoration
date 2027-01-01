import Link from "next/link";
import { Reveal } from "@/components/landing/Motion";
import { Go, RiseText } from "@/components/landing/Pieces";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { WRAP } from "@/lib/wrap";

export function Crumbs({ lang, trail = [], here }: { lang: Lang; trail?: { label: string; href: string }[]; here: string }) {
  const t = landing[lang];
  return (
    <nav aria-label={t.footerPages}>
      <ol className="site-label flex flex-wrap gap-x-2 text-muted">
        {[{ label: t.home, href: "/" }, ...trail].map((item) => (
          <li key={item.href} className="flex gap-2"><Link href={item.href} className="hover-line">{item.label}</Link><span aria-hidden>/</span></li>
        ))}
        <li aria-current="page" className="text-ink">{here}</li>
      </ol>
    </nav>
  );
}

/** Top of every inner page: where you are, what the page is for. */
export function PageIntro({ lang, title, lead }: { lang: Lang; title: string; lead: string }) {
  return (
    <section className="bg-cream">
      <div className={cn(WRAP, "grid items-end gap-6 pb-14 pt-32 md:pb-20 md:pt-40 lg:grid-cols-12 lg:gap-5")}>
        <RiseText as="h1" className="site-heading max-w-[24ch] lg:col-span-6" text={title} />
        <p className="site-body max-w-[52ch] text-muted lg:col-span-5 lg:col-start-8">{lead}</p>
      </div>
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

/** Home page index: one row for each page. */
export function PagesSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="pages" className="bg-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <RiseText className="site-heading" text={t.pagesTitle} />
        <ul className="mt-10 border-t border-ink/20 md:mt-14">
          {t.nav.map((item, index) => (
            <Reveal key={item.href} as="li" delay={index * 50} className="border-b border-ink/20">
              <Link href={item.href} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-6 transition-[padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:ps-4 md:grid-cols-12 md:gap-5 md:py-7">
                <span className="site-heading md:col-span-5">{item.label}</span>
                <span className="site-title md:order-last md:text-end"><Go /></span>
                <span className="site-body col-span-2 text-muted md:col-span-6">{item.note}</span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
