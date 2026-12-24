"use client";

import { useState, type CSSProperties } from "react";
import { NumberField, PatientSelect, ToolHeader, cardCls, type ToolProps } from "@/components/admin/toolsUi";
import { Ltr } from "@/components/Ltr";
import { planTotals } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { toolsCopy } from "@/lib/toolsCopy";
import { SELECTABLE_ZONES } from "@/types/clinic";

/** Head from above, front at the top. Darker means more of the plan goes there. */
function ScalpMap({ need, labels, title, front }: { need: number[]; labels: string[]; title: string; front: string }) {
  const max = Math.max(1, ...need);
  const paths = ["M78 78 Q160 26 242 78 L236 124 Q160 92 84 124 Z", "M83 132 Q160 100 237 132 L238 208 Q160 226 82 208 Z", "M84 218 Q160 236 236 218 Q230 296 160 302 Q90 296 84 218 Z"];
  const spots = [84, 168, 260];
  return (
    <figure>
      <svg viewBox="0 0 320 360" role="img" aria-label={`${title}: ${labels.map((label, index) => `${label} ${need[index]}`).join("، ")}`} className="mx-auto w-full max-w-[19rem]">
        <path d="M160 14 L150 30 H170 Z" fill="var(--color-ink)" />
        <ellipse cx="160" cy="184" rx="112" ry="152" fill="var(--color-sand)" stroke="var(--color-ink)" strokeWidth="1.5" />
        <ellipse cx="44" cy="190" rx="10" ry="26" fill="var(--color-sand)" stroke="var(--color-ink)" strokeWidth="1.5" />
        <ellipse cx="276" cy="190" rx="10" ry="26" fill="var(--color-sand)" stroke="var(--color-ink)" strokeWidth="1.5" />
        {paths.map((path, index) => {
          const share = need[index] / max;
          return (
            <g key={path}>
              <path d={path} fill="var(--color-sage)" fillOpacity={need[index] === 0 ? 0 : 0.25 + share * 0.6} stroke="var(--color-ink)" strokeOpacity="0.45" strokeDasharray={need[index] === 0 ? "4 4" : undefined} />
              <text x="160" y={spots[index]} textAnchor="middle" fontSize="19" fill={share > 0.45 ? "var(--color-cream)" : "var(--color-ink)"} style={{ direction: "ltr" }}>{formatNumber(need[index])}</text>
              <text x="160" y={spots[index] + 17} textAnchor="middle" fontSize="11" fill={share > 0.45 ? "var(--color-cream)" : "var(--color-ink)"}>{labels[index]}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-xs text-muted">{title} · ▲ {front}</figcaption>
    </figure>
  );
}

/** Donor budget against the grafts each zone needs. */
export function PlannerTab({ lang, doctor, patients, tools, api }: ToolProps) {
  const all = toolsCopy[lang];
  const t = all.plan;
  const [patientId, setPatientId] = useState<string | null>(null);
  const selected = patientId ?? tools.plan[0]?.patient_id ?? "";
  const plan = tools.plan.find((item) => item.patient_id === selected) ?? null;
  const patient = patients.find((item) => item.id === selected) ?? null;

  function create() {
    const density = Number(patient?.donor_density?.match(/\d+/)?.[0] ?? 70);
    void api.create("plan", {
      donor_area: 150, donor_density: density, safe_percent: 25, used: 0,
      zones: { hairline: { area: 25, density: 35 }, "mid-scalp": { area: 0, density: 28 }, crown: { area: 0, density: 25 } },
    }, selected, doctor?.id ?? null);
  }

  const data = plan?.data;
  const totals = data ? planTotals(data) : null;

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.planner} lead={t.lead} state={api.state} />
      <div className={cn(cardCls, "mb-6 p-5")}>
        <div className="max-w-md"><PatientSelect id="plan-patient" lang={lang} patients={patients} value={selected} onChange={setPatientId} /></div>
      </div>

      {!plan || !data || !totals ? (
        <div className={cn(cardCls, "px-6 py-14")}>
          {patient ? <button type="button" className="btn btn-dark btn-sm" onClick={create} disabled={api.state === "saving"}>{t.create}</button> : <p className="text-sm text-muted">{t.none}</p>}
        </div>
      ) : (
        <div key={plan.id} className="grid gap-6 xl:grid-cols-[1fr_24rem]">
          <div className="space-y-6">
            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <h2 className="text-base font-medium">{t.donor}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <NumberField id="plan-area" label={t.area} value={data.donor_area} max={400} onChange={(donor_area) => api.update(plan, { donor_area }, true)} />
                <NumberField id="plan-density" label={t.density} value={data.donor_density} max={150} onChange={(donor_density) => api.update(plan, { donor_density }, true)} />
                <NumberField id="plan-used" label={t.used} value={data.used} onChange={(value) => api.update(plan, { used: Math.round(value) }, true)} />
              </div>
              <div className="mt-6 flex items-baseline justify-between text-sm">
                <label htmlFor="plan-safe">{t.safe}</label>
                <Ltr className="tabular-nums">{data.safe_percent}%</Ltr>
              </div>
              <input id="plan-safe" type="range" min={5} max={50} value={data.safe_percent} onChange={(event) => api.update(plan, { safe_percent: Number(event.target.value) }, true)} className="range mt-2" style={{ "--fill": `${((data.safe_percent - 5) / 45) * 100}%` } as CSSProperties} />
              <p className="mt-3 text-xs leading-relaxed text-muted">{t.disclaimer}</p>
            </section>

            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <h2 className="text-base font-medium">{t.need}</h2>
              <div className="mt-4 divide-y divide-line">
                {SELECTABLE_ZONES.map((zone, index) => (
                  <div key={zone} className="grid grid-cols-2 items-end gap-4 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_8rem_8rem_6rem]">
                    <p className="col-span-2 text-sm sm:col-span-1 sm:pb-3.5">{all.zones[zone]}</p>
                    <NumberField id={`plan-${zone}-area`} label={t.area} value={data.zones[zone].area} max={300} onChange={(area) => api.update(plan, { zones: { ...data.zones, [zone]: { ...data.zones[zone], area } } }, true)} />
                    <NumberField id={`plan-${zone}-density`} label={t.density} value={data.zones[zone].density} max={80} onChange={(density) => api.update(plan, { zones: { ...data.zones, [zone]: { ...data.zones[zone], density } } }, true)} />
                    <p className="col-span-2 text-lg tabular-nums sm:col-span-1 sm:pb-3 sm:text-end">{formatNumber(totals.need[index])}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <section className={cn(cardCls, "p-5")}>
              <ScalpMap need={totals.need} labels={SELECTABLE_ZONES.map((zone) => all.zones[zone])} title={t.map} front={t.front} />
            </section>
            <section className={cn("rounded-[6px] border p-6", totals.balance < 0 ? "border-warning/40 bg-warning/10" : "border-ink bg-ink text-cream")} aria-live="polite">
              <dl className="space-y-3 text-sm">
                {[[t.capacity, totals.capacity], [t.available, totals.available], [t.total, totals.total]].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4">
                    <dt className="opacity-75">{label}</dt>
                    <dd className="text-xl tracking-[-0.03em] tabular-nums">{formatNumber(value as number)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 border-t border-current/20 pt-4 text-sm leading-[1.7]">
                {totals.balance < 0 ? t.short(formatNumber(-totals.balance)) : <>{t.enough} {t.spare(formatNumber(totals.balance))}</>}
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
