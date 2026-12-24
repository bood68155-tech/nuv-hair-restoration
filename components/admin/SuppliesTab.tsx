"use client";

import { useState } from "react";
import { Minus, Plus, Trash2, Undo2 } from "lucide-react";
import { NumberField, PatientSelect, ToolHeader, cardCls, isLow, type ToolProps } from "@/components/admin/toolsUi";
import { Ltr } from "@/components/Ltr";
import { STOCK_CATEGORIES } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { addDaysISO, formatDate, formatNumber } from "@/lib/format";
import { toolsCopy } from "@/lib/toolsCopy";

type Category = (typeof STOCK_CATEGORIES)[number];

/** Session courses per patient, and the stock that runs out. */
export function SuppliesTab({ lang, today, doctor, patients, tools, api }: ToolProps) {
  const all = toolsCopy[lang];
  const t = all.supply;
  const [view, setView] = useState<"sessions" | "stock">("sessions");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [adding, setAdding] = useState(false);
  const [course, setCourse] = useState({ patientId: "", title: "PRP Boost", total: 4 });
  const [item, setItem] = useState({ name: "", category: "tools" as Category, quantity: 10, reorder_at: 5, expires: "" });
  const lowCount = tools.stock.filter((entry) => isLow(entry.data)).length;
  const soon = addDaysISO(today, 60);
  const stock = tools.stock
    .filter((entry) => filter === "all" || entry.data.category === filter)
    .sort((a, b) => Number(isLow(b.data)) - Number(isLow(a.data)) || a.id.localeCompare(b.id));
  const courses = [...tools.course].sort((a, b) => Number(a.data.used >= a.data.total) - Number(b.data.used >= b.data.total) || a.id.localeCompare(b.id));

  async function add() {
    const id = view === "sessions"
      ? await api.create("course", { title: course.title.trim(), total: Math.max(1, Math.round(course.total)), used: 0, next_date: null }, course.patientId, doctor?.id ?? null)
      : await api.create("stock", { name_ar: item.name.trim(), name_en: item.name.trim(), category: item.category, quantity: Math.round(item.quantity), reorder_at: Math.round(item.reorder_at), expires: item.expires || null }, null, null);
    if (!id) return;
    setAdding(false);
    setCourse({ patientId: "", title: "PRP Boost", total: 4 });
    setItem({ ...item, name: "" });
  }

  const pill = (on: boolean) => cn("rounded-full border px-4 py-2 text-xs transition-colors", on ? "border-ink bg-ink text-cream" : "border-ink/25 hover:border-ink");

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.supplies} lead={t.lead} state={api.state} action={
        <button type="button" className="btn btn-dark btn-sm" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={14} />{view === "sessions" ? t.newCourse : t.newItem}</button>
      } />
      <div className="mb-6 flex flex-wrap gap-2">
        <button type="button" aria-pressed={view === "sessions"} className={pill(view === "sessions")} onClick={() => { setView("sessions"); setAdding(false); }}>{t.sessions} · {courses.length}</button>
        <button type="button" aria-pressed={view === "stock"} className={pill(view === "stock")} onClick={() => { setView("stock"); setAdding(false); }}>{t.stock}{lowCount ? ` · ${t.low} ${lowCount}` : ""}</button>
      </div>

      {adding ? (
        <form className={cn(cardCls, "mb-6 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3 xl:items-end")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
          {view === "sessions" ? (
            <>
              <PatientSelect id="course-patient" lang={lang} patients={patients} value={course.patientId} onChange={(patientId) => setCourse({ ...course, patientId })} />
              <div>
                <label htmlFor="course-title" className="block text-xs text-muted">{t.courseName}</label>
                <input id="course-title" required minLength={2} maxLength={120} value={course.title} onChange={(event) => setCourse({ ...course, title: event.target.value })} className="field mt-1.5" />
              </div>
              <NumberField id="course-total" label={t.total} value={course.total} max={30} onChange={(total) => setCourse({ ...course, total })} />
            </>
          ) : (
            <>
              <div>
                <label htmlFor="item-name" className="block text-xs text-muted">{t.name}</label>
                <input id="item-name" required maxLength={120} value={item.name} onChange={(event) => setItem({ ...item, name: event.target.value })} className="field mt-1.5" />
              </div>
              <div>
                <label htmlFor="item-category" className="block text-xs text-muted">{t.category}</label>
                <select id="item-category" value={item.category} onChange={(event) => setItem({ ...item, category: event.target.value as Category })} className="field mt-1.5">
                  {STOCK_CATEGORIES.map((key) => <option key={key} value={key}>{t.categories[key]}</option>)}
                </select>
              </div>
              <NumberField id="item-quantity" label={t.quantity} value={item.quantity} onChange={(quantity) => setItem({ ...item, quantity })} />
              <NumberField id="item-reorder" label={t.reorderAt} value={item.reorder_at} onChange={(reorder_at) => setItem({ ...item, reorder_at })} />
              <div>
                <label htmlFor="item-expires" className="block text-xs text-muted">{t.expires}</label>
                <input id="item-expires" type="date" min={today} value={item.expires} onChange={(event) => setItem({ ...item, expires: event.target.value })} className="field mt-1.5" />
              </div>
            </>
          )}
          <div><button type="submit" className="btn btn-dark btn-sm" disabled={api.state === "saving"}>{all.add}</button></div>
        </form>
      ) : null}

      {view === "sessions" ? (
        courses.length === 0 ? <p className={cn(cardCls, "px-6 py-14 text-sm text-muted")}>{t.emptyCourses}</p> : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {courses.map((record) => {
              const { total, used, title, next_date } = record.data;
              const left = total - used;
              return (
                <li key={record.id} className={cn(cardCls, "flex flex-col p-5 sm:p-6")}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[1.25rem] leading-tight tracking-[-0.03em]"><bdi>{record.patient_name}</bdi></h2>
                      <p className="mt-1 text-sm text-muted"><bdi>{title}</bdi></p>
                    </div>
                    <button type="button" aria-label={`${all.remove}: ${record.patient_name}`} onClick={() => { if (window.confirm(all.removeAsk)) api.remove(record); }} className="text-muted hover:text-danger"><Trash2 size={14} /></button>
                  </div>
                  <div aria-hidden className="mt-5 flex gap-1">
                    {Array.from({ length: total }, (_, index) => <span key={index} className={cn("h-2 flex-1 rounded-full", index < used ? "bg-sage" : "bg-sand-deep/70")} />)}
                  </div>
                  <p className="mt-3 text-sm">{left > 0 ? <><span className="tabular-nums">{left}</span> {t.left} · <span className="tabular-nums">{used}</span> {t.used}</> : t.complete}</p>
                  {left > 0 ? (
                    <div className="mt-4">
                      <label htmlFor={`next-${record.id}`} className="block text-xs text-muted">{t.nextDate}</label>
                      <input id={`next-${record.id}`} type="date" value={next_date ?? ""} onChange={(event) => api.update(record, { next_date: event.target.value || null })} className="field mt-1.5" />
                    </div>
                  ) : null}
                  <div className="mt-auto flex gap-2 pt-5">
                    <button type="button" disabled={left <= 0} onClick={() => api.update(record, { used: used + 1, ...(left === 1 ? { next_date: null } : {}) })} className="btn btn-dark btn-sm flex-1"><Plus size={14} />{t.log}</button>
                    <button type="button" aria-label={t.undo} title={t.undo} disabled={used === 0} onClick={() => api.update(record, { used: used - 1 })} className="grid h-[2.65rem] w-[2.65rem] place-items-center rounded-full border border-ink/25 disabled:opacity-35"><Undo2 size={14} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {(["all", ...STOCK_CATEGORIES] as const).map((key) => <button key={key} type="button" aria-pressed={filter === key} className={pill(filter === key)} onClick={() => setFilter(key)}>{key === "all" ? t.all : t.categories[key]}</button>)}
          </div>
          {stock.length === 0 ? <p className={cn(cardCls, "px-6 py-14 text-sm text-muted")}>{t.emptyStock}</p> : (
            <ul className={cn(cardCls, "divide-y divide-line")}>
              {stock.map((record) => {
                const { quantity, reorder_at, category, expires } = record.data;
                const name = lang === "ar" ? record.data.name_ar : record.data.name_en;
                const low = isLow(record.data);
                const expiring = expires !== null && expires <= soon;
                return (
                  <li key={record.id} className="grid gap-4 px-5 py-4 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:px-6">
                    <div>
                      <p className="text-[0.95rem]"><bdi>{name}</bdi></p>
                      <p className="mt-1 text-xs text-muted">{t.categories[category]} · {t.reorderAt} <span className="tabular-nums">{reorder_at}</span>{expires ? <> · {t.expires} {formatDate(expires, lang)}</> : null}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className={cn("rounded-full border px-2.5 py-1", low ? "border-clay/30 bg-clay/10 text-clay" : "border-sage/25 bg-sage/10 text-sage")}>{low ? t.low : t.ok}</span>
                      {expiring ? <span className="rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-warning">{t.expiring}</span> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label={`${name}: ${all.op.minus}`} disabled={quantity === 0} onClick={() => api.adjust(record, -1)} className="grid h-10 w-10 place-items-center rounded-full border border-ink/25 disabled:opacity-35"><Minus size={14} /></button>
                      <span aria-live="polite" className="w-12 text-center text-lg tabular-nums">{formatNumber(quantity)}</span>
                      <button type="button" aria-label={`${name}: ${all.op.plusOne}`} onClick={() => api.adjust(record, 1)} className="grid h-10 w-10 place-items-center rounded-full border border-ink/25"><Plus size={14} /></button>
                      <button type="button" aria-label={`${name}: ${all.op.plusTen}`} onClick={() => api.adjust(record, 10)} className="grid h-10 w-12 place-items-center rounded-full border border-ink/25 text-xs"><Ltr>+10</Ltr></button>
                      <button type="button" aria-label={`${all.remove}: ${name}`} onClick={() => { if (window.confirm(all.removeAsk)) api.remove(record); }} className="ms-1 text-muted hover:text-danger"><Trash2 size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
