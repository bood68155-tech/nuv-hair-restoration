"use client";

import { useState } from "react";
import { Check, MessageCircle, Plus, Trash2 } from "lucide-react";
import { NumberField, PatientSelect, ToolHeader, cardCls, type ToolProps } from "@/components/admin/toolsUi";
import { DateInput } from "@/components/DateInput";
import { Ltr } from "@/components/Ltr";
import { PAYMENT_METHODS, accountTotals, type ClinicRecord, type RecordData } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { addDaysISO, formatDate, formatUsd } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import { toolsCopy } from "@/lib/toolsCopy";

type Account = RecordData["account"];
type Row = Account["rows"][number];
type Method = NonNullable<Row["method"]>;

const cents = (value: number) => Math.round(value * 100) / 100;

/** Deposit first, then equal monthly payments. The last one takes what rounding leaves. */
function buildRows(total: number, deposit: number, parts: number, first: string): Row[] {
  const rows: Row[] = [];
  if (deposit > 0) rows.push({ id: "deposit", kind: "deposit", amount: deposit, due: first, paid_on: null, method: null });
  const rest = cents(total - deposit);
  const each = parts > 0 ? Math.floor(rest / parts) : 0;
  for (let index = 0; index < parts && rest > 0; index += 1) {
    rows.push({ id: `p${index + 1}`, kind: "instalment", amount: index === parts - 1 ? cents(rest - each * (parts - 1)) : each, due: addDaysISO(first, 30 * (index + 1)), paid_on: null, method: null });
  }
  return rows;
}

