"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, Plus, X } from "lucide-react";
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
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { isDemoDoctor, localizeDoctor } from "@/lib/demoTeam";
import { toolsCopy } from "@/lib/toolsCopy";
import { formatNumber } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import type { Doctor } from "@/types/clinic";

interface Props {
  d: Dictionary;
  lang: Lang;
  doctors: Doctor[];
  reload: () => Promise<void>;
}

interface DoctorForm {
  full_name: string;
  specialty: string;
  years_experience: string;
  license_number: string;
  certifications: string;
  bio: string;
  avatar_url: string;
  is_active: boolean;
}

const EMPTY_FORM: DoctorForm = {
  full_name: "",
  specialty: "",
  years_experience: "5",
  license_number: "",
  certifications: "",
  bio: "",
  avatar_url: "",
  is_active: true,
};

function splitCertifications(value: string): string[] {
  return value
    .split(/[,،]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function DoctorsTab({ d, lang, doctors, reload }: Props) {
  const t = d.admin.doctors;
  const c = d.admin.common;
  const f = t.form;

  const [form, setForm] = useState<DoctorForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);
  const formRef = useRef<HTMLFormElement>(null);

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

  function openEdit(doctor: Doctor) {
    setEditingId(doctor.id);
    setForm({
      full_name: doctor.full_name,
      specialty: doctor.specialty,
      years_experience: String(doctor.years_experience),
      license_number: doctor.license_number,
      certifications: (doctor.certifications ?? []).join("، "),
      bio: doctor.bio ?? "",
      avatar_url: doctor.avatar_url ?? "",
      is_active: doctor.is_active,
    });
    setErrors({});
    setNotice(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
  }

  function update<K extends keyof DoctorForm>(key: K, value: DoctorForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = c.error;
    if (form.specialty.trim().length < 2) next.specialty = c.error;
    if (form.license_number.trim().length < 3) next.license_number = c.error;
    const years = Number(form.years_experience);
    if (!Number.isInteger(years) || years < 0 || years > 70) next.years_experience = c.error;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const payload = {
      full_name: form.full_name.trim(),
      specialty: form.specialty.trim(),
      years_experience: years,
      license_number: form.license_number.trim(),
      certifications: splitCertifications(form.certifications),
      bio: form.bio.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const res = await fetch("/api/doctors", {
        method: "POST",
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

  async function toggleActive(doctor: Doctor) {
    setBusyId(doctor.id);
    setNotice(null);
    try {
      const res = await fetch("/api/doctors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: doctor.id, is_active: !doctor.is_active }),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: t.savedOk });
        await reload();
      } else {
        setNotice({ tone: "error", text: await readError(res, c.error) });
      }
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-line bg-surface p-4 sm:p-5">
        <p className="text-xs text-muted">
          {formatNumber(doctors.length)} {t.countLabel} · {formatNumber(doctors.filter((doc) => doc.is_active).length)}{" "}
          {t.active}
          {doctors.some(isDemoDoctor) ? <> · {toolsCopy[lang].demoTeam}</> : null}
        </p>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.6} />
          {t.addTitle}
        </button>
      </div>

      <Notice notice={notice} />

      {showForm ? (
        <form ref={formRef} onSubmit={save} className="scroll-mt-24 border border-line bg-surface">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="text-base font-medium">{editingId ? t.editTitle : t.addTitle}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={closeForm} aria-label={c.close}>
              <X size={15} strokeWidth={1.6} />
            </button>
          </header>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            <FormField label={f.full_name} htmlFor="dr-name" error={errors.full_name}>
              <input
                id="dr-name"
                className="field"
                value={form.full_name}
                onChange={(event) => update("full_name", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.specialty} htmlFor="dr-specialty" error={errors.specialty}>
              <input
                id="dr-specialty"
                className="field"
                value={form.specialty}
                onChange={(event) => update("specialty", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.years_experience} htmlFor="dr-years" error={errors.years_experience}>
              <input
                id="dr-years"
                type="number"
                min={0}
                max={70}
                className="field"
                value={form.years_experience}
                onChange={(event) => update("years_experience", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.license_number} htmlFor="dr-license" error={errors.license_number}>
              <input
                id="dr-license"
                dir="ltr"
                className="field text-start"
                value={form.license_number}
                onChange={(event) => update("license_number", event.target.value)}
                placeholder="DR-2020-1234"
                required
              />
            </FormField>

            <FormField label={f.avatar_url} htmlFor="dr-avatar">
              <input
                id="dr-avatar"
                dir="ltr"
                className="field text-start"
                value={form.avatar_url}
                onChange={(event) => update("avatar_url", event.target.value)}
                placeholder="/images/doctor.jpg"
              />
            </FormField>

            <div className="flex items-end pb-2">
              <label htmlFor="dr-active" className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  id="dr-active"
                  type="checkbox"
                  className="h-4 w-4 accent-current"
                  checked={form.is_active}
                  onChange={(event) => update("is_active", event.target.checked)}
                />
                {f.is_active}
              </label>
            </div>

            <FormField label={f.certifications} htmlFor="dr-certs" className="sm:col-span-2 xl:col-span-3">
              <input
                id="dr-certs"
                className="field"
                value={form.certifications}
                onChange={(event) => update("certifications", event.target.value)}
                placeholder={f.certificationsPlaceholder}
              />
            </FormField>

            <FormField label={f.bio} htmlFor="dr-bio" className="sm:col-span-2 xl:col-span-3">
              <textarea
                id="dr-bio"
                className="field"
                rows={3}
                value={form.bio}
                onChange={(event) => update("bio", event.target.value)}
              />
            </FormField>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4 sm:px-6">
            <button type="button" className="btn btn-ghost" onClick={closeForm}>
              {c.cancel}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : null}
              {saving ? c.saving : c.save}
            </button>
          </footer>
        </form>
      ) : null}

      {doctors.length === 0 ? (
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
        <TableWrap minWidth="lg:min-w-[860px]">
          <thead>
            <tr>
              <Th>{t.table.name}</Th>
              <Th>{t.table.specialty}</Th>
              <Th>{t.table.license}</Th>
              <Th>{t.table.years}</Th>
              <Th>{t.table.certifications}</Th>
              <Th>{t.table.status}</Th>
              <Th className="text-end">{t.table.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {doctors.length === 0 ? (
              <EmptyRow colSpan={7} text={c.empty} />
            ) : (
              doctors.map((doctor) => {
                const busy = busyId === doctor.id;
                return (
                  <tr key={doctor.id} className="transition-colors hover:bg-wash">
                    <Td>
                      <span className="flex items-center gap-3">
                        <DoctorPhoto url={doctor.avatar_url} name={doctor.full_name} className="h-14 w-14" />
                        <span className="font-medium">{localizeDoctor(doctor, lang).full_name}</span>
                      </span>
                      {doctor.bio ? (
                        <span className="mt-2 line-clamp-2 block max-w-72 text-xs leading-5 text-muted">
                          {doctor.bio}
                        </span>
                      ) : null}
                    </Td>
                    <Td>{localizeDoctor(doctor, lang).specialty}</Td>
                    <Td>
                      <span className="font-en whitespace-nowrap text-xs" dir="ltr">
                        {doctor.license_number}
                      </span>
                    </Td>
                    <Td>
                      <span className="font-en whitespace-nowrap">
                        {doctor.years_experience} {t.year}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex max-w-64 flex-wrap gap-1">
                        {(doctor.certifications ?? []).slice(0, 3).map((cert) => (
                          <span key={cert} className="chip">
                            {cert}
                          </span>
                        ))}
                        {(doctor.certifications ?? []).length > 3 ? (
                          <span className="label-en px-1 py-1 text-muted">
                            +{(doctor.certifications ?? []).length - 3}
                          </span>
                        ) : null}
                      </span>
                    </Td>
                    <Td>
                      <span className={`chip chip-dot ${doctor.is_active ? "border-success/50 text-success" : "border-line text-muted"}`}>
                        {doctor.is_active ? t.active : t.inactive}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEdit(doctor)}
                        >
                          {c.edit}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-muted hover:text-ink"
                          disabled={busy}
                          onClick={() => void toggleActive(doctor)}
                        >
                          {doctor.is_active ? t.inactive : t.active}
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableWrap>
      </div>
      )}
    </div>
  );
}
