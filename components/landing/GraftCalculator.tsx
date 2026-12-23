"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import { SectionLabel } from "@/components/SectionLabel";
import { PRP_SESSION_USD, TECHNIQUE_RATES, ZONE_RANGES } from "@/lib/estimate";
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import {
  NORWOOD_STAGES,
  SELECTABLE_ZONES,
  TECHNIQUES,
  type NorwoodStage,
  type SelectableZone,
} from "@/types/clinic";

const STAGE_OPTIONS = NORWOOD_STAGES.filter((stage) => stage !== "NW1") as Exclude<NorwoodStage, "NW1">[];

export function GraftCalculator({ d, lang }: { d: Dictionary; lang: Lang }) {
  const { zones, norwoodStage, technique, estimate, toggleZone, setNorwoodStage, setTechnique } = useBooking();
  const c = d.calculator;
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;
  const isPrp = technique === "PRP Boost";

  const costMin = estimate?.min_cost_usd ?? null;
  const costMax = estimate?.max_cost_usd ?? null;
  const costText =
    costMin === null
      ? "—"
      : costMax === null || costMin === costMax
        ? formatUsd(costMin)
        : `${formatUsd(costMin)} – ${formatUsd(costMax)}`;

  const zoneToggle = (zone: SelectableZone) => {
    const active = zones.includes(zone);
    return (
      <button
        key={zone}
        type="button"
        aria-pressed={active}
        onClick={() => toggleZone(zone)}
        className={`flex flex-col items-start border p-4 text-start transition-all duration-300 sm:p-5 ${
          active
            ? "border-ink bg-ink text-canvas"
            : "border-line bg-surface hover:border-line-strong"
        }`}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span className={`label-en ${active ? "text-canvas/70" : "text-muted"}`}>{zone}</span>
          {active ? (
            <Check size={14} strokeWidth={2} />
          ) : (
            <span className="block h-3.5 w-3.5 border border-current opacity-30" aria-hidden />
          )}
        </span>
        <span className="mt-3 text-base font-medium">{c.zones[zone]}</span>
        <span className={`mt-1.5 text-xs ${active ? "text-canvas/70" : "text-muted"}`}>
          <Ltr className="font-en">
            {formatNumber(ZONE_RANGES[zone].min)} – {formatNumber(ZONE_RANGES[zone].max)}
          </Ltr>{" "}
          {c.graftsUnit}
        </span>
      </button>
    );
  };

  return (
    <section id="calculator" className="border-b border-line py-20 lg:py-28">
      <div className="shell">
        <SectionLabel index={c.index} label={c.eyebrow} accent={c.eyebrowAccent} />

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end" data-reveal>
          <h2 className="display-lg lg:col-span-7">{c.title}</h2>
          <p className="text-base leading-8 text-muted lg:col-span-5">{c.lead}</p>
        </div>

        <div className="mt-12 grid border border-line lg:grid-cols-12">
          {/* Controls */}
          <div className="p-6 sm:p-9 lg:col-span-7 lg:p-12">
            <fieldset>
              <legend className="flex w-full items-baseline justify-between gap-4 text-sm font-medium">
                <span>{c.stepZone}</span>
                <span className="label-en text-muted">{c.selectionHint}</span>
              </legend>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">{SELECTABLE_ZONES.map(zoneToggle)}</div>
            </fieldset>

            <fieldset className="mt-10">
              <legend className="text-sm font-medium">{c.stepStage}</legend>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {STAGE_OPTIONS.map((stage) => {
                  const active = norwoodStage === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setNorwoodStage(active ? null : stage)}
                      className={`border p-4 text-start transition-all duration-300 ${
                        active
                          ? "border-ink bg-ink text-canvas"
                          : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <span className="font-en block text-lg font-medium leading-none">{stage}</span>
                      <span className={`mt-2 block text-xs leading-5 ${active ? "text-canvas/70" : "text-muted"}`}>
                        {c.stages[stage]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="mt-10">
              <legend className="text-sm font-medium">{c.stepTechnique}</legend>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {TECHNIQUES.map((item) => {
                  const active = technique === item;
                  const rateValue =
                    item === "PRP Boost"
                      ? formatUsd(PRP_SESSION_USD)
                      : `≈ ${formatUsd(TECHNIQUE_RATES[item].perGraft)}`;
                  const rateUnit = item === "PRP Boost" ? c.perSession : c.perGraft;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTechnique(item)}
                      className={`border p-4 text-start transition-all duration-300 ${
                        active
                          ? "border-ink bg-ink text-canvas"
                          : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-en text-sm font-medium">{item}</span>
                        {active ? (
                          <Check size={14} strokeWidth={2} />
                        ) : (
                          <span className="block h-3.5 w-3.5 border border-current opacity-30" aria-hidden />
                        )}
                      </span>
                      <span className={`mt-2 block text-xs ${active ? "text-canvas/70" : "text-muted"}`}>
                        <Ltr className="font-en">{rateValue}</Ltr> {rateUnit}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 text-xs text-muted">{c.techniqueNote}</p>
            </fieldset>
          </div>

          {/* Result panel — dark architectural contrast block */}
          <div className="flex flex-col justify-between gap-10 border-t border-line bg-ink p-6 text-canvas sm:p-9 lg:col-span-5 lg:border-s lg:border-t-0 lg:p-12">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="label-en text-canvas/60">{isPrp ? c.costLabel : c.resultLabel}</span>
                <span className="label-en text-canvas/60">{technique}</span>
              </div>

              {estimate ? (
                isPrp ? (
                  <div className="mt-8">
                    <span className="font-en block text-5xl font-medium tracking-[-0.04em] sm:text-6xl xl:text-7xl">
                      <Ltr>{formatUsd(PRP_SESSION_USD)}</Ltr>
                    </span>
                    <span className="mt-2 block text-sm text-canvas/60">{c.perSession}</span>
                    <p className="mt-8 border-t border-canvas/20 pt-6 text-sm leading-7 text-canvas/70">{c.prpNote}</p>
                  </div>
                ) : (
                  <>
                    <div className="mt-7">
                      <div className="text-5xl font-medium tracking-[-0.04em] sm:text-6xl xl:text-7xl">
                        <Ltr className="font-en inline-flex items-baseline gap-x-3">
                          <span>{formatNumber(estimate.min_grafts)}</span>
                          <span className="text-3xl text-canvas/40">–</span>
                          <span>{formatNumber(estimate.max_grafts)}</span>
                        </Ltr>
                      </div>
                      <span className="mt-3 block text-sm text-canvas/60">
                        {c.graftsUnit} · {c.resultMin} / {c.resultMax}
                      </span>
                    </div>
                    <div className="mt-8 border-t border-canvas/20 pt-6">
                      <span className="label-en text-canvas/60">{c.costLabel}</span>
                      <p className="font-en mt-2 text-2xl font-medium tracking-tight sm:text-3xl">
                        <Ltr>{costText}</Ltr>
                      </p>
                      <p className="mt-3 text-xs leading-6 text-canvas/60">{c.costNote}</p>
                    </div>
                  </>
                )
              ) : (
                <p className="mt-8 max-w-xs text-lg leading-9 text-canvas/70">{c.empty}</p>
              )}
            </div>

            <div>
              {estimate ? (
                <p className="mb-4 flex items-center gap-2 text-xs text-canvas/70">
                  <Check size={14} strokeWidth={2} />
                  {c.transferred}
                </p>
              ) : null}
              <a
                href="#book"
                aria-disabled={!estimate}
                className={`btn btn-wrap w-full ${
                  estimate
                    ? "border-canvas bg-canvas text-ink hover:bg-canvas/90"
                    : "pointer-events-none border-canvas/40 text-canvas opacity-40"
                }`}
              >
                {c.cta}
                <Forward size={16} strokeWidth={1.6} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
