"use client";

import { useState, type ReactNode } from "react";
import { toolsCopy } from "@/lib/toolsCopy";
import { CHECKPOINTS, type ClinicRecord, type ClinicTools, type RecordData, type RecordKind } from "@/lib/clinicRecords";
import { addDaysISO } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { Doctor, Patient } from "@/types/clinic";

export interface ToolProps {
  lang: Lang;
  today: string;
  doctor: Doctor | null;
  patients: Patient[];
  tools: ClinicTools;
  api: ToolsApi;
}

export interface ToolsApi {
  create: <K extends RecordKind>(kind: K, data: RecordData[K], patientId: string | null, doctorId: string | null) => Promise<string | null>;
  update: <K extends RecordKind>(record: ClinicRecord<K>, patch: Partial<RecordData[K]>, delayed?: boolean) => void;
  adjust: (record: ClinicRecord<"stock">, delta: number) => void;
  remove: (record: ClinicRecord) => void;
  state: "idle" | "saving" | "saved" | "error";
}

export const cardCls = "rounded-[6px] border border-line bg-ivory";

export function ToolHeader({ title, lead, lang, state, action }: { title: string; lead: string; lang: Lang; state: ToolsApi["state"]; action?: ReactNode }) {
  const t = toolsCopy[lang];
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2.1rem] leading-[1] tracking-[-0.045em] sm:text-[2.7rem]">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-[1.7] text-muted">{lead}</p>
      </div>
      <div className="flex items-center gap-4">
        <span role="status" className={state === "error" ? "text-xs text-danger" : "text-xs text-muted"}>
          {state === "saving" ? t.saving : state === "saved" ? t.saved : state === "error" ? t.error : ""}
        </span>
        {action}
      </div>
    </div>
  );
}

export function NumberField({ label, value, onChange, max = 20000, step = 1, id }: { label: string; value: number; onChange: (value: number) => void; max?: number; step?: number; id: string }) {
  // Keep what is being typed, so clearing the box does not snap back to 0.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-muted">{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        dir="ltr"
        min={0}
        max={max}
        step={step}
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = Number(event.target.value);
          if (event.target.value !== "" && Number.isFinite(next)) onChange(Math.min(max, Math.max(0, next)));
        }}
        onBlur={() => setDraft(null)}
        className="field mt-1.5 text-start"
      />
    </div>
  );
}

export function PatientSelect({ id, lang, patients, value, onChange }: { id: string; lang: Lang; patients: Patient[]; value: string; onChange: (id: string) => void }) {
  const t = toolsCopy[lang];
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-muted">{t.patient}</label>
      <select id={id} required value={value} onChange={(event) => onChange(event.target.value)} className="field mt-1.5">
        <option value="">{t.choosePatient}</option>
        {patients.map((patient) => (
          <option key={patient.id} value={patient.id}>{patient.full_name} · {patient.norwood_stage}</option>
        ))}
      </select>
    </div>
  );
}

/** First checkpoint still open for a patient, and how urgent it is. */
export function nextCheckpoint(data: RecordData["followup"], today: string) {
  const point = CHECKPOINTS.find((item) => !data.done[item.key]);
  if (!point) return null;
  const date = addDaysISO(data.operation_date, point.days);
  const status: "late" | "due" | "next" = date < today ? "late" : date <= addDaysISO(today, 7) ? "due" : "next";
  return { key: point.key, date, status };
}

export const isLow = (data: RecordData["stock"]) => data.quantity <= data.reorder_at;
