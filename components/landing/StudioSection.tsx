"use client";

import { useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Reveal, RevealLines } from "@/components/landing/Motion";
import { ScalpViewer } from "@/components/landing/ScalpViewer";
import { toLines } from "@/components/landing/shared";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { defaultZonesForStage } from "@/lib/estimate";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { ScalpView } from "@/lib/scalpScene";
import { NORWOOD_STAGES, SELECTABLE_ZONES, TECHNIQUES, type NorwoodStage } from "@/types/clinic";

const STAGES = NORWOOD_STAGES.filter((stage) => stage !== "NW1") as Exclude<NorwoodStage, "NW1">[];
const VIEWS: ScalpView[] = ["front", "side", "top", "back"];

function phaseOf(month: number): number {
  if (month === 0) return 0;
  if (month < 3) return 1;
  if (month < 6) return 2;
  return month < 11 ? 3 : 4;
}

/** The 3D bust and the graft calculator share one selection, which also feeds the booking form. */
export function StudioSection({ d, lang }: { d: Dictionary; lang: Lang }) {
  const { zones, norwoodStage, technique, estimate, toggleZone, setZones, setNorwoodStage, setTechnique, openBooking } =
    useBooking();
  const [month, setMonth] = useState(0);
  const [view, setView] = useState<ScalpView>("front");
  const t = landing[lang];
  const s = t.scalp;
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
            <div id="scene" className="grain bg-gold relative isolate flex h-[34rem] flex-col justify-between overflow-hidden rounded-[4px] sm:h-[42rem] lg:h-full lg:min-h-[46rem]">
              <ScalpViewer
                stage={norwoodStage ?? "NW4"}
                zones={zones}
                month={month}
                view={view}
                label={`${c.eyebrow}: ${norwoodStage ?? "NW4"}`}
                loadingText={s.loading}
                failedText={s.failed}
                onZone={toggleZone}
              />
              <div className="pointer-events-none relative z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                <span className="eyebrow rounded-full bg-cream/85 px-3 py-1.5">{s.hint}</span>
                <div role="group" aria-label={c.eyebrow} className="pointer-events-auto inline-flex rounded-full bg-cream/85 p-1">
                  {VIEWS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={view === item}
                      onClick={() => setView(item)}
                      className={cn("eyebrow rounded-full px-3 py-1.5 transition-colors duration-300", view === item ? "bg-ink text-cream" : "hover:bg-ink/10")}
                    >
                      {s.views[item]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative z-10 m-4 rounded-[4px] bg-cream/90 px-5 pb-4 pt-4 sm:m-5">
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <label htmlFor="scalp-month">
                    {s.month} <span className="tabular-nums">{month}</span>
                  </label>
                  <span className="text-muted">{s.phases[phaseOf(month)]}</span>
                </div>
                <input
                  id="scalp-month"
                  type="range"
                  min={0}
                  max={12}
                  value={month}
                  disabled={zones.length === 0}
                  aria-label={s.monthLabel}
                  aria-valuetext={`${s.month} ${month}: ${s.phases[phaseOf(month)]}`}
                  onChange={(event) => setMonth(Number(event.target.value))}
                  className="range mt-1.5"
                  style={{ "--fill": `${(month / 12) * 100}%` } as CSSProperties}
                />
                <p className="mt-2 text-xs leading-relaxed text-muted">{s.note}</p>
              </div>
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
