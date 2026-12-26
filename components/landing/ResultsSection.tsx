"use client";

import { ArrowRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { NorwoodGlyph } from "@/components/landing/GraftMap";
import { Reveal, RevealLines } from "@/components/landing/Motion";
import { toLines } from "@/components/landing/shared";
import { Ltr } from "@/components/Ltr";
import { defaultZonesForStage, estimateGrafts } from "@/lib/estimate";
import { formatNumber } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { RESULT_PHOTO } from "@/lib/photos";
import type { NorwoodStage, Technique } from "@/types/clinic";

const STAGES: { stage: NorwoodStage; technique: Technique }[] = [
  { stage: "NW3", technique: "DHI Sapphire" },
  { stage: "NW4", technique: "DHI Sapphire" },
  { stage: "NW5", technique: "FUE Micro" },
  { stage: "NW6", technique: "FUE Micro" },
];

/** A published before/after photo with its source, then what the plan looks like at each stage. */
export function ResultsSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const { setNorwoodStage, setZones, setTechnique } = useBooking();

  return (
    <section id="results" className="scroll-mt-20 bg-ivory">
      <div className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-36 lg:px-[3.75rem]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <RevealLines className="display-section lg:col-span-8" lines={toLines(t.resultsLines)} />
          <Reveal delay={150} className="lg:col-span-3 lg:col-start-10">
            <p className="text-[0.95rem] leading-[1.65] text-ink/75">{t.resultsIntro}</p>
          </Reveal>
        </div>

        <figure className="mt-16 grid gap-6 md:mt-20 lg:grid-cols-12 lg:items-end lg:gap-10">
          <Reveal className="lg:col-span-8">
            {/* The file holds "before" on the left and "after" on the right, in both languages. */}
            <div dir="ltr" className="relative overflow-hidden rounded-[4px] bg-sand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={RESULT_PHOTO.src} width={RESULT_PHOTO.width} height={RESULT_PHOTO.height} alt={t.resultAlt} loading="lazy" className="block h-auto w-full" />
              <span className="absolute start-3 top-3 rounded-full bg-ink/70 px-3 py-1 text-[0.7rem] text-cream sm:start-5 sm:top-5">{t.compare.before}</span>
              <span className="absolute end-3 top-3 rounded-full bg-cream/90 px-3 py-1 text-[0.7rem] text-ink sm:end-5 sm:top-5">{t.compare.after}</span>
            </div>
          </Reveal>
          <figcaption className="lg:col-span-4">
            <h3 className="display-title">{t.resultTitle}</h3>
            <p className="mt-4 max-w-md text-sm leading-[1.75] text-ink/75">{t.resultBody}</p>
            <p className="mt-6 max-w-md border-t border-ink/20 pt-4 text-xs leading-[1.7] text-muted">
              {t.resultNote}{" "}
              <a href={RESULT_PHOTO.page} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                <bdi>{RESULT_PHOTO.author}</bdi>
              </a>
              {lang === "ar" ? "، " : ", "}
              <a href={RESULT_PHOTO.licenseUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                <Ltr>{RESULT_PHOTO.license}</Ltr>
              </a>
            </p>
          </figcaption>
        </figure>

        <ul className="mt-16 grid gap-3 sm:grid-cols-2 md:mt-20 md:gap-4 xl:grid-cols-4">
          {STAGES.map((item, index) => {
            const zones = defaultZonesForStage(item.stage);
            const grafts = estimateGrafts(zones, item.stage, item.technique);
            return (
              <Reveal key={item.stage} as="li" delay={index * 90}>
                <div className="flex h-full flex-col rounded-[4px] bg-sand/70 p-6 md:p-7">
                  <NorwoodGlyph stage={item.stage} className="mb-7 h-36 w-auto self-start" />
                  <p className="text-xs text-muted"><Ltr>{item.stage} · {item.technique}</Ltr></p>
                  <h3 className="mt-3 text-[1.45rem] leading-[1.15] tracking-[-0.035em]">{t.cases[index].title}</h3>
                  <p className="mt-3 text-sm leading-[1.7] text-ink/75">{t.cases[index].body}</p>
                  <div className="mt-auto pt-7">
                    <p className="border-t border-ink/20 pt-4 text-xs text-muted">{t.caseGrafts}</p>
                    <p className="mt-1 text-[1.2rem] tabular-nums tracking-[-0.02em]">
                      <Ltr>{formatNumber(grafts.min_grafts)} – {formatNumber(grafts.max_grafts)}</Ltr>
                    </p>
                    <a
                      href="#calculator"
                      onClick={() => {
                        setNorwoodStage(item.stage);
                        setZones(zones);
                        setTechnique(item.technique);
                      }}
                      className="circle-link mt-5"
                    >
                      <span className="circle"><ArrowRight size={14} strokeWidth={1.5} className="rtl:rotate-180" /></span>
                      {t.caseCta}
                    </a>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
