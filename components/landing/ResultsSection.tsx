"use client";

import Link from "next/link";
import { useBooking } from "@/components/BookingProvider";
import { NorwoodGlyph } from "@/components/landing/GraftMap";
import { Reveal } from "@/components/landing/Motion";
import { Go, RiseText } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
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
    <section id="results" className="scroll-mt-10 bg-cream">
      <div className={`${WRAP} pb-24 md:pb-32`}>
        <div className="grid gap-4 border-t border-ink/15 pt-10 lg:grid-cols-12 lg:gap-5">
          <RiseText className="site-heading lg:col-span-5" text={t.resultsTitle} />
          <p className="site-body max-w-[46ch] text-muted lg:col-span-4 lg:col-start-9">{t.resultsIntro}</p>
        </div>

        <figure className="mt-14 grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-5">
          <Reveal className="lg:col-span-8">
            {/* The file holds "before" on the left and "after" on the right, in both languages. */}
            <div dir="ltr" className="relative overflow-hidden bg-sand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={RESULT_PHOTO.src} width={RESULT_PHOTO.width} height={RESULT_PHOTO.height} alt={t.resultAlt} loading="lazy" className="block h-auto w-full" />
              <span className="absolute start-3 top-3 site-label bg-ink px-2.5 py-1 text-cream sm:start-5 sm:top-5">{t.compare.before}</span>
              <span className="absolute end-3 top-3 site-label bg-cream px-2.5 py-1 text-ink sm:end-5 sm:top-5">{t.compare.after}</span>
            </div>
          </Reveal>
          <figcaption className="lg:col-span-4">
            <h3 className="site-title">{t.resultTitle}</h3>
            <p className="site-body mt-3 max-w-md text-muted">{t.resultBody}</p>
            <p className="mt-6 max-w-md border-t border-ink/20 pt-4 site-body text-muted">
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

        <ul className="mt-20 grid gap-x-5 gap-y-14 sm:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((item, index) => {
            const zones = defaultZonesForStage(item.stage);
            const grafts = estimateGrafts(zones, item.stage, item.technique);
            return (
              <Reveal key={item.stage} as="li" delay={index * 90}>
                <div className="flex h-full flex-col border-t border-ink pt-6">
                  <NorwoodGlyph stage={item.stage} className="mb-7 h-36 w-auto self-start" />
                  <p className="site-label text-muted"><Ltr>{item.stage} · {item.technique}</Ltr></p>
                  <h3 className="site-title mt-2">{t.cases[index].title}</h3>
                  <p className="site-body mt-2 text-muted">{t.cases[index].body}</p>
                  <div className="mt-auto pt-7">
                    <p className="site-label border-t border-ink/15 pt-3 text-muted">{t.caseGrafts}</p>
                    <p className="site-title mt-1 tabular-nums">
                      <Ltr>{formatNumber(grafts.min_grafts)} – {formatNumber(grafts.max_grafts)}</Ltr>
                    </p>
                    <Link
                      href="/calculator"
                      onClick={() => {
                        setNorwoodStage(item.stage);
                        setZones(zones);
                        setTechnique(item.technique);
                      }}
                      className="site-link mt-6"
                    >
                      {t.caseCta} <Go />
                    </Link>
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
