"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, Plus, Search, X } from "lucide-react";
import {
  EmptyRow,
  EmptyState,
  FormField,
  Notice,
  TableWrap,
  Td,
  Th,
  readError,
  type NoticeState,
} from "@/components/admin/ui";
import { formatDate, formatNumber } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { NORWOOD_STAGES, type AppointmentRow, type Patient } from "@/types/clinic";

interface Props {
  d: Dictionary;
  lang: Lang;
  patients: Patient[];
  /** Used for the planned graft range and the last visit badge. */
  appointments: AppointmentRow[];
  reload: () => Promise<void>;
  /** When set, that patient's medical file opens automatically. */
  focusPatientId?: string | null;
}

interface PatientPlan {
  min: number;
  max: number;
  lastDate: string | null;
}

interface PatientForm {
  full_name: string;
  phone: string;
  email: string;
  age: string;
  norwood_stage: string;
  donor_density: string;
  allergies: string;
  chronic_conditions: string;
  surgeon_notes: string;
}

const EMPTY_FORM: PatientForm = {
  full_name: "",
  phone: "",
  email: "",
  age: "",
  norwood_stage: "NW3",
  donor_density: "",
  allergies: "",
  chronic_conditions: "",
  surgeon_notes: "",
};

const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;

export function PatientsTab({ d, lang, patients, appointments, reload, focusPatientId = null }: Props) {
  const t = d.admin.patients;
  const c = d.admin.common;
  const f = t.form;

  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [form, setForm] = useState<PatientForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const handledFocusRef = useRef<string | null>(null);

  const plans = useMemo(() => {
    const map = new Map<string, PatientPlan>();
    for (const item of appointments) {
      if (item.status === "cancelled") continue;
      const current = map.get(item.patient_id);
      const lastDate = !current?.lastDate || item.appointment_date > current.lastDate ? item.appointment_date : current.lastDate;
      map.set(item.patient_id, {
        min: Math.max(current?.min ?? 0, item.estimated_min_grafts),
        max: Math.max(current?.max ?? 0, item.estimated_max_grafts),
        lastDate,
      });
    }
    return map;
  }, [appointments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((patient) => {
      if (stageFilter && patient.norwood_stage !== stageFilter) return false;
      if (!q) return true;
      return [patient.full_name, patient.phone, patient.email ?? "", patient.norwood_stage]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [patients, query, stageFilter]);

  // Scroll to the form when it opens for editing.
  useEffect(() => {
    if (showForm) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [showForm, editingId]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setNotice(null);
    setShowForm(true);
  }

  function openEdit(patient: Patient) {
    setEditingId(patient.id);
    setForm({
      full_name: patient.full_name,
      phone: patient.phone,
      email: patient.email ?? "",
      age: patient.age === null ? "" : String(patient.age),
      norwood_stage: patient.norwood_stage,
      donor_density: patient.donor_density ?? "",
      allergies: patient.allergies ?? "",
      chronic_conditions: patient.chronic_conditions ?? "",
      surgeon_notes: patient.surgeon_notes ?? "",
    });
    setErrors({});
    setNotice(null);
    setShowForm(true);
  }

  // Arriving from an appointment row: open that patient's file once.
  useEffect(() => {
    if (!focusPatientId || handledFocusRef.current === focusPatientId) return;
    const patient = patients.find((item) => item.id === focusPatientId);
    if (!patient) return;
    handledFocusRef.current = focusPatientId;
    openEdit(patient);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusPatientId, patients]);

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
  }

  function update(key: keyof PatientForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = c.error;
    if (!PHONE_RE.test(form.phone.trim())) next.phone = c.error;
    if (form.age.trim() && (!Number.isInteger(Number(form.age)) || Number(form.age) < 16 || Number(form.age) > 100)) {
      next.age = c.error;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      age: form.age.trim() ? Number(form.age) : null,
      norwood_stage: form.norwood_stage,
      donor_density: form.donor_density.trim() || null,
      allergies: form.allergies.trim() || null,
      chronic_conditions: form.chronic_conditions.trim() || null,
      surgeon_notes: form.surgeon_notes.trim() || null,
    };

    setSaving(true);
    try {
      const res = await fetch("/api/patients", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: t.savedOk });
        closeForm();
        await reload();
      } else {
        setNotice({ tone: "error", text: await readError(res, c.error) });
      }
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-end gap-4 border border-line bg-surface p-4 sm:p-5">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor="pt-search" className="sr-only">
            {c.search}
          </label>
          <Search
            size={15}
            strokeWidth={1.6}
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            id="pt-search"
            className="field ps-9"
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <FormField label={t.filterNorwood} htmlFor="pt-filter-norwood" className="w-full sm:w-48">
          <select
            id="pt-filter-norwood"
            className="field"
            value={stageFilter}
            onChange={(event) => setStageFilter(event.target.value)}
          >
            <option value="">{c.all}</option>
            {NORWOOD_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </FormField>
        <span className="font-en pb-3 text-xs text-muted">
          {formatNumber(filtered.length)} / {formatNumber(patients.length)}
        </span>
        <button type="button" className="btn btn-primary ms-auto" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.6} />
          {t.addTitle}
        </button>
      </div>

      <Notice notice={notice} />

      {/* Create / edit medical record */}
      {showForm ? (
        <form ref={formRef} onSubmit={save} className="scroll-mt-24 border border-line bg-surface">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="text-base font-medium">{editingId ? t.editTitle : t.addTitle}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={closeForm} aria-label={c.close}>
              <X size={15} strokeWidth={1.6} />
            </button>
          </header>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            <FormField label={f.full_name} htmlFor="pt-name" error={errors.full_name}>
              <input
                id="pt-name"
                className="field"
                value={form.full_name}
                onChange={(event) => update("full_name", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.phone} htmlFor="pt-phone" error={errors.phone}>
              <input
                id="pt-phone"
                type="tel"
                dir="ltr"
                className="field text-start"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="+9665XXXXXXXX"
                required
              />
            </FormField>

            <FormField label={f.email} htmlFor="pt-email">
              <input
                id="pt-email"
                type="email"
                dir="ltr"
                className="field text-start"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />
            </FormField>

            <FormField label={f.age} htmlFor="pt-age" error={errors.age}>
              <input
                id="pt-age"
                type="number"
                min={16}
                max={100}
                className="field"
                value={form.age}
                onChange={(event) => update("age", event.target.value)}
              />
            </FormField>

            <FormField label={f.norwood_stage} htmlFor="pt-norwood">
              <select
                id="pt-norwood"
                className="field"
                value={form.norwood_stage}
                onChange={(event) => update("norwood_stage", event.target.value)}
              >
                {NORWOOD_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={f.donor_density} htmlFor="pt-donor">
              <input
                id="pt-donor"
                className="field"
                placeholder={f.donorPlaceholder}
                value={form.donor_density}
                onChange={(event) => update("donor_density", event.target.value)}
              />
            </FormField>

            <FormField label={f.allergies} htmlFor="pt-allergies">
              <input
                id="pt-allergies"
                className="field"
                value={form.allergies}
                onChange={(event) => update("allergies", event.target.value)}
              />
            </FormField>

            <FormField label={f.chronic_conditions} htmlFor="pt-conditions">
              <input
                id="pt-conditions"
                className="field"
                value={form.chronic_conditions}
                onChange={(event) => update("chronic_conditions", event.target.value)}
              />
            </FormField>

            <FormField label={f.surgeon_notes} htmlFor="pt-notes" className="sm:col-span-2 xl:col-span-3">
              <textarea
                id="pt-notes"
                className="field"
                rows={3}
                value={form.surgeon_notes}
                onChange={(event) => update("surgeon_notes", event.target.value)}
              />
            </FormField>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4 sm:px-6">
            <button type="button" className="btn btn-ghost" onClick={closeForm}>
              {t.cancelEdit}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : null}
              {saving ? c.saving : c.save}
            </button>
          </footer>
        </form>
      ) : null}

      {patients.length === 0 ? (
        <EmptyState
          title={d.admin.diagnostics.noneTitle}
          body={d.admin.diagnostics.noneBody}
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={15} strokeWidth={1.6} />
              {t.addTitle}
            </button>
          }
        />
      ) : (
      <div>
        <p className="mb-3 text-xs text-muted">
          {formatNumber(filtered.length)} {t.countLabel}
        </p>
        <TableWrap minWidth="min-w-[1080px]">
          <thead>
            <tr>
              <Th>{t.table.name}</Th>
              <Th>{t.table.phone}</Th>
              <Th>{t.table.age}</Th>
              <Th>{t.table.norwood}</Th>
              <Th>{t.graftsPlanned}</Th>
              <Th>{t.table.donor}</Th>
              <Th>{t.table.allergies}</Th>
              <Th className="text-end">{t.table.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={8} text={c.empty} />
            ) : (
              filtered.map((patient) => (
                <tr key={patient.id} className="transition-colors hover:bg-wash">
                  <Td>
                    <span className="block font-medium">{patient.full_name}</span>
                    {patient.email ? (
                      <span className="font-en mt-0.5 block text-xs text-muted" dir="ltr">
                        {patient.email}
                      </span>
                    ) : null}
                    {patient.surgeon_notes ? (
                      <span className="mt-1.5 line-clamp-2 block max-w-72 text-xs leading-5 text-muted">
                        {patient.surgeon_notes}
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    <span className="font-en whitespace-nowrap" dir="ltr">
                      {patient.phone}
                    </span>
                  </Td>
                  <Td>
                    <span className="font-en">{patient.age ?? "—"}</span>
                  </Td>
                  <Td>
                    <span className="chip chip-dot border-ink">{patient.norwood_stage}</span>
                  </Td>
                  <Td>
                    {(() => {
                      const plan = plans.get(patient.id);
                      if (!plan || (plan.min === 0 && plan.max === 0)) {
                        return <span className="text-muted">{d.admin.common.shed}</span>;
                      }
                      return (
                        <span className="block">
                          <span className="font-en whitespace-nowrap">
                            {formatNumber(plan.min)} – {formatNumber(plan.max)}
                          </span>
                          {plan.lastDate ? (
                            <span className="mt-1 block whitespace-nowrap text-xs text-muted">
                              {t.lastVisit} · {formatDate(plan.lastDate, lang)}
                            </span>
                          ) : null}
                        </span>
                      );
                    })()}
                  </Td>
                  <Td>
                    {patient.donor_density ? (
                      <span className="text-xs leading-5">{patient.donor_density}</span>
                    ) : (
                      <span className="text-muted">{d.admin.common.shed}</span>
                    )}
                  </Td>
                  <Td>{patient.allergies ?? "—"}</Td>
                  <Td>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => openEdit(patient)}
                      >
                        {t.edit}
                      </button>
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </div>
      )}
    </div>
  );
}
