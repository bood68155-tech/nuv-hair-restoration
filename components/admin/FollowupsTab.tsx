"use client";

import { useState } from "react";
import { Check, MessageCircle, Plus, Trash2 } from "lucide-react";
import { PatientSelect, ToolHeader, cardCls, nextCheckpoint, type ToolProps } from "@/components/admin/toolsUi";
import { CHECKPOINTS } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { addDaysISO, formatDate } from "@/lib/format";
import { toolsCopy } from "@/lib/toolsCopy";

const ORDER = { late: 0, due: 1, next: 2 };
const TONE = { late: "border-clay/30 bg-clay/10 text-clay", due: "border-warning/30 bg-warning/10 text-warning", next: "border-line bg-sand text-muted" };

/** Post-transplant checkpoints, the late ones first. */
export function FollowupsTab({ lang, today, doctor, patients, tools, api }: ToolProps) {
  const all = toolsCopy[lang];
  const t = all.follow;
  const [adding, setAdding] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [date, setDate] = useState(today);
  const rows = tools.followup
    .map((record) => ({ record, next: nextCheckpoint(record.data, today) }))
    .sort((a, b) => (a.next ? ORDER[a.next.status] : 3) - (b.next ? ORDER[b.next.status] : 3) || (a.next?.date ?? "").localeCompare(b.next?.date ?? ""));

  async function add() {
    const id = await api.create("followup", { operation_date: date, done: {}, notes: "" }, patientId, doctor?.id ?? null);
    if (!id) return;
    setAdding(false);
    setPatientId("");
  }

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.followups} lead={t.lead} state={api.state} action={
        <button type="button" className="btn btn-dark btn-sm" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={14} />{t.start}</button>
      } />
      {adding ? (
        <form className={cn(cardCls, "mb-6 grid gap-4 p-5 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <PatientSelect id="fu-patient" lang={lang} patients={patients} value={patientId} onChange={setPatientId} />
          <div>
            <label htmlFor="fu-date" className="block text-xs text-muted">{t.opDate}</label>
            <input id="fu-date" type="date" required max={today} value={date} onChange={(event) => setDate(event.target.value)} className="field mt-1.5" />
          </div>
          <button type="submit" className="btn btn-dark btn-sm" disabled={api.state === "saving"}>{all.add}</button>
        </form>
      ) : null}

      {rows.length === 0 ? <p className={cn(cardCls, "px-6 py-14 text-sm text-muted")}>{t.empty}</p> : (
        <ul className="space-y-4">
          {rows.map(({ record, next }) => {
            const phone = (record.patient_phone ?? "").replace(/\D/g, "");
            return (
              <li key={record.id} className={cn(cardCls, "p-5 sm:p-6")}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-[1.35rem] leading-tight tracking-[-0.035em]"><bdi>{record.patient_name}</bdi></h2>
                    <p className="mt-1 text-xs text-muted">{t.opDate}: {formatDate(record.data.operation_date, lang)}{record.doctor_name ? <> · <bdi>{record.doctor_name}</bdi></> : null}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {next ? (
                      <span className={cn("rounded-full border px-3 py-1 text-xs", TONE[next.status])}>{t[next.status]} · {t.points[next.key]} · {formatDate(next.date, lang)}</span>
                    ) : <span className="rounded-full border border-sage/25 bg-sage/10 px-3 py-1 text-xs text-sage">{t.finished}</span>}
                    {next && phone ? (
                      <a href={`https://wa.me/${phone}?text=${encodeURIComponent(t.message(record.patient_name ?? "", t.points[next.key]))}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm"><MessageCircle size={14} />{t.whatsapp}</a>
                    ) : null}
                    <button type="button" aria-label={`${all.remove}: ${record.patient_name}`} onClick={() => { if (window.confirm(all.removeAsk)) api.remove(record); }} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-danger"><Trash2 size={14} /></button>
                  </div>
                </div>
                <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  {CHECKPOINTS.map((point) => {
                    const done = record.data.done[point.key];
                    const due = addDaysISO(record.data.operation_date, point.days);
                    return (
                      <li key={point.key}>
                        <button
                          type="button"
                          aria-pressed={Boolean(done)}
                          title={done ? t.undo : t.markDone}
                          onClick={() => {
                            const rest = { ...record.data.done };
                            if (done) delete rest[point.key];
                            else rest[point.key] = today;
                            api.update(record, { done: rest });
                          }}
                          className={cn("w-full rounded-[6px] border p-3 text-start transition-colors", done ? "border-sage/40 bg-sage/10" : due < today ? "border-clay/40 hover:bg-clay/5" : "border-line hover:border-ink/40")}
                        >
                          <span className="flex items-center justify-between text-sm">{t.points[point.key]}{done ? <Check size={14} className="text-sage" /> : null}</span>
                          <span className="mt-1 block text-xs text-muted">{formatDate(done ?? due, lang)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {record.data.notes ? <p className="mt-4 text-sm text-muted">{record.data.notes}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