/** Deposits and payments per patient, the late ones first. */
export function AccountsTab({ lang, today, doctor, patients, tools, api }: ToolProps) {
  const all = toolsCopy[lang];
  const t = growthCopy[lang].accounts;
  const [adding, setAdding] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [draft, setDraft] = useState({ title: "FUE Micro", total: 6900, deposit: 1000, parts: 2, first: today });
  const [method, setMethod] = useState<Method>("cash");
  const tooMuch = draft.deposit > draft.total;

  const accounts = tools.account
    .map((record) => ({ record, totals: accountTotals(record.data, today) }))
    .sort((a, b) => b.totals.late.length - a.totals.late.length || (a.totals.next?.due ?? "9999").localeCompare(b.totals.next?.due ?? "9999"));
  const sum = (pick: (item: (typeof accounts)[number]) => number) => accounts.reduce((value, item) => value + pick(item), 0);
  const lateAccounts = accounts.filter((item) => item.totals.late.length > 0);

  async function add() {
    if (tooMuch) return;
    const id = await api.create("account", { title: draft.title, total: draft.total, rows: buildRows(draft.total, draft.deposit, draft.parts, draft.first) }, patientId, doctor?.id ?? null);
    if (!id) return;
    setAdding(false);
    setPatientId("");
  }

  const setRow = (record: ClinicRecord<"account">, id: string, patch: Partial<Row>) =>
    api.update(record, { rows: record.data.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) });

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.accounts} lead={t.lead} state={api.state} action={
        <button type="button" className="btn btn-dark btn-sm" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={14} />{t.add}</button>
      } />
      {adding ? (
        <form className={cn(cardCls, "mb-6 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3")} onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <PatientSelect id="acc-patient" lang={lang} patients={patients} value={patientId} onChange={setPatientId} />
          <label className="text-xs text-muted">{t.title}<input required minLength={2} maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="field mt-1.5" /></label>
          <NumberField id="acc-total" label={t.total} max={1_000_000} value={draft.total} onChange={(total) => setDraft({ ...draft, total })} />
          <NumberField id="acc-deposit" label={t.deposit} max={1_000_000} value={draft.deposit} onChange={(deposit) => setDraft({ ...draft, deposit })} />
          <NumberField id="acc-parts" label={t.parts} max={12} value={draft.parts} onChange={(parts) => setDraft({ ...draft, parts: Math.round(parts) })} />
          <div>
            <label htmlFor="acc-first" className="block text-xs text-muted">{t.first}</label>
            <div className="mt-1.5"><DateInput id="acc-first" required className="field" value={draft.first} onChange={(event) => setDraft({ ...draft, first: event.target.value })} /></div>
          </div>
          {tooMuch ? <p role="alert" className="text-sm text-danger sm:col-span-2 xl:col-span-3">{t.tooMuch}</p> : null}
          <button type="submit" className="btn btn-dark btn-sm justify-self-start" disabled={api.state === "saving" || tooMuch}>{all.add}</button>
        </form>
      ) : null}

      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          { label: t.left, value: sum((item) => item.totals.left), dark: true },
          { label: t.collected, value: sum((item) => item.totals.paid) },
          { label: t.late, value: sum((item) => item.totals.late.reduce((value, row) => value + row.amount, 0)), note: lateAccounts.length ? t.lateNote(lateAccounts.length) : "", alert: lateAccounts.length > 0 },
        ].map((item) => (
          <div key={item.label} className={cn("rounded-[6px] border p-4 last:col-span-2 sm:p-5 md:last:col-span-1", item.dark ? "border-ink bg-ink text-cream" : item.alert ? "border-warning/40 bg-warning/5" : "border-line bg-ivory")}>
            <dt className={cn("flex justify-between gap-2 text-xs", item.dark ? "text-cream/70" : "text-muted")}>{item.label}{item.note ? <span>{item.note}</span> : null}</dt>
            <dd className={cn("mt-3 text-[1.7rem] leading-none tracking-[-0.045em] tabular-nums", item.alert && "text-warning")}><Ltr>{formatUsd(item.value)}</Ltr></dd>
          </div>
        ))}
      </dl>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{t.note}</p>
        <label className="flex items-center gap-2 text-xs text-muted">
          {t.method}
          <select value={method} onChange={(event) => setMethod(event.target.value as Method)} className="field !w-auto !py-2 !text-xs">{PAYMENT_METHODS.map((item) => <option key={item} value={item}>{t.methods[item]}</option>)}</select>
        </label>
      </div>

      {accounts.length === 0 ? <p className={cn(cardCls, "px-6 py-14 text-sm text-muted")}>{t.empty}</p> : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {accounts.map(({ record, totals }) => {
            const phone = (record.patient_phone ?? "").replace(/\D/g, "");
            const late = totals.late[0];
            const percent = record.data.total > 0 ? Math.min(100, (totals.paid / record.data.total) * 100) : 0;
            return (
              <li key={record.id} className={cn(cardCls, "p-5 sm:p-6")}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-[1.35rem] leading-tight tracking-[-0.035em]"><bdi>{record.patient_name}</bdi></h2>
                    <p className="mt-1 text-xs text-muted"><bdi>{record.data.title}</bdi>{record.doctor_name ? <> · <bdi>{record.doctor_name}</bdi></> : null}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {late && phone ? <a href={`https://wa.me/${phone}?text=${encodeURIComponent(t.message(record.patient_name ?? "", formatUsd(late.amount), formatDate(late.due, lang)))}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm"><MessageCircle size={14} />{t.remind}</a> : null}
                    <button type="button" aria-label={`${all.remove}: ${record.patient_name}`} onClick={() => { if (window.confirm(all.removeAsk)) api.remove(record); }} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-danger"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div role="progressbar" aria-label={t.collected} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="mt-5 h-2 overflow-hidden rounded-full bg-sand-deep/60"><div className="h-full rounded-full bg-sage transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
                <p className="mt-2 flex justify-between gap-3 text-xs text-muted">
                  <span><Ltr>{formatUsd(totals.paid)}</Ltr> {t.of} <Ltr>{formatUsd(record.data.total)}</Ltr></span>
                  {totals.left === 0 ? <span className="text-sage">{t.settled}</span> : <span>{t.left}: <Ltr>{formatUsd(totals.left)}</Ltr></span>}
                </p>
                <ol className="mt-4 divide-y divide-line border-t border-line">
                  {[...record.data.rows].sort((a, b) => a.due.localeCompare(b.due)).map((row) => {
                    const isLate = !row.paid_on && row.due < today;
                    return (
                      <li key={row.id} className="flex items-center gap-3 py-3 text-sm">
                        <span className="min-w-0 flex-1">
                          {t.kinds[row.kind]} · <Ltr className="tabular-nums">{formatUsd(row.amount)}</Ltr>
                          <span className={cn("mt-0.5 block text-xs", isLate ? "text-danger" : "text-muted")}>
                            {row.paid_on ? `${t.paid} ${formatDate(row.paid_on, lang)}${row.method ? ` · ${t.methods[row.method]}` : ""}` : `${isLate ? t.late : t.due} · ${formatDate(row.due, lang)}`}
                          </span>
                        </span>
                        {row.paid_on ? (
                          <button type="button" onClick={() => setRow(record, row.id, { paid_on: null, method: null })} className="inline-flex min-h-9 items-center gap-1.5 text-xs text-muted hover:text-ink"><Check size={14} className="text-sage" />{t.undo}</button>
                        ) : (
                          <button type="button" onClick={() => setRow(record, row.id, { paid_on: today, method })} className="btn btn-outline btn-sm">{t.markPaid}</button>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {totals.unplanned > 0 && record.data.rows.length < 24 ? (
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                    <span><bdi>{t.unplanned(formatUsd(totals.unplanned))}</bdi></span>
                    <button type="button" className="min-h-8 text-ink underline underline-offset-4" onClick={() => api.update(record, { rows: [...record.data.rows, { id: crypto.randomUUID(), kind: "instalment", amount: cents(totals.unplanned), due: addDaysISO(today, 30), paid_on: null, method: null }] })}>{t.plan}</button>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
