"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useBooking } from "@/components/BookingProvider";
import { Facts, Go, RiseText, StepPhoto } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { formatDuration, formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { PhotoName } from "@/lib/photos";
import type { HairPackage, Technique } from "@/types/clinic";

const TECHNIQUE_PHOTOS: Record<Technique, { name: PhotoName; at: string }> = {
  "DHI Sapphire": { name: "dhi", at: "50% 38%" },
  "FUE Micro": { name: "fue", at: "62% 50%" },
  "PRP Boost": { name: "prp", at: "50% 58%" },
};

/** Packages from the database, one after another, with a counter that keeps the place. */
export function TechniquesSection({ d, lang, packages, fallback }: { d: Dictionary; lang: Lang; packages: HairPackage[]; fallback: boolean }) {
  const t = landing[lang];
  const p = d.packages;
  const { selectPackage, openBooking } = useBooking();
  const [current, setCurrent] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const describe = (pkg: HairPackage) => (lang === "ar" ? pkg.description : (p.copy[pkg.slug]?.description ?? pkg.description));

  // The item crossing the middle of the screen is the one in view.
  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => { if (entry.isIntersecting) setCurrent(items.indexOf(entry.target)); }),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [packages]);

  const two = (value: number) => String(value).padStart(2, "0");

  return (
    <section id="techniques" className="scroll-mt-4 bg-cream">
      <div className={cn(WRAP, "grid gap-12 pb-24 pt-10 md:pb-32 md:pt-12 lg:grid-cols-12 lg:gap-5")}>
        <div className="lg:sticky lg:top-28 lg:col-span-4 lg:flex lg:h-[calc(100svh-14rem)] lg:flex-col lg:self-start">
          <RiseText className="site-heading" text={t.techniquesTitle} />
          <p className="site-body mt-3 max-w-[38ch] text-muted">{p.priceNote}{fallback ? ` ${p.fallbackNote}` : ""}</p>
          <Link href="/calculator" className="site-link mt-7 self-start">{t.caseCta} <Go /></Link>
          <div aria-hidden className="mt-auto hidden lg:block">
            <p className="site-label text-muted">{t.inView}</p>
            <p dir="ltr" className="site-heading mt-1 tabular-nums rtl:text-right">{two(current + 1)}/{two(packages.length)}</p>
          </div>
        </div>
        <ol ref={list} className="space-y-24 md:space-y-32 lg:col-span-7 lg:col-start-6">
          {packages.map((pkg) => (
            <li key={pkg.id}>
              <StepPhoto name={TECHNIQUE_PHOTOS[pkg.technique].name} at={TECHNIQUE_PHOTOS[pkg.technique].at} alt="" sizes="(min-width: 1024px) 58vw, 100vw" className="aspect-[4/3] w-full lg:aspect-[16/10]" />
              <h3 className="site-heading mt-7"><Ltr>{pkg.name}</Ltr></h3>
              <p className="site-body mt-2 max-w-[62ch] text-muted">{describe(pkg)}</p>
              <Facts
                className="mt-7"
                rows={[
                  [t.ideal, t.details[pkg.technique].ideal],
                  [p.graftLabel, pkg.technique === "PRP Boost" ? p.nonSurgical : <Ltr key="grafts">{formatNumber(pkg.min_grafts)} – {formatNumber(pkg.max_grafts)}</Ltr>],
                  [p.durationLabel, formatDuration(pkg.duration_label, lang)],
                  [p.fromLabel, <Ltr key="price">{formatUsd(pkg.price_usd)}</Ltr>],
                ]}
              />
              <details className="tech-more border-b border-ink/15">
                <summary className="site-label flex cursor-pointer items-center justify-between py-3.5">{t.included}<span aria-hidden className="plus-mark !h-3.5 !w-3.5" /></summary>
                <div className="grid gap-8 pb-7 pt-2 sm:grid-cols-2">
                  <ul className="site-body space-y-2">{t.details[pkg.technique].includes.map((item) => <li key={item}>{item}</li>)}</ul>
                  <div>
                    <p className="site-label">{t.beforeVisit}</p>
                    <ul className="site-body mt-3 space-y-2 text-muted">{t.preCare.map((item) => <li key={item}>{item}</li>)}</ul>
                  </div>
                </div>
              </details>
              <button type="button" onClick={() => { selectPackage(pkg.slug, pkg.technique); openBooking(); }} className="site-link mt-7">{t.bookThis} <Go /></button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
