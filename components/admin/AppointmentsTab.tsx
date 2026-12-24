"use client";

import { Fragment, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, Download, FileText, LoaderCircle, Plus, Search, Trash2, X } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { DateInput } from "@/components/DateInput";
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
import { formatDate, formatNumber, monthKey } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import {
  APPOINTMENT_STATUSES,
  BOOKING_SOURCES,
  SELECTABLE_ZONES,
  TIME_SLOTS,
  type AppointmentRow,
  type AppointmentStatus,
  type BookingSource,
  type ConsentDocumentRow,
  type Doctor,
  type HairPackage,
  type Patient,
  type SelectableZone,
} from "@/types/clinic";

interface Props {
  d: Dictionary;
  lang: Lang;
  /** Today's date (YYYY-MM-DD) computed on the server so SSR and client agree. */
  today: string;
  appointments: AppointmentRow[];
  doctors: Doctor[];
  patients: Patient[];
  packages: HairPackage[];
  documents: ConsentDocumentRow[];
  reload: () => Promise<void>;
  /** Jump from an appointment straight into the patient's medical file. */
  startWithForm?: boolean;
  onOpenPatient: (patientId: string) => void;
  /** Optional demo-data button shown when there are no appointments at all. */
  emptyAction?: ReactNode;
}

type GraftBucket = "" | "prp" | "small" | "medium" | "large" | "mega";

/** Bucket an appointment by its upper graft estimate (0 – 0 is a PRP session). */
function graftBucketOf(min: number, max: number): Exclude<GraftBucket, ""> {
  if (min === 0 && max === 0) return "prp";
  if (max <= 1000) return "small";
  if (max <= 2000) return "medium";
  if (max <= 3500) return "large";
  return "mega";
}

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  pending: "border-warning/50 text-warning",
  confirmed: "border-ink text-ink",
  completed: "border-success/50 text-success",
  cancelled: "border-line text-muted line-through",
};

interface CreateForm {
  patientId: string;
  doctorId: string;
  packageId: string;
  date: string;
  slot: string;
  zones: SelectableZone[];
  minGrafts: string;
  maxGrafts: string;
  source: BookingSource;
  notes: string;
}

const EMPTY_FORM: CreateForm = {
  patientId: "",
  doctorId: "",
  packageId: "",
  date: "",
  slot: "",
  zones: [],
  minGrafts: "600",
  maxGrafts: "1000",
  source: "whatsapp",
  notes: "",
};

