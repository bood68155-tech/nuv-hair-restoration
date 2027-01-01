"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Plus, Trash2, UserPlus } from "lucide-react";
import { NumberField, ToolHeader, cardCls, type ToolProps } from "@/components/admin/toolsUi";
import { DateInput } from "@/components/DateInput";
import { Ltr } from "@/components/Ltr";
import { CASE_TYPES, LEAD_SOURCES, LEAD_STAGES, leadNeedsAction, type ClinicRecord, type RecordData } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatUsd } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import { HAIR_TYPE_STAGE, HAIR_TYPES, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { toolsCopy } from "@/lib/toolsCopy";
import { NORWOOD_STAGES, type NorwoodStage } from "@/types/clinic";

type Lead = RecordData["lead"];
const OPEN = ["new", "contacted", "consultation", "quoted"] as const;
const hoursBetween = (from: string, to: number) => Math.max(0, Math.floor((to - Date.parse(from)) / 3_600_000));

/** Photos sent with the request. The open demo has none to show. */
function LeadPhotos({ id, lang, locked }: { id: string; lang: Lang; locked: boolean }) {
  const t = growthCopy[lang];
  const [rows, setRows] = useState<{ id: string; angle: keyof typeof t.photos.angles }[] | null>(null);
  useEffect(() => {
    if (!locked) return;
    let live = true;
    fetch(`/api/photos?record_id=${id}`).then((res) => (res.ok ? res.json() : [])).then((data) => { if (live) setRows(data); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [id, locked]);
  if (!locked) return <p className="mt-3 text-xs leading-relaxed text-muted">{t.leads.photosDemo}</p>;
  if (!rows) return null;
  return (
    <ul className="mt-3 grid grid-cols-3 gap-2">
      {rows.map((row) => (
        <li key={row.id}>
          <a href={`/api/photos/${row.id}`} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- private image behind the staff session */}
            <img src={`/api/photos/${row.id}`} alt={t.photos.angles[row.angle]} className="aspect-square w-full rounded-[4px] object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Requests that are not bookings yet: who is waiting, what comes next and which sources pay off. */
export function LeadsTab({ lang, today, tools, api, locked, reload }: ToolProps & { locked: boolean; reload: () => Promise<void> }) {
  const all = toolsCopy[lang];
  const g = growthCopy[lang];
  const t = g.leads;
  const [now, setNow] = useState(() => Date.now());
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", phone: "", source: "whatsapp" as Lead["source"], case_type: "first" as Lead["case_type"], norwood: "" as NorwoodStage | "", hair_type: "" as HairType | "", value: 0 });
  const types = hairTypesCopy[lang];
  const [photosOf, setPhotosOf] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const leads = [...tools.lead].sort((a, b) => Number(leadNeedsAction(b.data, today)) - Number(leadNeedsAction(a.data, today)) || a.data.received_at.localeCompare(b.data.received_at));
  const open = leads.filter((item) => item.data.stage !== "won" && item.data.stage !== "lost");
  const closed = leads.filter((item) => item.data.stage === "won" || item.data.stage === "lost");
  const won = closed.filter((item) => item.data.stage === "won").length;
  const answered = leads.filter((item) => item.data.contacted_at);
  const response = answered.length ? answered.reduce((sum, item) => sum + (Date.parse(item.data.contacted_at!) - Date.parse(item.data.received_at)) / 3_600_000, 0) / answered.length : null;
  const sources = LEAD_SOURCES.map((source) => {
    const rows = leads.filter((item) => item.data.source === source);
    return { source, count: rows.length, won: rows.filter((item) => item.data.stage === "won").length };
  }).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const most = Math.max(1, ...sources.map((item) => item.count));

  function move(record: ClinicRecord<"lead">, stage: Lead["stage"]) {
    const patch: Partial<Lead> = { stage };
    if (stage !== "new" && stage !== "lost" && !record.data.contacted_at) patch.contacted_at = new Date().toISOString();
    if (stage === "won" || stage === "lost") patch.next_date = null;
    api.update(record, patch);
  }

  async function add() {
    const id = await api.create("lead", {
      ...draft, norwood: draft.norwood || null, hair_type: draft.hair_type || null, stage: "new", received_at: new Date().toISOString(), contacted_at: null, next_date: null, photos: 0, notes: "",
    }, null, null);
    if (!id) return;
    setAdding(false);
    setDraft({ ...draft, name: "", phone: "", norwood: "", hair_type: "", value: 0 });
  }

  async function convert(record: ClinicRecord<"lead">) {
    setBusy(record.id);
    setNotice(null);
    try {
      const { name, phone, norwood, notes } = record.data;
      const res = await fetch("/api/patients", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ full_name: name, phone, surgeon_notes: notes, ...(norwood ? { norwood_stage: norwood } : {}) }) });
      if (!res.ok) throw new Error(String(res.status));
      const patient = (await res.json()) as { id: string };
      if (locked && record.data.photos > 0) {
        const moved = await fetch("/api/photos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ record_id: record.id, patient_id: patient.id }) });
        if (moved.ok) api.update(record, { photos: 0 });
      }
      move(record, "won");
      await reload();
      setNotice({ ok: true, text: `${name}: ${t.converted}` });
    } catch {
      setNotice({ ok: false, text: t.convertFailed });
    } finally {
      setBusy(null);
    }
  }

  const card = (record: ClinicRecord<"lead">) => {
    const lead = record.data;
    const phone = lead.phone.replace(/\D/g, "");
    const waiting = hoursBetween(lead.received_at, now);
    const late = lead.next_date !== null && lead.next_date < today;
    const isOpen = lead.stage !== "won" && lead.stage !== "lost";
    const text = lead.stage === "new" ? t.message.new(lead.name) : t.message.follow(lead.name);
    return (
      <li key={record.id} className={cn(cardCls, "p-4", leadNeedsAction(lead, today) && "border-warning/50")}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-medium leading-snug"><bdi>{lead.name}</bdi></h3>
          <button type="button" aria-label={`${all.remove}: ${lead.name}`} onClick={() => { if (window.confirm(all.removeAsk)) api.remove(record); }} className="-me-1.5 -mt-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:text-danger"><Trash2 size={14} /></button>
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{t.cases[lead.case_type]}{lead.hair_type ? <> · {types.types[lead.hair_type].name}</> : null}{lead.norwood ? <> · <Ltr>{lead.norwood}</Ltr></> : null} · {t.sources[lead.source]}{lead.value > 0 ? <> · <Ltr>{formatUsd(lead.value)}</Ltr></> : null}</p>
        <p className={cn("mt-3 text-xs", lead.stage === "new" && waiting >= 24 ? "text-danger" : lead.stage === "new" ? "text-warning" : "text-muted")}>
          {lead.contacted_at ? t.answered(hoursBetween(lead.received_at, Date.parse(lead.contacted_at))) : isOpen ? t.waiting(waiting) : formatDate(lead.received_at, lang)}
        </p>
        {lead.photos > 0 ? (
          <>
            <button type="button" aria-expanded={photosOf === record.id} onClick={() => setPhotosOf(photosOf === record.id ? null : record.id)} className="mt-1.5 text-xs underline underline-offset-4">{t.photos(lead.photos)}</button>
            {photosOf === record.id ? <LeadPhotos id={record.id} lang={lang} locked={locked} /> : null}
          </>
        ) : null}
        <label className="mt-3 block text-xs text-muted">
          {t.notes}
          <textarea rows={lead.notes ? 2 : 1} maxLength={1000} defaultValue={lead.notes} onBlur={(event) => { if (event.target.value !== lead.notes) api.update(record, { notes: event.target.value }); }} className="field mt-1.5 !text-sm" />
        </label>
        <div className="mt-3 grid grid-cols-2 items-end gap-3 2xl:grid-cols-1">
          <label className="text-xs text-muted">
            {t.stage}
            <select value={lead.stage} onChange={(event) => move(record, event.target.value as Lead["stage"])} className="field mt-1.5 !text-sm">
              {LEAD_STAGES.map((stage) => <option key={stage} value={stage}>{t.stages[stage]}</option>)}
            </select>
          </label>
          {isOpen ? (
            <div className="text-xs text-muted">
              <label htmlFor={`next-${record.id}`} className="flex justify-between gap-2">{t.next}{late ? <span className="text-danger">{t.overdue}</span> : lead.next_date === today ? <span className="text-warning">{t.dueToday}</span> : null}</label>
              <div className="mt-1.5"><DateInput id={`next-${record.id}`} className="field !text-sm" value={lead.next_date ?? ""} onChange={(event) => api.update(record, { next_date: event.target.value || null })} /></div>
            </div>
          ) : lead.stage === "lost" ? <p className="text-xs leading-relaxed text-muted">{t.lostNote}</p> : null}
        </div>
        {isOpen ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {phone ? <a href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn btn-dark btn-sm flex-1"><MessageCircle size={14} />{t.whatsapp}</a> : null}
            {lead.stage === "new" ? (
              <button type="button" onClick={() => move(record, "contacted")} className="btn btn-outline btn-sm flex-1">{t.markContacted}</button>
            ) : (
              <button type="button" disabled={busy === record.id} onClick={() => void convert(record)} className="btn btn-outline btn-sm flex-1"><UserPlus size={14} />{t.convert}</button>
            )}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.leads} lead={t.lead} state={api.state} action={
        <button type="button" className="btn btn-dark btn-sm" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={14} />{t.add}</button>
      } />
      {adding ? (
        <form className={cn(cardCls, "mb-6 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <label className="text-xs text-muted">{t.name}<input required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="field mt-1.5" /></label>
          <label className="text-xs text-muted">{t.phone}<input required type="tel" dir="ltr" pattern="\+?[0-9\s\-\(\)]{7,20}" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} className="field mt-1.5 text-start" /></label>
          <label className="text-xs text-muted">{t.source}<select value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value as Lead["source"] })} className="field mt-1.5">{LEAD_SOURCES.map((item) => <option key={item} value={item}>{t.sources[item]}</option>)}</select></label>
          <label className="text-xs text-muted">{t.caseType}<select value={draft.case_type} onChange={(event) => setDraft({ ...draft, case_type: event.target.value as Lead["case_type"] })} className="field mt-1.5">{CASE_TYPES.map((item) => <option key={item} value={item}>{t.cases[item]}</option>)}</select></label>
          <label className="text-xs text-muted">{types.field}<select value={draft.hair_type} onChange={(event) => { const next = event.target.value as HairType | ""; setDraft({ ...draft, hair_type: next, norwood: (next && HAIR_TYPE_STAGE[next]) || "" }); }} className="field mt-1.5"><option value="">{t.unknown}</option>{HAIR_TYPES.map((item) => <option key={item} value={item}>{types.types[item].name}</option>)}</select></label>
          <label className="text-xs text-muted">{t.norwood}<select value={draft.norwood} onChange={(event) => setDraft({ ...draft, norwood: event.target.value as NorwoodStage | "" })} className="field mt-1.5"><option value="">{t.unknown}</option>{NORWOOD_STAGES.map((item) => <option key={item}>{item}</option>)}</select></label>
          <NumberField id="lead-value" label={t.value} value={draft.value} max={1_000_000} onChange={(value) => setDraft({ ...draft, value })} />
          <button type="submit" className="btn btn-dark btn-sm justify-self-start" disabled={api.state === "saving"}>{all.add}</button>
        </form>
      ) : null}
      {notice ? <p role={notice.ok ? "status" : "alert"} className={cn("mb-5 text-sm", notice.ok ? "text-sage" : "text-danger")}>{notice.text}</p> : null}

      <dl className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [t.needs, formatNumber(open.filter((item) => leadNeedsAction(item.data, today)).length)],
          [t.openValue, formatUsd(open.reduce((sum, item) => sum + item.data.value, 0))],
          [t.response, response === null ? "—" : `${response.toFixed(1)} ${t.hours}`],
          [t.rate, closed.length ? `${Math.round((won / closed.length) * 100)}%` : "—"],
        ].map(([label, value], index) => (
          <div key={label} className={cn("rounded-[6px] border p-4 sm:p-5", index === 0 ? "border-ink bg-ink text-cream" : "border-line bg-ivory")}>
            <dt className={cn("text-xs", index === 0 ? "text-cream/70" : "text-muted")}>{label}</dt>
            <dd className="mt-3 text-[1.7rem] leading-none tracking-[-0.045em] tabular-nums"><bdi>{value}</bdi></dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">
        {OPEN.map((stage) => {
          const rows = open.filter((item) => item.data.stage === stage);
          return (
            <section key={stage} aria-label={t.stages[stage]} className="min-w-0">
              <h2 className="mb-3 flex items-baseline justify-between border-b border-ink/20 pb-2 text-sm font-medium">{t.stages[stage]}<span className="text-xs text-muted tabular-nums">{rows.length}</span></h2>
              {rows.length === 0 ? <p className="py-4 text-xs text-muted">{t.empty}</p> : <ul className="space-y-3">{rows.map(card)}</ul>}
            </section>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <section className={cn(cardCls, "self-start p-5 sm:p-6")}>
          <h2 className="text-base font-medium">{t.bySource}</h2>
          {sources.length === 0 ? <p className="mt-4 text-sm text-muted">{t.noData}</p> : (
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-xs text-muted"><th scope="col" className="pb-2 text-start font-normal">{t.source}</th><th scope="col" className="pb-2 text-end font-normal">{t.total}</th><th scope="col" className="w-16 pb-2 text-end font-normal">{t.won}</th></tr></thead>
              <tbody>
                {sources.map((item) => (
                  <tr key={item.source} className="border-t border-line">
                    <th scope="row" className="py-3 text-start font-normal">
                      {t.sources[item.source]}
                      <span aria-hidden className="mt-1.5 block h-1.5 max-w-40 rounded-full bg-sage" style={{ width: `${(item.count / most) * 100}%` }} />
                    </th>
                    <td className="py-3 text-end tabular-nums">{item.count}</td>
                    <td className="py-3 text-end tabular-nums">{item.won}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section>
          <h2 className="mb-3 border-b border-ink/20 pb-2 text-sm font-medium">{t.closed}</h2>
          {closed.length === 0 ? <p className="py-4 text-xs text-muted">{t.empty}</p> : <ul className="grid gap-3 sm:grid-cols-2">{closed.map(card)}</ul>}
        </section>
      </div>
    </div>
  );
}
