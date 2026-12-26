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
import { formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { TECHNIQUES, type HairPackage, type Technique } from "@/types/clinic";

interface Props {
  d: Dictionary;
  lang: Lang;
  packages: HairPackage[];
  reload: () => Promise<void>;
}

interface PackageForm {
  name: string;
  slug: string;
  technique: Technique;
  minGrafts: string;
  maxGrafts: string;
  durationLabel: string;
  priceUsd: string;
  description: string;
  isActive: boolean;
}

const EMPTY_FORM: PackageForm = {
  name: "",
  slug: "",
  technique: "DHI Sapphire",
  minGrafts: "1200",
  maxGrafts: "2500",
  durationLabel: "",
  priceUsd: "",
  description: "",
  isActive: true,
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function PackagesTab({ d, packages, reload }: Props) {
  const t = d.admin.packages;
  const c = d.admin.common;
  const f = t.form;

  const [form, setForm] = useState<PackageForm>(EMPTY_FORM);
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

  function openEdit(pkg: HairPackage) {
    setEditingId(pkg.id);
    setForm({
      name: pkg.name,
      slug: pkg.slug,
      technique: pkg.technique,
      minGrafts: String(pkg.min_grafts),
      maxGrafts: String(pkg.max_grafts),
      durationLabel: pkg.duration_label,
      priceUsd: String(pkg.price_usd),
      description: pkg.description,
      isActive: pkg.is_active,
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

  function update<K extends keyof PackageForm>(key: K, value: PackageForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  }

  function changeTechnique(technique: Technique) {
    setForm((prev) => {
      if (technique === "PRP Boost") return { ...prev, technique, minGrafts: "0", maxGrafts: "0" };
      if (prev.minGrafts === "0" && prev.maxGrafts === "0") {
        return { ...prev, technique, minGrafts: "1200", maxGrafts: "2500" };
      }
      return { ...prev, technique };
    });
  }

  function toPayload(source: PackageForm) {
    return {
      name: source.name.trim(),
      slug: source.slug.trim().toLowerCase(),
      technique: source.technique,
      min_grafts: Number(source.minGrafts),
      max_grafts: Number(source.maxGrafts),
      duration_label: source.durationLabel.trim(),
      price_usd: Number(source.priceUsd),
      description: source.description.trim(),
      is_active: source.isActive,
    };
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = c.error;
    if (!SLUG_RE.test(form.slug.trim().toLowerCase())) next.slug = c.error;
    if (form.durationLabel.trim().length < 1) next.durationLabel = c.error;
    const minGrafts = Number(form.minGrafts);
    const maxGrafts = Number(form.maxGrafts);
    const price = Number(form.priceUsd);
    if (!Number.isInteger(minGrafts) || minGrafts < 0) next.minGrafts = c.error;
    if (!Number.isInteger(maxGrafts) || maxGrafts < 0) next.maxGrafts = c.error;
    if (form.priceUsd.trim() === "" || !Number.isFinite(price) || price < 0) next.priceUsd = c.error;
    if (form.technique === "PRP Boost") {
      if (minGrafts !== 0 || maxGrafts !== 0) next.maxGrafts = f.prpHint;
    } else if (maxGrafts < minGrafts || maxGrafts === 0) {
      next.maxGrafts = c.error;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...toPayload(form) } : toPayload(form)),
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

  async function toggleActive(pkg: HairPackage) {
    setBusyId(pkg.id);
    setNotice(null);
    try {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pkg.id,
          slug: pkg.slug,
          name: pkg.name,
          technique: pkg.technique,
          min_grafts: pkg.min_grafts,
          max_grafts: pkg.max_grafts,
          duration_label: pkg.duration_label,
          price_usd: pkg.price_usd,
          description: pkg.description,
          is_active: !pkg.is_active,
        }),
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
          {formatNumber(packages.length)} {t.countLabel}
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

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-4">
            <FormField label={f.name} htmlFor="pk-name" error={errors.name}>
              <input
                id="pk-name"
                className="field"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.slug} htmlFor="pk-slug" error={errors.slug}>
              <input
                id="pk-slug"
                dir="ltr"
                className="field text-start"
                value={form.slug}
                onChange={(event) => update("slug", event.target.value)}
                placeholder="dhi-sapphire"
                required
              />
            </FormField>

            <FormField label={f.technique} htmlFor="pk-technique">
              <select
                id="pk-technique"
                className="field"
                value={form.technique}
                onChange={(event) => changeTechnique(event.target.value as Technique)}
              >
                {TECHNIQUES.map((technique) => (
                  <option key={technique} value={technique}>
                    {technique}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={f.price_usd} htmlFor="pk-price" error={errors.priceUsd}>
              <input
                id="pk-price"
                type="number"
                min={0}
                step="0.01"
                className="field"
                value={form.priceUsd}
                onChange={(event) => update("priceUsd", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.min_grafts} htmlFor="pk-min" error={errors.minGrafts}>
              <input
                id="pk-min"
                type="number"
                min={0}
                className="field"
                value={form.minGrafts}
                disabled={form.technique === "PRP Boost"}
                onChange={(event) => update("minGrafts", event.target.value)}
              />
            </FormField>

            <FormField label={f.max_grafts} htmlFor="pk-max" error={errors.maxGrafts}>
              <input
                id="pk-max"
                type="number"
                min={0}
                className="field"
                value={form.maxGrafts}
                disabled={form.technique === "PRP Boost"}
                onChange={(event) => update("maxGrafts", event.target.value)}
              />
            </FormField>

            <FormField label={f.duration_label} htmlFor="pk-duration" error={errors.durationLabel} className="sm:col-span-2">
              <input
                id="pk-duration"
                className="field"
                value={form.durationLabel}
                onChange={(event) => update("durationLabel", event.target.value)}
                required
              />
            </FormField>

            <FormField label={f.description} htmlFor="pk-description" className="sm:col-span-2 xl:col-span-4">
              <textarea
                id="pk-description"
                className="field"
                rows={3}
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
              />
            </FormField>

            <div className="flex items-end pb-2 sm:col-span-2 xl:col-span-4">
              <label htmlFor="pk-active" className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  id="pk-active"
                  type="checkbox"
                  className="h-4 w-4 accent-current"
                  checked={form.isActive}
                  onChange={(event) => update("isActive", event.target.checked)}
                />
                {f.is_active}
                <span className="text-xs text-muted">— {f.prpHint}</span>
              </label>
            </div>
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

      {packages.length === 0 ? (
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
              <Th>{t.table.technique}</Th>
              <Th>{t.table.grafts}</Th>
              <Th>{t.table.duration}</Th>
              <Th>{t.table.price}</Th>
              <Th>{t.table.status}</Th>
              <Th className="text-end">{t.table.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {packages.length === 0 ? (
              <EmptyRow colSpan={7} text={c.empty} />
            ) : (
              packages.map((pkg) => {
                const isPrp = pkg.technique === "PRP Boost";
                const busy = busyId === pkg.id;
                return (
                  <tr key={pkg.id} className="transition-colors hover:bg-wash">
                    <Td>
                      <span className="font-en block font-medium">{pkg.name}</span>
                      <span className="font-en mt-0.5 block text-xs text-muted" dir="ltr">
                        {pkg.slug}
                      </span>
                    </Td>
                    <Td>
                      <span className="label-en">{pkg.technique}</span>
                    </Td>
                    <Td>
                      <span className="font-en whitespace-nowrap" dir="ltr">
                        {isPrp
                          ? c.shed
                          : `${formatNumber(pkg.min_grafts)} – ${formatNumber(pkg.max_grafts)}`}
                      </span>
                    </Td>
                    <Td>{pkg.duration_label}</Td>
                    <Td>
                      <span className="font-en whitespace-nowrap font-medium">{formatUsd(pkg.price_usd)}</span>
                      {isPrp ? <span className="mt-0.5 block text-xs text-muted">{t.perSession}</span> : null}
                    </Td>
                    <Td>
                      <span
                        className={`chip chip-dot ${
                          pkg.is_active ? "border-success/50 text-success" : "border-line text-muted"
                        }`}
                      >
                        {pkg.is_active ? d.admin.doctors.active : t.inactive}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(pkg)}>
                          {c.edit}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-muted hover:text-ink"
                          disabled={busy}
                          onClick={() => void toggleActive(pkg)}
                        >
                          {pkg.is_active ? t.inactive : d.admin.doctors.active}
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