export function AppointmentsTab({
  d,
  lang,
  today,
  appointments,
  doctors,
  patients,
  packages,
  documents,
  reload,
  onOpenPatient,
  emptyAction = null,
  startWithForm = false,
}: Props) {
  const t = d.admin.appointments;
  const c = d.admin.common;

  const [statusFilter, setStatusFilter] = useState<"" | AppointmentStatus>("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [norwoodFilter, setNorwoodFilter] = useState("");
  const [graftFilter, setGraftFilter] = useState<GraftBucket>("");
  const [query, setQuery] = useState("");
  const [exportMonth, setExportMonth] = useState(() => monthKey());
  const [showForm, setShowForm] = useState(startWithForm);
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [openFileId, setOpenFileId] = useState<string | null>(null);

  const activeDoctors = useMemo(() => doctors.filter((doc) => doc.is_active), [doctors]);
  const patientById = useMemo(() => new Map(patients.map((patient) => [patient.id, patient])), [patients]);
  const docsByPatient = useMemo(() => {
    const counts = new Map<string, number>();
    documents.forEach((doc) => counts.set(doc.patient_id, (counts.get(doc.patient_id) ?? 0) + 1));
    return counts;
  }, [documents]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return appointments.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (doctorFilter && item.doctor_id !== doctorFilter) return false;
      if (norwoodFilter && item.patient_norwood_stage !== norwoodFilter) return false;
      if (
        graftFilter &&
        graftBucketOf(item.estimated_min_grafts, item.estimated_max_grafts) !== graftFilter
      ) {
        return false;
      }
      if (needle) {
        const haystack = `${item.patient_name} ${item.patient_phone} ${item.doctor_name} ${item.package_name}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, doctorFilter, norwoodFilter, graftFilter, query]);

  const hasFilters = Boolean(statusFilter || doctorFilter || norwoodFilter || graftFilter || query.trim());

  function clearFilters() {
    setStatusFilter("");
    setDoctorFilter("");
    setNorwoodFilter("");
    setGraftFilter("");
    setQuery("");
  }

  const selectedPackage = packages.find((pkg) => pkg.id === form.packageId) ?? null;
  const isPrpForm = selectedPackage?.technique === "PRP Boost";

  function toggleZone(zone: SelectableZone) {
    setForm((prev) => ({
      ...prev,
      zones: prev.zones.includes(zone) ? prev.zones.filter((item) => item !== zone) : [...prev.zones, zone],
    }));
  }

  async function exportCsv() {
    setExporting(true);
    setNotice(null);
    try {
      const params = new URLSearchParams({ month: exportMonth });
      if (statusFilter) params.set("status", statusFilter);
      if (doctorFilter) params.set("doctor_id", doctorFilter);
      const res = await fetch(`/api/export/appointments?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nuv-appointments-${exportMonth}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setExporting(false);
    }
  }

  async function createAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (!form.patientId || !form.doctorId || !selectedPackage || !form.date || !form.slot || form.zones.length === 0) {
      setNotice({ tone: "error", text: d.booking.errors.zones });
      return;
    }
    const minGrafts = Number(form.minGrafts);
    const maxGrafts = Number(form.maxGrafts);
    if (!Number.isFinite(minGrafts) || !Number.isFinite(maxGrafts) || minGrafts < 0 || maxGrafts < minGrafts) {
      setNotice({ tone: "error", text: c.error });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: form.patientId,
          doctor_id: form.doctorId,
          package_id: selectedPackage.id,
          selected_zones: form.zones,
          estimated_min_grafts: isPrpForm ? 0 : minGrafts,
          estimated_max_grafts: isPrpForm ? 0 : maxGrafts,
          appointment_date: form.date,
          time_slot: form.slot,
          booking_source: form.source,
          notes: form.notes.trim() || undefined,
        }),
      });

      if (res.status === 201) {
        setNotice({ tone: "success", text: t.createdOk });
        setForm(EMPTY_FORM);
        setShowForm(false);
        await reload();
        return;
      }
      if (res.status === 409) {
        setNotice({ tone: "error", text: t.conflict });
        await reload();
        return;
      }
      setNotice({ tone: "error", text: await readError(res, c.error) });
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(id: string, status: AppointmentStatus) {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: t.updatedOk });
        await reload();
      } else if (res.status === 409) {
        setNotice({ tone: "error", text: t.conflict });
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

  async function removeAppointment(id: string) {
    if (!window.confirm(c.confirmDelete)) return;
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/appointments?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setNotice({ tone: "success", text: t.deletedOk });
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
      {/* Toolbar: search, filters, CSV export and new booking */}
      <div className="border border-line bg-surface p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="ap-search" className="block text-sm font-medium">
              {c.search}
            </label>
            <div className="relative mt-2">
              <Search
                size={15}
                strokeWidth={1.6}
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="ap-search"
                className="field ps-9"
                placeholder={t.searchPlaceholder}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>

          <FormField label={t.filterStatus} htmlFor="ap-filter-status">
            <select
              id="ap-filter-status"
              className="field"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "" | AppointmentStatus)}
            >
              <option value="">{c.all}</option>
              {APPOINTMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {d.admin.statuses[status]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={t.filterNorwood} htmlFor="ap-filter-norwood">
            <select
              id="ap-filter-norwood"
              className="field"
              value={norwoodFilter}
              onChange={(event) => setNorwoodFilter(event.target.value)}
            >
              <option value="">{c.all}</option>
              {["NW1", "NW2", "NW3", "NW4", "NW5", "NW6", "NW7"].map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={t.filterGrafts} htmlFor="ap-filter-grafts">
            <select
              id="ap-filter-grafts"
              className="field"
              value={graftFilter}
              onChange={(event) => setGraftFilter(event.target.value as GraftBucket)}
            >
              <option value="">{t.graftBuckets.all}</option>
              <option value="prp">{t.graftBuckets.prp}</option>
              <option value="small">{t.graftBuckets.small}</option>
              <option value="medium">{t.graftBuckets.medium}</option>
              <option value="large">{t.graftBuckets.large}</option>
              <option value="mega">{t.graftBuckets.mega}</option>
            </select>
          </FormField>

          <FormField label={t.filterDoctor} htmlFor="ap-filter-doctor">
            <select
              id="ap-filter-doctor"
              className="field"
              value={doctorFilter}
              onChange={(event) => setDoctorFilter(event.target.value)}
            >
              <option value="">{c.all}</option>
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.full_name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={t.filterMonth} htmlFor="ap-export-month">
            <DateInput
              id="ap-export-month"
              type="month"
              className="field"
              value={exportMonth}
              onChange={(event) => setExportMonth(event.target.value || monthKey())}
            />
          </FormField>

          <div className="flex items-end">
            <button
              type="button"
              className="btn btn-outline w-full"
              onClick={() => void exportCsv()}
              disabled={exporting}
            >
              {exporting ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Download size={15} strokeWidth={1.6} />
              )}
              {exporting ? t.exporting : t.exportCsv}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {hasFilters ? (
            <button type="button" className="btn btn-ghost btn-sm text-muted hover:text-ink" onClick={clearFilters}>
              <X size={13} strokeWidth={1.6} />
              {t.clearFilters}
            </button>
          ) : null}
          <span className="font-en text-xs text-muted">
            {formatNumber(filtered.length)} / {formatNumber(appointments.length)}
          </span>
          <button
            type="button"
            className="btn btn-primary ms-auto"
            onClick={() => {
              setShowForm((value) => !value);
              setNotice(null);
            }}
            aria-expanded={showForm}
          >
            {showForm ? <X size={15} strokeWidth={1.6} /> : <Plus size={15} strokeWidth={1.6} />}
            {showForm ? t.hideForm : t.newBooking}
          </button>
        </div>
      </div>

      {patients.length === 0 && appointments.length > 0 ? (
        <p className="text-xs text-muted">{t.noPatientsHint}</p>
      ) : null}

      <Notice notice={notice} />

      {/* Create form */}
      {showForm ? (
        <form onSubmit={createAppointment} className="border border-line bg-surface">
          <header className="border-b border-line px-5 py-4">
            <h2 className="text-base font-medium">{t.formTitle}</h2>
          </header>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            <FormField label={t.patient} htmlFor="ap-new-patient">
              <select
                id="ap-new-patient"
                className="field"
                required
                value={form.patientId}
                onChange={(event) => setForm((prev) => ({ ...prev, patientId: event.target.value }))}
              >
                <option value="">{t.patientPlaceholder}</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.full_name} — {patient.phone}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t.doctor} htmlFor="ap-new-doctor">
              <select
                id="ap-new-doctor"
                className="field"
                required
                value={form.doctorId}
                onChange={(event) => setForm((prev) => ({ ...prev, doctorId: event.target.value }))}
              >
                <option value="">{d.admin.doctors.table.name}</option>
                {activeDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.full_name} — {doc.specialty}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t.package} htmlFor="ap-new-package">
              <select
                id="ap-new-package"
                className="field"
                required
                value={form.packageId}
                onChange={(event) => setForm((prev) => ({ ...prev, packageId: event.target.value }))}
              >
                <option value="">{t.package}</option>
                {packages
                  .filter((pkg) => pkg.is_active)
                  .map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label={t.date} htmlFor="ap-new-date">
              <DateInput
                id="ap-new-date"
                type="date"
                className="field"
                required
                min={today}
                value={form.date}
                onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
              />
            </FormField>

            <FormField label={t.time} htmlFor="ap-new-time">
              <select
                id="ap-new-time"
                className="field"
                required
                value={form.slot}
                onChange={(event) => setForm((prev) => ({ ...prev, slot: event.target.value }))}
              >
                <option value="">{t.time}</option>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t.source} htmlFor="ap-new-source">
              <select
                id="ap-new-source"
                className="field"
                value={form.source}
                onChange={(event) => setForm((prev) => ({ ...prev, source: event.target.value as BookingSource }))}
              >
                {BOOKING_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {d.admin.sources[source]}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="sm:col-span-2 xl:col-span-3">
              <span className="block text-sm font-medium">{t.zones}</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {SELECTABLE_ZONES.map((zone) => {
                  const active = form.zones.includes(zone);
                  return (
                    <button
                      key={zone}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleZone(zone)}
                      className={`chip px-3 py-2 text-sm transition-colors ${
                        active ? "border-ink bg-ink text-canvas" : "hover:border-ink"
                      }`}
                    >
                      {active ? <Check size={13} strokeWidth={2} /> : null}
                      {d.admin.zones[zone]}
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField label={t.minGrafts} htmlFor="ap-new-min">
              <input
                id="ap-new-min"
                type="number"
                min={0}
                className="field"
                value={isPrpForm ? "0" : form.minGrafts}
                disabled={isPrpForm}
                onChange={(event) => setForm((prev) => ({ ...prev, minGrafts: event.target.value }))}
              />
            </FormField>

            <FormField label={t.maxGrafts} htmlFor="ap-new-max">
              <input
                id="ap-new-max"
                type="number"
                min={0}
                className="field"
                value={isPrpForm ? "0" : form.maxGrafts}
                disabled={isPrpForm}
                onChange={(event) => setForm((prev) => ({ ...prev, maxGrafts: event.target.value }))}
              />
            </FormField>

            <FormField label={t.notes} htmlFor="ap-new-notes">
              <input
                id="ap-new-notes"
                className="field"
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              />
            </FormField>
          </div>
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4 sm:px-6">
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
              {c.cancel}
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? <LoaderCircle size={15} className="animate-spin" /> : <Plus size={15} strokeWidth={1.8} />}
              {creating ? t.creating : t.create}
            </button>
          </footer>
        </form>
      ) : null}

      {appointments.length === 0 ? (
        <EmptyState title={d.admin.diagnostics.noneTitle} body={d.admin.diagnostics.noneBody} action={emptyAction} />
      ) : (
      <div>
        <p className="mb-3 text-xs text-muted">
          {formatNumber(filtered.length)} {t.countLabel}
        </p>
        <TableWrap minWidth="min-w-[1180px]">
          <thead>
            <tr>
              <Th>{t.table.patient}</Th>
              <Th>{t.table.doctor}</Th>
              <Th>{t.table.package}</Th>
              <Th>{t.table.date}</Th>
              <Th>{t.table.grafts}</Th>
              <Th>{t.table.zones}</Th>
              <Th>{t.table.source}</Th>
              <Th>{t.table.status}</Th>
              <Th className="text-end">{t.table.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={9} text={hasFilters ? t.noResults : t.empty} />
            ) : (
              filtered.map((item) => {
                const busy = busyId === item.id;
                const fileOpen = openFileId === item.id;
                const patient = patientById.get(item.patient_id);
                const docCount = docsByPatient.get(item.patient_id) ?? 0;
                const none = d.admin.docPage.none;
                return (
                  <Fragment key={item.id}>
                  <tr className="transition-colors hover:bg-wash">
                    <Td>
                      <span className="block font-medium">{item.patient_name}</span>
                      <span className="font-en mt-0.5 block text-xs text-muted" dir="ltr">
                        {item.patient_phone}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="chip chip-dot border-ink">{item.patient_norwood_stage}</span>
                        {patient?.donor_density ? <span className="chip">{patient.donor_density}</span> : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenFileId(fileOpen ? null : item.id)}
                        aria-expanded={fileOpen}
                        aria-controls={`ap-file-${item.id}`}
                        className="mt-2 inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted transition-colors hover:text-ink"
                      >
                        <FileText size={12} strokeWidth={1.6} />
                        {fileOpen ? t.hideFile : t.patientFile}
                        <ChevronDown
                          size={12}
                          strokeWidth={1.8}
                          className={`transition-transform duration-300 ${fileOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                    </Td>
                    <Td>{item.doctor_name}</Td>
                    <Td>
                      <span className="block">{item.package_name}</span>
                      <span className="label-en mt-1 block text-muted">{item.package_technique}</span>
                    </Td>
                    <Td>
                      <span className="block whitespace-nowrap">{formatDate(item.appointment_date, lang)}</span>
                      <span className="font-en mt-0.5 block text-xs text-muted">{item.time_slot}</span>
                    </Td>
                    <Td>
                      <span className="font-en whitespace-nowrap">
                        {item.estimated_max_grafts === 0 && item.estimated_min_grafts === 0 ? (
                          "—"
                        ) : (
                          <Ltr>
                            {formatNumber(item.estimated_min_grafts)} – {formatNumber(item.estimated_max_grafts)}
                          </Ltr>
                        )}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex max-w-44 flex-wrap gap-1">
                        {item.selected_zones.map((zone) => (
                          <span key={zone} className="chip">
                            {d.admin.zones[zone] ?? zone}
                          </span>
                        ))}
                      </span>
                    </Td>
                    <Td>
                      <span className="text-xs text-muted">{d.admin.sources[item.booking_source]}</span>
                    </Td>
                    <Td>
                      <span className={`chip chip-dot ${STATUS_STYLES[item.status]}`}>
                        {d.admin.statuses[item.status]}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {item.status === "pending" ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() => void updateStatus(item.id, "confirmed")}
                          >
                            <Check size={13} strokeWidth={2} />
                            {t.act.confirm}
                          </button>
                        ) : null}
                        {item.status === "confirmed" ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() => void updateStatus(item.id, "completed")}
                          >
                            <Check size={13} strokeWidth={2} />
                            {t.act.complete}
                          </button>
                        ) : null}
                        {item.status === "cancelled" ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() => void updateStatus(item.id, "pending")}
                          >
                            {t.act.reopen}
                          </button>
                        ) : null}
                        {item.status === "pending" || item.status === "confirmed" ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-muted hover:text-ink"
                            disabled={busy}
                            onClick={() => void updateStatus(item.id, "cancelled")}
                          >
                            {t.act.cancel}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-muted hover:text-danger"
                          disabled={busy}
                          onClick={() => void removeAppointment(item.id)}
                          aria-label={t.act.remove}
                        >
                          <Trash2 size={14} strokeWidth={1.6} />
                        </button>
                      </div>
                    </Td>
                  </tr>
                  {fileOpen ? (
                    <tr id={`ap-file-${item.id}`} className="bg-wash">
                      <td colSpan={9} className="border-b border-line px-4 py-5">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                          <dl className="grid flex-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {[
                              [d.admin.patients.form.age, patient?.age === null || patient?.age === undefined ? none : String(patient.age)],
                              [d.admin.patients.form.norwood_stage, patient?.norwood_stage ?? none],
                              [d.admin.patients.form.donor_density, patient?.donor_density || none],
                              [d.admin.patients.form.allergies, patient?.allergies || none],
                              [d.admin.patients.form.chronic_conditions, patient?.chronic_conditions || none],
                              [d.admin.documents.countLabel, formatNumber(docCount)],
                            ].map(([label, value]) => (
                              <div key={label}>
                                <dt className="label-en text-muted">{label}</dt>
                                <dd className="mt-1 text-sm leading-6">{value}</dd>
                              </div>
                            ))}
                            <div className="sm:col-span-2 xl:col-span-3">
                              <dt className="label-en text-muted">{d.admin.patients.form.surgeon_notes}</dt>
                              <dd className="mt-1 text-sm leading-6">{patient?.surgeon_notes || none}</dd>
                            </div>
                          </dl>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm shrink-0 self-start"
                            onClick={() => onOpenPatient(item.patient_id)}
                          >
                            {t.openFile}
                            <ArrowUpRight size={13} strokeWidth={1.6} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                  </Fragment>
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
