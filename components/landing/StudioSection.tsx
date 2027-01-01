"use client";

import { useBooking } from "@/components/BookingProvider";
import { Reveal } from "@/components/landing/Motion";
import { Go, RiseText } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { GraftMap } from "@/components/landing/GraftMap";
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
      "site-label border px-4 py-2.5 transition-colors duration-300",
      active ? "border-cream bg-cream text-ink" : "border-cream/30 hover:border-cream",
    );

  return (
    <section id="calculator" className="bg-ink text-cream">
      <div className={`${WRAP} pb-20 pt-32 md:pb-28 md:pt-40`}>
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <RiseText as="h1" className="site-heading lg:col-span-5" text={t.studioTitle} />
          <p className="site-body max-w-[46ch] text-cream/80 lg:col-span-4 lg:col-start-8">{t.studioBody}</p>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-5">
          <Reveal className="lg:col-span-6">
            <div id="scene" className="flex h-full flex-col ">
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

          <Reveal delay={120} className="lg:col-span-5 lg:col-start-8">
            <div className="flex h-full flex-col border-t border-cream/15 pt-6">
              <fieldset>
                <legend className="site-label text-cream/65">{c.stepStage}</legend>
                <div className="mt-4 flex flex-wrap gap-2">
                  {STAGES.map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      aria-pressed={norwoodStage === stage}
                      aria-label={`${stage}: ${c.stages[stage]}`}
                      onClick={() => pickStage(stage)}
                      className={cn("grid h-11 w-11 site-label place-items-center border transition-colors duration-300", norwoodStage === stage ? "border-cream bg-cream text-ink" : "border-cream/30 hover:border-cream")}
                    >
                      {stage.slice(2)}
                    </button>
                  ))}
                </div>
                <p className="mt-3 min-h-6 text-sm text-cream/80">
                  {norwoodStage && norwoodStage !== "NW1" ? c.stages[norwoodStage] : ""}
                </p>
              </fieldset>

              <fieldset className="mt-6 border-t border-cream/15 pt-6">
                <legend className="sr-only">{c.stepZone}</legend>
                <p className="site-label text-cream/65">{c.stepZone}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {SELECTABLE_ZONES.map((zone) => (
                    <button key={zone} type="button" aria-pressed={zones.includes(zone)} onClick={() => toggleZone(zone)} className={pill(zones.includes(zone))}>
                      {c.zones[zone]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-8 border-t border-cream/15 pt-6">
                <legend className="sr-only">{c.stepTechnique}</legend>
                <p className="site-label text-cream/65">{c.stepTechnique}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {TECHNIQUES.map((item) => (
                    <button key={item} type="button" aria-pressed={technique === item} onClick={() => setTechnique(item)} className={pill(technique === item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-auto pt-10" aria-live="polite">
                <div className="border-t border-cream/40 pt-6">
                  {estimate ? (
                    <>
                      <p className="site-label text-cream/65">{isPrp ? c.costLabel : `${c.resultLabel} · ${c.graftsUnit}`}</p>
                      <p className="site-heading mt-2 tabular-nums">
                        <Ltr>{isPrp ? cost : `${formatNumber(estimate.min_grafts)} – ${formatNumber(estimate.max_grafts)}`}</Ltr>
                      </p>
                      {isPrp ? null : (
                        <p className="mt-3 text-sm text-cream/80">
                          {c.costLabel}: <Ltr className="tabular-nums">{cost}</Ltr>
                        </p>
                      )}
                      <p className="mt-3 text-xs leading-relaxed text-cream/65">{isPrp ? c.prpNote : c.costNote}</p>
                    </>
                  ) : (
                    <p className="site-title">{c.empty}</p>
                  )}
                </div>
                <button type="button" onClick={openBooking} className="site-link mt-8">
                  {t.studioCta} <Go />
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
