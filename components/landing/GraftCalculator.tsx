"use client";

import { useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { ScalpViewer } from "@/components/landing/ScalpViewer";
import { Ltr } from "@/components/Ltr";
import { SectionIntro } from "@/components/SectionIntro";
import { defaultZonesForStage, PRP_SESSION_USD, TECHNIQUE_RATES, ZONE_RANGES } from "@/lib/estimate";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { ScalpView } from "@/lib/scalpScene";
import { NORWOOD_STAGES, SELECTABLE_ZONES, TECHNIQUES, type NorwoodStage } from "@/types/clinic";

const STAGES = NORWOOD_STAGES.filter((stage) => stage !== "NW1") as Exclude<NorwoodStage, "NW1">[];
const VIEWS: ScalpView[] = ["front", "side", "top", "back"];

/** Index into the phase labels for a month on the slider. */
function phaseOf(month: number): number {
  if (month === 0) return 0;
  if (month < 3) return 1;
  if (month < 6) return 2;
  return month < 11 ? 3 : 4;
}

export function GraftCalculator({ d, lang }: { d: Dictionary; lang: Lang }) {
  const { zones, norwoodStage, technique, estimate, toggleZone, setZones, setNorwoodStage, setTechnique } = useBooking();
  const [month, setMonth] = useState(0);
  const [view, setView] = useState<ScalpView>("front");
  const c = d.calculator;
  const s = landing[lang].scalp;
  const isPrp = technique === "PRP Boost";

  const cost = !estimate
    ? "—"
    : estimate.min_cost_usd === null || estimate.min_cost_usd === estimate.max_cost_usd
      ? formatUsd(estimate.min_cost_usd)
      : `${formatUsd(estimate.min_cost_usd)} – ${formatUsd(estimate.max_cost_usd)}`;

  function pickStage(stage: Exclude<NorwoodStage, "NW1">) {
    if (norwoodStage === stage) {
      setNorwoodStage(null);
      return;
    }
    setNorwoodStage(stage);
    if (zones.length === 0) setZones(defaultZonesForStage(stage));
  }

  return (
    <section id="calculator" className="section">
      <div className="shell">
        <SectionIntro label={c.eyebrow} title={c.title} lead={c.lead} />

        <div className="mt-14 grid gap-px bg-line lg:mt-20 lg:grid-cols-12">
          {/* 3D scalp */}
          <div id="scene" className="flex flex-col bg-band lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 text-sm sm:px-7 sm:pt-6">
              <p className="text-muted">{s.hint}</p>
              <div className="flex gap-4">
                {VIEWS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={view === item}
                    onClick={() => setView(item)}
                    className={`border-b pb-0.5 transition-colors ${view === item ? "border-ink" : "border-transparent text-muted hover:text-ink"}`}
                  >
                    {s.views[item]}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative min-h-[380px] flex-1 sm:min-h-[520px]">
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
            </div>

            <div className="px-5 pb-5 sm:px-7 sm:pb-7">
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <label htmlFor="scalp-month">
                  {s.month} <span className="font-en tabular-nums">{month}</span>
                </label>
                <span className="text-muted">{s.phases[phaseOf(month)]}</span>
              </div>
              <input
                id="scalp-month"
                type="range"
                min={0}
                max={12}
                step={1}
                value={month}
                disabled={zones.length === 0}
                aria-label={s.monthLabel}
                aria-valuetext={`${s.month} ${month}: ${s.phases[phaseOf(month)]}`}
                onChange={(event) => setMonth(Number(event.target.value))}
                className="range mt-3"
                style={{ "--fill": `${(month / 12) * 100}%` } as React.CSSProperties}
              />
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
                <span className="flex items-center gap-2"><i className="h-2 w-2 bg-graft" aria-hidden />{s.planned}</span>
                <span className="flex items-center gap-2"><i className="h-2 w-2 bg-line-strong" aria-hidden />{s.open}</span>
                <span>{s.note}</span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-9 bg-canvas py-8 lg:col-span-5 lg:py-1 lg:ps-10">
            <fieldset>
              <legend className="text-sm text-muted">{c.stepStage}</legend>
              <div className="mt-3 grid grid-cols-6 border border-line">
                {STAGES.map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    aria-pressed={norwoodStage === stage}
                    aria-label={`${stage}: ${c.stages[stage]}`}
                    onClick={() => pickStage(stage)}
                    className={`font-en border-s border-line py-3.5 text-[15px] transition-colors first:border-s-0 ${
                      norwoodStage === stage ? "bg-ink text-canvas" : "hover:bg-band"
                    }`}
                  >
                    {stage.slice(2)}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 min-h-5 text-sm">
                {norwoodStage && norwoodStage !== "NW1" ? c.stages[norwoodStage] : ""}
              </p>
            </fieldset>

            <fieldset>
              <legend className="text-sm text-muted">{c.stepZone}</legend>
              <div className="mt-2">
                {SELECTABLE_ZONES.map((zone) => {
                  const active = zones.includes(zone);
                  return (
                    <button
                      key={zone}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleZone(zone)}
                      className="flex w-full items-center gap-3 border-b border-line py-3.5 text-start text-[15px] transition-colors hover:bg-band"
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center border ${active ? "border-ink bg-ink text-canvas" : "border-line-strong"}`}>
                        {active ? <Check size={11} strokeWidth={2.5} /> : null}
                      </span>
                      {c.zones[zone]}
                      <Ltr className="font-en ms-auto text-sm text-muted">
                        {formatNumber(ZONE_RANGES[zone].min)} – {formatNumber(ZONE_RANGES[zone].max)}
                      </Ltr>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm text-muted">{c.stepTechnique}</legend>
              <div className="mt-2">
                {TECHNIQUES.map((item) => {
                  const active = technique === item;
                  const prp = item === "PRP Boost";
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTechnique(item)}
                      className="flex w-full items-center gap-3 border-b border-line py-3.5 text-start text-[15px] transition-colors hover:bg-band"
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center border ${active ? "border-ink" : "border-line-strong"}`}>
                        {active ? <span className="h-2 w-2 bg-ink" /> : null}
                      </span>
                      <span className="font-en">{item}</span>
                      <span className="ms-auto text-sm text-muted">
                        <Ltr className="font-en">
                          {prp ? formatUsd(PRP_SESSION_USD) : `≈ $${TECHNIQUE_RATES[item].perGraft.toFixed(2)}`}
                        </Ltr>{" "}
                        {prp ? c.perSession : c.perGraft}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>

        {/* Result */}
        <div className="grid gap-8 bg-deep p-6 text-deep-ink sm:p-8 lg:grid-cols-12 lg:items-end lg:p-10" aria-live="polite">
          {estimate ? (
            <>
              <div className="lg:col-span-5">
                <p className="text-sm opacity-70">{isPrp ? c.costLabel : `${c.resultLabel} (${c.graftsUnit})`}</p>
                <p className="font-en mt-2 text-4xl tracking-[-0.045em] tabular-nums sm:text-6xl">
                  <Ltr>
                    {isPrp ? cost : `${formatNumber(estimate.min_grafts)} – ${formatNumber(estimate.max_grafts)}`}
                  </Ltr>
                </p>
              </div>
              <div className="lg:col-span-4">
                {isPrp ? null : (
                  <>
                    <p className="text-sm opacity-70">{c.costLabel}</p>
                    <p className="font-en mt-2 text-2xl tracking-[-0.03em] tabular-nums"><Ltr>{cost}</Ltr></p>
                  </>
                )}
                <p className="mt-2 text-xs leading-5 opacity-70">{isPrp ? c.prpNote : c.costNote}</p>
              </div>
              <a href="#book" className="btn btn-wrap bg-deep-ink text-deep lg:col-span-3">
                {c.cta}
                <ArrowUpRight size={16} strokeWidth={1.6} className="icon-flip shrink-0" />
              </a>
            </>
          ) : (
            <p className="text-lg lg:col-span-12">{c.empty}</p>
          )}
        </div>
      </div>
    </section>
  );
}
