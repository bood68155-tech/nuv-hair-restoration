"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Reveal, RevealLines } from "@/components/landing/Motion";
import { Photo } from "@/components/landing/Photo";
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

/** Packages from the database, with prices the clinic edits in the admin workspace. */
export function TechniquesSection({ d, lang, packages, fallback }: { d: Dictionary; lang: Lang; packages: HairPackage[]; fallback: boolean }) {
  const t = landing[lang];
  const p = d.packages;
  const { selectPackage, openBooking } = useBooking();
  const [activeId, setActiveId] = useState<string | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const active = packages.find((item) => item.id === activeId);
  const describe = (pkg: HairPackage) =>
    lang === "ar" ? pkg.description : (p.copy[pkg.slug]?.description ?? pkg.description);

  function show(id: string) {
    const next = activeId === id ? null : id;
    setActiveId(next);
    if (next) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }

  function slide(direction: 1 | -1) {
    const node = rail.current;
    node?.scrollBy({ left: direction * (lang === "ar" ? -1 : 1) * node.clientWidth * 0.8, behavior: "smooth" });
  }

  return (
    <section id="techniques" className="scroll-mt-20 bg-cream">
      <div className="mx-auto w-full max-w-[1600px] px-5 pb-24 sm:px-8 md:pb-36 lg:px-[3.75rem]">
        <div className="flex items-end justify-between gap-6">
          <RevealLines className="display-title" lines={[t.techniquesTitle]} />
          <div className="flex items-center gap-2 md:hidden">
            <button type="button" aria-label={t.prev} onClick={() => slide(-1)} className="circle-link">
              <span className="circle"><ArrowLeft size={14} strokeWidth={1.5} className="rtl:rotate-180" /></span>
            </button>
            <button type="button" aria-label={t.next} onClick={() => slide(1)} className="circle-link">
              <span className="circle"><ArrowRight size={14} strokeWidth={1.5} className="rtl:rotate-180" /></span>
            </button>
          </div>
        </div>

        <div ref={rail} className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0">
          {packages.map((pkg, index) => {
            const on = activeId === pkg.id;
            return (
              <Reveal key={pkg.id} as="article" delay={index * 100} className="w-[78vw] shrink-0 snap-start sm:w-[46vw] md:w-auto">
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls="technique-detail"
                  onClick={() => show(pkg.id)}
                  className={cn(
                    "group flex h-full w-full flex-col overflow-hidden rounded-[4px] bg-sand/70 text-start transition-colors duration-500 hover:bg-sand",
                    on && "bg-sand ring-1 ring-ink/70",
                  )}
                >
                  <span className="relative block aspect-[4/3.6] overflow-hidden">
                    <Photo
                      name={TECHNIQUE_PHOTOS[pkg.technique].name}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 33vw, 78vw"
                      className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                      style={{ objectPosition: TECHNIQUE_PHOTOS[pkg.technique].at }}
                    />
                  </span>
                  <span className="flex flex-1 flex-col justify-between gap-8 p-6 md:p-7">
                    <span>
                      <span className="eyebrow text-muted">
                        {t.from} <Ltr>{formatUsd(pkg.price_usd)}</Ltr>
                      </span>
                      <span className="display-title mt-3 block !text-[1.85rem] md:!text-[2.1rem]"><Ltr>{pkg.name}</Ltr></span>
                    </span>
                    <span className="circle-link">
                      <span className="circle">
                        <ArrowRight size={14} strokeWidth={1.5} className={cn("transition-transform duration-500 rtl:rotate-180", on && "rotate-90 rtl:rotate-90")} />
                      </span>
                      {on ? t.hide : t.learn}
                    </span>
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>

        <div
          id="technique-detail"
          ref={panel}
          className={cn(
            "grid scroll-mt-24 transition-[grid-template-rows,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
            active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden" inert={!active}>
            {active ? (
              <div className="mt-4 grid gap-10 rounded-[4px] bg-ivory p-6 sm:p-8 lg:grid-cols-12 lg:gap-12 lg:p-12">
                <div className="lg:col-span-7">
                  <p className="eyebrow text-muted">{p.kinds[active.technique] ?? active.technique}</p>
                  <h3 className="display-card mt-4"><Ltr>{active.name}</Ltr></h3>
                  <p className="mt-6 max-w-2xl leading-[1.7] text-ink/80">{describe(active)}</p>
                  <div className="mt-10 grid gap-10 sm:grid-cols-2">
                    <div>
                      <p className="eyebrow text-muted">{t.included}</p>
                      <ul className="mt-4 space-y-3 border-t border-ink/20 pt-4">
                        {t.details[active.technique].includes.map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-sm leading-[1.6]">
                            <Check size={14} strokeWidth={1.6} className="mt-1 shrink-0 text-bronze" aria-hidden />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="eyebrow text-muted">{t.beforeVisit}</p>
                      <ol className="mt-4 space-y-3 border-t border-ink/20 pt-4">
                        {t.preCare.map((item, index) => (
                          <li key={item} className="flex gap-3 text-sm leading-[1.6] text-ink/80">
                            <span className="tabular-nums text-muted">0{index + 1}</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 lg:col-start-9">
                  <div className="flex h-full flex-col rounded-[4px] border border-ink/15 bg-cream p-6 md:p-7">
                    <p className="eyebrow text-muted">{t.atGlance}</p>
                    <p className="mt-3 text-[1.35rem] leading-[1.25] tracking-[-0.03em]">{t.details[active.technique].ideal}</p>
                    <dl className="mt-6 space-y-3 border-t border-ink/20 pt-4 text-sm">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-muted">{p.durationLabel}</dt>
                        <dd className="text-end">{formatDuration(active.duration_label, lang)}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-muted">{p.graftLabel}</dt>
                        <dd>
                          {active.technique === "PRP Boost" ? p.nonSurgical : <Ltr>{formatNumber(active.min_grafts)} – {formatNumber(active.max_grafts)}</Ltr>}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-muted">{p.fromLabel}</dt>
                        <dd><Ltr>{formatUsd(active.price_usd)}</Ltr></dd>
                      </div>
                    </dl>
                    <button
                      type="button"
                      onClick={() => {
                        selectPackage(active.slug, active.technique);
                        openBooking();
                      }}
                      className="btn btn-dark mt-10 w-full lg:mt-auto"
                    >
                      {t.bookThis}
                      <ArrowUpRight size={15} strokeWidth={1.6} className="rtl:-scale-x-100" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-6 max-w-2xl text-xs leading-relaxed text-muted">
          {p.priceNote}
          {fallback ? ` ${p.fallbackNote}` : ""}
        </p>
      </div>
    </section>
  );
}
