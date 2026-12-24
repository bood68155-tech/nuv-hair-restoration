"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import { SectionIntro } from "@/components/SectionIntro";
import { formatDuration, formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import type { HairPackage, Technique } from "@/types/clinic";

const IMAGES: Record<Technique, string> = {
  "DHI Sapphire": "/images/technique-dhi.jpg",
  "FUE Micro": "/images/technique-fue.jpg",
  "PRP Boost": "/images/technique-prp.jpg",
};

export function PackagesSection({
  d,
  lang,
  packages,
  fallback,
}: {
  d: Dictionary;
  lang: Lang;
  packages: HairPackage[];
  fallback: boolean;
}) {
  const { packageSlug, selectPackage } = useBooking();
  const p = d.packages;

  function choose(pkg: HairPackage) {
    selectPackage(pkg.slug, pkg.technique);
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section id="techniques" className="section">
      <div className="shell">
        <SectionIntro label={p.eyebrow} title={p.title} lead={p.lead} />

        <div className="stagger mt-16 grid gap-x-8 gap-y-16 md:grid-cols-3 lg:mt-24 lg:gap-x-11">
          {packages.map((pkg, index) => {
            const selected = packageSlug === pkg.slug;
            const isPrp = pkg.technique === "PRP Boost";
            const description = lang === "ar" ? pkg.description : (p.copy[pkg.slug]?.description ?? pkg.description);

            return (
              <article key={pkg.id} style={{ "--reveal-delay": `${(index % 3) * 110}ms` } as CSSProperties} data-reveal>
                <div className="relative aspect-[4/5] overflow-hidden bg-band">
                  <Image
                    src={IMAGES[pkg.technique]}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 32vw, 100vw"
                    className="object-cover"
                  />
                </div>

                <div className="mt-5 flex items-baseline justify-between gap-4">
                  <h3 className="font-en text-[22px] tracking-[-0.02em]">{pkg.name}</h3>
                  <span className="text-sm text-muted">
                    {p.fromLabel} <Ltr className="font-en text-ink">{formatUsd(pkg.price_usd)}</Ltr>
                  </span>
                </div>
                <p className="mt-3 text-[15px] leading-[1.75] text-muted">{description}</p>

                <dl className="mt-5 text-sm">
                  <div className="flex justify-between gap-4 border-t border-line py-3">
                    <dt className="text-muted">{p.graftLabel}</dt>
                    <dd>
                      {isPrp ? (
                        p.nonSurgical
                      ) : (
                        <Ltr className="font-en">
                          {formatNumber(pkg.min_grafts)} – {formatNumber(pkg.max_grafts)}
                        </Ltr>
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-y border-line py-3">
                    <dt className="text-muted">{p.durationLabel}</dt>
                    <dd className="text-end">{formatDuration(pkg.duration_label, lang)}</dd>
                  </div>
                </dl>

                <button type="button" onClick={() => choose(pkg)} aria-pressed={selected} className="link-line link-on mt-5 text-[15px]">
                  {selected ? p.selectedCta : p.selectCta}
                  {selected ? (
                    <Check size={15} strokeWidth={1.6} />
                  ) : (
                    <ArrowUpRight size={15} strokeWidth={1.5} className="icon-flip" />
                  )}
                </button>
              </article>
            );
          })}
        </div>

        <p className="mt-12 text-sm text-muted">
          {p.priceNote}
          {fallback ? ` ${p.fallbackNote}` : ""}
        </p>
      </div>
    </section>
  );
}
