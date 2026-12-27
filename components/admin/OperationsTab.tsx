"use client";

import { useEffect, useState } from "react";
import { FileText, Minus, Plus, Timer, Trash2 } from "lucide-react";
import { NumberField, PatientSelect, ToolHeader, cardCls, type ToolProps } from "@/components/admin/toolsUi";
import { Ltr } from "@/components/Ltr";
import { OPERATION_STAGES, operationTotals, type RecordData } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import { toolsCopy } from "@/lib/toolsCopy";
import { SELECTABLE_ZONES, TECHNIQUES, type SelectableZone, type Technique } from "@/types/clinic";

type Operation = RecordData["operation"];
const TYPES = ["singles", "doubles", "triples", "quads"] as const;

function Elapsed({ start, end }: { start: string; end: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (end) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end]);
  const seconds = Math.max(0, Math.floor(((end ? Date.parse(end) : now) - Date.parse(start)) / 1000));
  const two = (value: number) => String(value).padStart(2, "0");
  return <Ltr className="tabular-nums">{`${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`}</Ltr>;
}

/** How long the oldest waiting graft has been out, against the 8-hour mark. */
function OutsideTime({ since, waiting, t, onStart }: { since: string | null; waiting: number; t: (typeof growthCopy)["en"]["op"]; onStart: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const hours = since && waiting > 0 ? (now - Date.parse(since)) / 3_600_000 : 0;
  const near = hours >= 6;
  return (
    <section className={cn(cardCls, "p-5 sm:p-6", near && "border-danger/50 bg-danger/5")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-medium">{t.outside}</h3>
        {waiting === 0 ? <p className="text-sm text-muted">{t.outsideNone}</p> : since ? <p className={cn("text-xl", near && "text-danger")}><Elapsed key={since} start={since} end={null} /></p> : (
          <button type="button" className="btn btn-outline btn-sm" onClick={onStart}><Timer size={14} />{t.outsideStart}</button>
        )}
      </div>
      <div aria-hidden dir="auto" className="mt-4 h-2 overflow-hidden rounded-full bg-sand-deep/60"><div className={cn("h-full rounded-full", near ? "bg-danger" : "bg-sage")} style={{ width: `${Math.min(100, (hours / 8) * 100)}%` }} /></div>
      <p role={near ? "alert" : undefined} className={cn("mt-3 text-xs leading-relaxed", near ? "text-danger" : "text-muted")}>{near ? t.outsideWarn : t.outsideNote}</p>
    </section>
  );
}

function Bar({ label, value, target, of }: { label: string; value: number; target: number; of: string }) {
  const percent = Math.min(100, Math.round((value / target) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="text-muted"><span className="tabular-nums">{formatNumber(value)}</span> {of} <span className="tabular-nums">{formatNumber(target)}</span></span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-sand-deep/60">
        <div className="h-full rounded-full bg-sage transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function Counter({ title, note, value, onAdd, t }: { title: string; note?: string; value: number; onAdd: (delta: number) => void; t: (typeof toolsCopy)["en"]["op"] }) {
  return (
    <div className="rounded-[6px] border border-line bg-cream/60 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm">{title}</p>
        {note ? <p className="text-xs text-muted">{note}</p> : null}
      </div>
      <p aria-live="polite" className="mt-3 text-[2.4rem] leading-none tracking-[-0.045em] tabular-nums">{formatNumber(value)}</p>
      <div className="mt-4 flex gap-2">
        <button type="button" aria-label={`${title}: ${t.minus}`} disabled={value === 0} onClick={() => onAdd(-1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-ink/25 disabled:opacity-35">
          <Minus size={15} />
        </button>
        <button type="button" aria-label={`${title}: ${t.plusOne}`} onClick={() => onAdd(1)} className="grid h-11 flex-1 place-items-center rounded-full bg-ink text-cream active:scale-[0.98]">
          <Plus size={17} />
        </button>
        <button type="button" aria-label={`${title}: ${t.plusTen}`} onClick={() => onAdd(10)} className="grid h-11 w-14 shrink-0 place-items-center rounded-full border border-ink/25 text-sm tabular-nums">
          <Ltr>+10</Ltr>
        </button>
      </div>
    </div>
  );
}

/** Live graft counter used during a transplant session. */
export function OperationsTab({ lang, today, doctor, patients, tools, api }: ToolProps) {
  const all = toolsCopy[lang];
  const t = all.op;
  const sessions = [...tools.operation].sort((a, b) => b.data.date.localeCompare(a.data.date));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [technique, setTechnique] = useState<Technique>("FUE Micro");
  const [target, setTarget] = useState(1500);
  const active = sessions.find((item) => item.id === activeId) ?? sessions[0] ?? null;

  function change(patch: Partial<Operation>) {
    if (!active) return;
    // The clock starts with the first graft that waits and stops when none is left.
    const waiting = operationTotals({ ...active.data, ...patch }).waiting;
    const since = active.data.out_since ?? null;
    const out_since = waiting === 0 ? null : (patch.out_since ?? since ?? (operationTotals(active.data).waiting === 0 ? new Date().toISOString() : null));
    api.update(active, { ...patch, out_since }, true);
  }

  async function create() {
    const id = await api.create("operation", {
      date: today, technique, target: Math.max(1, target), stage: "prep", singles: 0, doubles: 0, triples: 0, quads: 0, transected: 0,
      placed: { hairline: 0, "mid-scalp": 0, crown: 0 }, started_at: null, ended_at: null, out_since: null, notes: "",
    }, patientId, doctor?.id ?? null);
    if (!id) return;
    setActiveId(id);
    setCreating(false);
    setPatientId("");
  }

  const data = active?.data;
  const totals = data ? operationTotals(data) : null;

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.operations} lead={t.lead} state={api.state} action={
        <button type="button" className="btn btn-dark btn-sm" onClick={() => setCreating(!creating)} aria-expanded={creating}><Plus size={14} />{t.start}</button>
      } />

      {creating ? (
        <form className={cn(cardCls, "mb-6 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_auto] xl:items-end")} onSubmit={(event) => { event.preventDefault(); void create(); }}>
          <PatientSelect id="op-patient" lang={lang} patients={patients} value={patientId} onChange={setPatientId} />
          <div>
            <label htmlFor="op-technique" className="block text-xs text-muted">{t.technique}</label>
            <select id="op-technique" className="field mt-1.5" value={technique} onChange={(event) => setTechnique(event.target.value as Technique)}>
              {TECHNIQUES.filter((item) => item !== "PRP Boost").map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
          <NumberField id="op-target" label={t.target} value={target} onChange={(value) => setTarget(Math.round(value))} max={8000} />
          <button type="submit" className="btn btn-dark btn-sm" disabled={api.state === "saving"}>{all.add}</button>
        </form>
      ) : null}

      {!active || !data || !totals ? (
        <p className={cn(cardCls, "px-6 py-14 text-sm text-muted")}>{t.empty}</p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[17rem_1fr]">
          <nav aria-label={t.list} className="no-scrollbar flex gap-2 overflow-x-auto xl:flex-col xl:overflow-visible">
            {sessions.map((item) => {
              const on = item.id === active.id;
              return (
                <button key={item.id} type="button" aria-current={on ? "true" : undefined} onClick={() => setActiveId(item.id)} className={cn("min-w-56 rounded-[6px] border p-4 text-start transition-colors", on ? "border-ink bg-ink text-cream" : "border-line bg-ivory hover:border-ink/30")}>
                  <span className="block text-sm font-medium"><bdi>{item.patient_name}</bdi></span>
                  <span className={cn("mt-1 block text-xs", on ? "text-cream/70" : "text-muted")}>{formatDate(item.data.date, lang)} · {t.stages[item.data.stage]}</span>
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 space-y-6">
            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-[1.7rem] leading-none tracking-[-0.045em]"><bdi>{active.patient_name}</bdi></h2>
                  <p className="mt-2 text-sm text-muted"><Ltr>{data.technique}</Ltr>{active.doctor_name ? <> · <bdi>{active.doctor_name}</bdi></> : null}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <a href={`/admin/graft-record/${active.id}`} className="btn btn-outline btn-sm"><FileText size={14} />{growthCopy[lang].op.report}</a>
                  <div className="text-end">
                    <p className="text-xs text-muted">{t.timer}</p>
                    <p className="mt-1 text-xl tracking-[-0.02em]">{data.started_at ? <Elapsed start={data.started_at} end={data.ended_at} /> : <Ltr>00:00:00</Ltr>}</p>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => {
                    const now = new Date().toISOString();
                    if (!data.started_at || data.ended_at) change({ started_at: now, ended_at: null });
                    else change({ ended_at: now });
                  }}>
                    <Timer size={14} />{data.started_at && !data.ended_at ? t.stopTimer : t.startTimer}
                  </button>
                </div>
              </div>
              <div role="group" aria-label={t.list} className="mt-6 flex flex-wrap gap-2">
                {OPERATION_STAGES.map((stage) => (
                  <button key={stage} type="button" aria-pressed={data.stage === stage} onClick={() => change({ stage })} className={cn("rounded-full border px-4 py-2 text-xs transition-colors", data.stage === stage ? "border-ink bg-ink text-cream" : "border-ink/25 hover:border-ink")}>
                    {t.stages[stage]}
                  </button>
                ))}
              </div>
              <div className="mt-7 grid gap-6 md:grid-cols-2">
                <Bar label={t.extracted} value={totals.grafts} target={data.target} of={t.of} />
                <Bar label={t.placed} value={totals.placed} target={data.target} of={t.of} />
              </div>
            </section>

            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[[t.waiting, formatNumber(totals.waiting)], [t.hairs, formatNumber(totals.hairs)], [t.ratio, totals.ratio.toFixed(2)], [t.transection, `${totals.transection.toFixed(1)}%`]].map(([label, value], index) => (
                <div key={label} className={cn("rounded-[6px] border p-4 sm:p-5", index === 0 ? "border-ink bg-ink text-cream" : "border-line bg-ivory")}>
                  <dt className={cn("text-xs", index === 0 ? "text-cream/70" : "text-muted")}>{label}</dt>
                  <dd className="mt-3 text-[1.9rem] leading-none tracking-[-0.045em]"><Ltr className="tabular-nums">{value}</Ltr></dd>
                </div>
              ))}
            </dl>

            <OutsideTime since={data.out_since ?? null} waiting={totals.waiting} t={growthCopy[lang].op} onStart={() => change({ out_since: new Date().toISOString() })} />

            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <h3 className="text-base font-medium">{t.extracted}</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-5">
                {TYPES.map((key, index) => (
                  <Counter key={key} t={t} title={t.types[index]} note={t.hair[index]} value={data[key]} onAdd={(delta) => change({ [key]: Math.max(0, data[key] + delta) })} />
                ))}
                <Counter t={t} title={t.transected} value={data.transected} onAdd={(delta) => change({ transected: Math.max(0, data.transected + delta) })} />
              </div>
            </section>

            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <h3 className="text-base font-medium">{t.placedByZone}</h3>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {SELECTABLE_ZONES.map((zone: SelectableZone) => (
                  <Counter key={zone} t={t} title={all.zones[zone]} value={data.placed[zone]} onAdd={(delta) => change({ placed: { ...data.placed, [zone]: Math.max(0, data.placed[zone] + delta) } })} />
                ))}
              </div>
              <label htmlFor="op-notes" className="mt-6 block text-xs text-muted">{all.notes}</label>
              <textarea id="op-notes" key={active.id} rows={2} maxLength={1000} defaultValue={data.notes} onBlur={(event) => { if (event.target.value !== data.notes) change({ notes: event.target.value }); }} className="field mt-1.5" />
              <button type="button" className="mt-4 inline-flex items-center gap-2 text-xs text-danger" onClick={() => { if (window.confirm(all.removeAsk)) api.remove(active); }}><Trash2 size={13} />{all.remove}</button>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
