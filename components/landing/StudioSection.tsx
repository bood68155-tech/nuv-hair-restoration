"use client";

import { ArrowRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Reveal, RevealLines } from "@/components/landing/Motion";
import { GraftMap } from "@/components/landing/GraftMap";
import { toLines } from "@/components/landing/shared";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { defaultZonesForStage } from "@/lib/estimate";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { GRAFTS_PER_STRAND } from "@/lib/strands";
import { NORWOOD_STAGES, SELECTABLE_ZONES, TECHNIQUES, type NorwoodStage } from "@/types/clinic";

const STAGES = NORWOOD_STAGES.filter((stage) => stage !== "NW1") as Exclude<NorwoodStage, "NW1">[];

/** Graft calculator. Its selection also feeds the booking form. */
export function StudioSection({ d, lang }: { d: Dictionary; lang: Lang }) {
  const { zones, norwoodStage, technique, estimate, toggleZone, setZones, setNorwoodStage, setTechnique, openBooking } =
    useBooking();
  const t = landing[lang];
  const c = d.calculator;
  const isPrp = technique === "PRP Boost";

  function pickStage(stage: Exclude<NorwoodStage, "NW1">) {
    if (norwoodStage === stage) return setNorwoodStage(null);
    setNorwoodStage(stage);
    if (zones.length === 0) setZones(defaultZonesForStage(stage));
  }

  const cost = !estimate
    ? "—"
    : estimate.min_cost_usd === null || estimate.min_cost_usd === estimate.max_cost_usd
      ? formatUsd(estimate.min_cost_usd)
      : `${formatUsd(estimate.min_cost_usd)} – ${formatUsd(estimate.max_cost_usd)}`;

  // The map draws one strand per few grafts, from the middle of the estimated range.
  const planned = estimate ? Math.round((estimate.min_grafts + estimate.max_grafts) / 2) : 0;

  const pill = (active: boolean) =>
    cn(
      "rounded-full border px-4 py-2 text-[0.8125rem] transition-colors duration-300",
      active ? "border-ink bg-ink text-cream" : "border-ink/25 hover:border-ink",
    );

  return (
    <section id="calculator" className="scroll-mt-20 bg-cream">
      <div className="mx-auto w-full max-w-[1600px] px-5 py-24 sm:px-8 md:py-36 lg:px-[3.75rem]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <RevealLines className="display-section lg:col-span-8" lines={toLines(t.studioLines)} />
          <Reveal delay={150} className="lg:col-span-3 lg:col-start-10">
            <p className="text-[0.95rem] leading-[1.65] text-ink/75">{t.studioBody}</p>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-4 md:mt-20 lg:grid-cols-12 lg:gap-6">
          <Reveal className="lg:col-span-7">
            <div id="scene" className="flex h-full flex-col rounded-[4px] bg-ink p-5 text-cream sm:p-8">
              <p className="max-w-md text-sm leading-[1.6] text-cream/80">{t.map.hint}</p>
              <div className="my-4 h-[24rem] sm:h-[34rem] lg:h-auto lg:min-h-[36rem] lg:flex-1">
                <GraftMap
                  stage={norwoodStage ?? "NW4"}
                  zones={zones}
                  grafts={planned}
                  labels={c.zones}
                  onToggle={toggleZone}
                  front={t.map.front}
                />
              </div>
              <ul className="flex flex-wrap gap-x-7 gap-y-2 text-xs text-cream/80">
                <li className="flex items-center gap-2"><span aria-hidden className="h-0.5 w-5 rounded-full bg-gold-light" />{t.map.kept}</li>
                <li className="flex items-center gap-2"><span aria-hidden className="h-0.5 w-5 rounded-full bg-[#e2a878]" />{t.map.planted(GRAFTS_PER_STRAND)}</li>
              </ul>
              <p className="mt-4 border-t border-cream/20 pt-4 text-xs leading-[1.7] text-cream/70">{t.studioNote}</p>
            </div>
          </Reveal>

          <Reveal delay={120} className="lg:col-span-5">
            <div className="flex h-full flex-col rounded-[4px] bg-sand/70 p-6 sm:p-8">
              <fieldset>
                <legend className="eyebrow text-muted">{c.stepStage}</legend>
                <div className="mt-4 flex flex-wrap gap-2">
                  {STAGES.map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      aria-pressed={norwoodStage === stage}
                      aria-label={`${stage}: ${c.stages[stage]}`}
                      onClick={() => pickStage(stage)}
                      className={cn("grid h-11 w-11 place-items-center rounded-full border text-sm transition-colors duration-300", norwoodStage === stage ? "border-ink bg-ink text-cream" : "border-ink/25 hover:border-ink")}
                    >
                      {stage.slice(2)}
                    </button>
                  ))}
                </div>
                <p className="mt-3 min-h-6 text-sm text-ink/75">
                  {norwoodStage && norwoodStage !== "NW1" ? c.stages[norwoodStage] : ""}
                </p>
              </fieldset>

              <fieldset className="mt-6 border-t border-ink/20 pt-6">
                <legend className="sr-only">{c.stepZone}</legend>
                <p className="eyebrow text-muted">{c.stepZone}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {SELECTABLE_ZONES.map((zone) => (
                    <button key={zone} type="button" aria-pressed={zones.includes(zone)} onClick={() => toggleZone(zone)} className={pill(zones.includes(zone))}>
                      {c.zones[zone]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-8 border-t border-ink/20 pt-6">
                <legend className="sr-only">{c.stepTechnique}</legend>
                <p className="eyebrow text-muted">{c.stepTechnique}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {TECHNIQUES.map((item) => (
                    <button key={item} type="button" aria-pressed={technique === item} onClick={() => setTechnique(item)} className={pill(technique === item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-auto pt-10" aria-live="polite">
                <div className="border-t border-ink/50 pt-6">
                  {estimate ? (
                    <>
                      <p className="eyebrow text-muted">{isPrp ? c.costLabel : `${c.resultLabel} · ${c.graftsUnit}`}</p>
                      <p className="display-card mt-3 tabular-nums">
                        <Ltr>{isPrp ? cost : `${formatNumber(estimate.min_grafts)} – ${formatNumber(estimate.max_grafts)}`}</Ltr>
                      </p>
                      {isPrp ? null : (
                        <p className="mt-3 text-sm text-ink/75">
                          {c.costLabel}: <Ltr className="tabular-nums">{cost}</Ltr>
                        </p>
                      )}
                      <p className="mt-3 text-xs leading-relaxed text-muted">{isPrp ? c.prpNote : c.costNote}</p>
                    </>
                  ) : (
                    <p className="text-[1.1rem] leading-[1.5]">{c.empty}</p>
                  )}
                </div>
                <button type="button" onClick={openBooking} className="circle-link mt-7">
                  <span className="circle">
                    <ArrowRight size={14} strokeWidth={1.5} className="rtl:rotate-180" />
                  </span>
                  {t.studioCta}
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
