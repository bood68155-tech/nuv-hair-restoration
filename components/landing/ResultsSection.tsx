"use client";

import { useState } from "react";
import BeforeAfterBox from "@/components/landing/BeforeAfterBox";
import { Reveal, RevealLines } from "@/components/landing/Motion";
import { toLines } from "@/components/landing/shared";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { defaultZonesForStage, estimateGrafts } from "@/lib/estimate";
import { formatNumber } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { NorwoodStage, Technique } from "@/types/clinic";

const CASES: { id: string; stage: NorwoodStage; technique: Technique }[] = [
  { id: "a", stage: "NW3", technique: "DHI Sapphire" },
  { id: "b", stage: "NW4", technique: "DHI Sapphire" },
  { id: "c", stage: "NW5", technique: "FUE Micro" },
  { id: "d", stage: "NW6", technique: "FUE Micro" },
];

/** Before/after illustrations: the same 3D face with the loss pattern of each stage and a full plan. */
export function ResultsSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const [active, setActive] = useState(0);
  const item = CASES[active];
  const copy = t.cases[active];
  const grafts = estimateGrafts(defaultZonesForStage(item.stage), item.stage, item.technique);

  return (
    <section id="results" className="scroll-mt-20 bg-ivory">
      <div className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-36 lg:px-[3.75rem]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <RevealLines className="display-section lg:col-span-8" lines={toLines(t.resultsLines)} />
          <Reveal delay={150} className="lg:col-span-3 lg:col-start-10">
            <p className="text-[0.95rem] leading-[1.65] text-ink/75">{t.resultsIntro}</p>
          </Reveal>
        </div>

        <div className="mt-16 grid gap-4 md:mt-20 lg:grid-cols-12 lg:gap-6">
          <div className="min-w-0 lg:col-span-4 xl:col-span-3">
            <div role="tablist" aria-label={t.casesAria} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible lg:pb-0">
              {CASES.map((entry, index) => {
                const on = index === active;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    id={`case-tab-${entry.id}`}
                    aria-selected={on}
                    aria-controls="case-panel"
                    onClick={() => setActive(index)}
                    className={cn(
                      "min-w-[230px] shrink-0 rounded-[4px] p-5 text-start transition-colors duration-500 lg:min-w-0",
                      on ? "bg-ink text-cream" : "bg-sand/70 hover:bg-sand",
                    )}
                  >
                    <span className={cn("eyebrow", on ? "text-cream/60" : "text-muted")}>
                      {t.caseLabel} 0{index + 1}
                    </span>
                    <span className="mt-3 block text-[1.3rem] leading-[1.12] tracking-[-0.035em]">{t.cases[index].title}</span>
                    <span className={cn("mt-1.5 block text-xs", on ? "text-cream/70" : "text-muted")}>
                      {entry.stage} · {entry.technique}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-5 text-xs leading-[1.7] text-muted">{t.imagesNote}</p>
          </div>

          <div id="case-panel" role="tabpanel" aria-labelledby={`case-tab-${item.id}`} className="min-w-0 lg:col-span-8 xl:col-span-9">
            <BeforeAfterBox
              key={item.id}
              beforeSrc={`/images/results/${item.id}-before.webp`}
              afterSrc={`/images/results/${item.id}-after.webp`}
              beforeAlt={`${t.compare.before}: ${copy.title}`}
              afterAlt={`${t.compare.after}: ${copy.title}`}
              ariaLabel={`${t.compare.aria} ${copy.title}`}
              beforeLabel={t.compare.before}
              afterLabel={t.compare.after}
              dragLabel={t.compare.drag}
            />
            <div className="mt-4 grid gap-8 rounded-[4px] bg-sand/60 p-6 sm:p-8 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <h3 className="display-title">{copy.title}</h3>
                <p className="mt-4 max-w-xl text-sm leading-[1.75] text-ink/75">{copy.body}</p>
              </div>
              <dl className="grid grid-cols-2 content-start gap-x-8 gap-y-4 border-t border-ink/20 pt-5 text-sm lg:col-span-6 lg:border-s lg:border-t-0 lg:ps-8 lg:pt-0">
                {[item.stage, item.technique, `${formatNumber(grafts.min_grafts)} – ${formatNumber(grafts.max_grafts)}`, t.caseTime].map((value, index) => (
                  <div key={t.caseFields[index]} className="border-b border-ink/15 pb-4">
                    <dt className="eyebrow text-muted">{t.caseFields[index]}</dt>
                    <dd className="mt-1.5">{index < 3 ? <Ltr>{value}</Ltr> : value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
