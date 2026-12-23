"use client";

import type { CSSProperties } from "react";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import { SectionLabel } from "@/components/SectionLabel";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import type { HairPackage } from "@/types/clinic";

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
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;

  function choose(pkg: HairPackage) {
    selectPackage(pkg.slug, pkg.technique);
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section id="techniques" className="border-b border-line py-20 lg:py-28">
      <div className="shell">
        <SectionLabel index={p.index} label={p.eyebrow} accent={p.eyebrowAccent} />

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end" data-reveal>
          <h2 className="display-lg lg:col-span-7">{p.title}</h2>
          <p className="text-base leading-8 text-muted lg:col-span-5">{p.lead}</p>
        </div>

        <div className="mt-12 grid gap-px border border-line bg-line md:grid-cols-3">
          {packages.map((pkg, index) => {
            const selected = packageSlug === pkg.slug;
            const isPrp = pkg.technique === "PRP Boost";
            const description =
              lang === "ar" ? pkg.description : (p.copy[pkg.slug]?.description ?? pkg.description);
            const kind = p.kinds[pkg.technique] ?? pkg.technique;

            return (
              <article
                key={pkg.id}
                data-reveal
                style={{ "--reveal-delay": `${index * 90}ms` } as CSSProperties}
                className={`flex flex-col p-7 transition-colors duration-500 lg:p-9 ${
                  selected ? "bg-band" : "bg-surface hover:bg-band/70"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="label-en text-muted">N° 0{index + 1}</span>
                  {selected ? (
                    <span className="chip chip-dot border-ink">
                      <Check size={11} strokeWidth={2} />
                      {p.selectedCta}
                    </span>
                  ) : (
                    <span className="label-en text-muted">{pkg.technique.split(" ")[0]}</span>
                  )}
                </div>

                <h3 className="font-en mt-8 text-3xl font-medium tracking-[-0.03em] lg:text-4xl">{pkg.name}</h3>
                <p className="label-en mt-2 text-muted">{kind}</p>

                <p className="mt-6 min-h-24 text-sm leading-[1.95] text-muted">{description}</p>

                <dl className="mt-6 border-t border-line text-sm">
                  <div className="flex items-baseline justify-between gap-4 border-b border-line py-3.5">
                    <dt className="shrink-0 text-muted">{p.graftLabel}</dt>
                    <dd className="text-end font-medium">
                      {isPrp ? (
                        p.nonSurgical
                      ) : (
                        <>
                          <Ltr className="font-en">
                            {formatNumber(pkg.min_grafts)} – {formatNumber(pkg.max_grafts)}
                          </Ltr>{" "}
                          {p.graftUnit}
                        </>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-line py-3.5">
                    <dt className="shrink-0 text-muted">{p.durationLabel}</dt>
                    <dd className="text-end">{pkg.duration_label}</dd>
                  </div>
                </dl>

                <div className="mt-7 flex items-end justify-between gap-4">
                  <div>
                    <span className="label-en block text-muted">{p.fromLabel}</span>
                    <span className="font-en mt-1.5 block text-3xl font-medium tracking-[-0.03em] lg:text-4xl">
                      <Ltr>{formatUsd(pkg.price_usd)}</Ltr>
                    </span>
                  </div>
                  <span className="pb-1 text-xs text-muted">{p.perSession}</span>
                </div>

                <button
                  type="button"
                  onClick={() => choose(pkg)}
                  aria-pressed={selected}
                  className={`btn mt-8 w-full ${selected ? "btn-primary" : "btn-outline"}`}
                >
                  {selected ? p.selectedCta : p.selectCta}
                  {selected ? <Check size={15} strokeWidth={1.6} /> : <Forward size={15} strokeWidth={1.6} />}
                </button>
              </article>
            );
          })}
        </div>

        <p className="mt-5 text-xs leading-6 text-muted">
          {p.priceNote}
          {fallback ? ` ${p.fallbackNote}` : ""}
        </p>
      </div>
    </section>
  );
}
