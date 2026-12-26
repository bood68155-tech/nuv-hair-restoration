"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CalendarRange, Check, Download, List, LoaderCircle, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { DateInput } from "@/components/DateInput";
import {
  EmptyState,
  FormField,
  Notice,
  readError,
  type NoticeState,
} from "@/components/admin/ui";
import { VisitCard, takenSlots, type VisitActions } from "@/components/admin/VisitCard";
import { WeekBoard } from "@/components/admin/WeekBoard";
import { cn } from "@/lib/cn";
import { addDaysISO, formatDate, formatNumber, formatWeekday, isClosedDay, monthKey } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import {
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
  startView?: "list" | "week";
  /** A visit chosen in search: shown opened, on its own week. */
  focusId?: string | null;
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

type Scope = keyof (typeof workspace)["en"]["visits"]["scopes"];
const SCOPES: Scope[] = ["upcoming", "pending", "past", "all"];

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
  startView = "list",
  focusId = null,
}: Props) {
  const v = workspace[lang].visits;
  const t = d.admin.appointments;
  const c = d.admin.common;

  const focused = focusId ? appointments.find((item) => item.id === focusId) : undefined;
  const [view, setView] = useState<"list" | "week">(focused ? "week" : startView);
  const [weekStart, setWeekStart] = useState(focused?.appointment_date ?? today);
  const [selectedId, setSelectedId] = useState<string | null>(focused?.id ?? null);
  const [scope, setScope] = useState<Scope>("upcoming");
  const [showFilters, setShowFilters] = useState(false);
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

  const activeDoctors = useMemo(() => doctors.filter((doc) => doc.is_active), [doctors]);
  const patientById = useMemo(() => new Map(patients.map((patient) => [patient.id, patient])), [patients]);
  const docsByPatient = useMemo(() => {
    const counts = new Map<string, number>();
    documents.forEach((doc) => counts.set(doc.patient_id, (counts.get(doc.patient_id) ?? 0) + 1));
    return counts;
  }, [documents]);

  const doctorById = useMemo(() => new Map(doctors.map((doc) => [doc.id, doc])), [doctors]);

  /** Everything the search box and filters let through, before the time scope. */
  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return appointments.filter((item) => {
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
  }, [appointments, doctorFilter, norwoodFilter, graftFilter, query]);

  const inScope = (item: AppointmentRow, key: Scope) => {
    const waiting = item.status === "pending" || item.status === "confirmed";
    if (key === "all") return true;
    if (key === "pending") return item.status === "pending" && item.appointment_date >= today;
    const ahead = item.appointment_date > today || (item.appointment_date === today && waiting);
    return key === "upcoming" ? ahead && item.status !== "cancelled" : !ahead;
  };
  const filtered = matching.filter((item) => inScope(item, scope));

  // Nearest day first when looking ahead, latest first when looking back.
  const direction = scope === "past" || scope === "all" ? -1 : 1;
  const days = [...new Set(filtered.map((item) => item.appointment_date))]
    .sort((x, y) => direction * x.localeCompare(y))
    .map((date) => ({ date, items: filtered.filter((item) => item.appointment_date === date).sort((x, y) => x.time_slot.localeCompare(y.time_slot)) }));
  const selected = appointments.find((item) => item.id === selectedId) ?? null;

  const filterCount = [doctorFilter, norwoodFilter, graftFilter].filter(Boolean).length;
  const hasFilters = Boolean(doctorFilter || norwoodFilter || graftFilter || query.trim());

  function clearFilters() {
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
      setNotice({ tone: "error", text: form.zones.length === 0 ? v.needZones : c.error });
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

  async function patchVisit(id: string, change: { status?: AppointmentStatus; appointment_date?: string; time_slot?: string }, done: string): Promise<boolean> {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...change }),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: done });
        await reload();
        return true;
      }
      if (res.status === 409) {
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
    return false;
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

  const actions: VisitActions = {
    busyId,
    setStatus: async (id, status) => void (await patchVisit(id, { status }, t.updatedOk)),
    move: (id, date, slot) => patchVisit(id, { appointment_date: date, time_slot: slot }, v.moved),
    remove: removeAppointment,
    openPatient: onOpenPatient,
  };
  const card = (item: AppointmentRow, options: { startOpen?: boolean; showDate?: boolean } = {}) => (
    <VisitCard
      key={`${item.id}-${item.appointment_date}-${item.time_slot}`}
      item={item}
      d={d}
      lang={lang}
      today={today}
      doctor={doctorById.get(item.doctor_id)}
      patient={patientById.get(item.patient_id)}
      documentCount={docsByPatient.get(item.patient_id) ?? 0}
      appointments={appointments}
      actions={actions}
      {...options}
    />
  );
  const taken = form.doctorId && form.date ? takenSlots(appointments, form.doctorId, form.date) : new Set<string>();
  const closedDate = form.date !== "" && isClosedDay(form.date);
  const tabCls = (on: boolean) => cn("inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs transition-colors", on ? "border-ink bg-ink text-cream" : "border-ink/20 hover:border-ink");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <label htmlFor="ap-search" className="sr-only">{c.search}</label>
          <Search size={15} strokeWidth={1.6} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input id="ap-search" type="search" className="field ps-9" placeholder={t.searchPlaceholder} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <button type="button" aria-expanded={showFilters} aria-controls="ap-filters" onClick={() => setShowFilters(!showFilters)} className="btn btn-outline btn-sm">
          <SlidersHorizontal size={14} strokeWidth={1.7} />
          {v.filters}
          {filterCount > 0 ? <span className="tabular-nums">({filterCount})</span> : null}
        </button>
        <div role="group" aria-label={v.view} className="flex rounded-full border border-ink/20 p-0.5">
          {(["list", "week"] as const).map((key) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={cn("inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-xs transition-colors", view === key ? "bg-ink text-cream" : "hover:bg-wash")}>
              {key === "list" ? <List size={14} strokeWidth={1.7} /> : <CalendarRange size={14} strokeWidth={1.7} />}
              {v[key]}
            </button>
          ))}
        </div>
      </div>

      {showFilters ? (
        <div id="ap-filters" className="grid gap-4 rounded-[6px] border border-line bg-ivory p-5 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
          <FormField label={t.filterDoctor} htmlFor="ap-filter-doctor">
            <select id="ap-filter-doctor" className="field" value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)}>
              <option value="">{c.all}</option>
              {doctors.map((doc) => <option key={doc.id} value={doc.id}>{doc.full_name}</option>)}
            </select>
          </FormField>
          <FormField label={t.filterNorwood} htmlFor="ap-filter-norwood">
            <select id="ap-filter-norwood" className="field" value={norwoodFilter} onChange={(event) => setNorwoodFilter(event.target.value)}>
              <option value="">{c.all}</option>
              {["NW1", "NW2", "NW3", "NW4", "NW5", "NW6", "NW7"].map((stage) => <option key={stage} value={stage}>{stage}</option>)}
            </select>
          </FormField>
          <FormField label={t.filterGrafts} htmlFor="ap-filter-grafts">
            <select id="ap-filter-grafts" className="field" value={graftFilter} onChange={(event) => setGraftFilter(event.target.value as GraftBucket)}>
              <option value="">{t.graftBuckets.all}</option>
              {(["prp", "small", "medium", "large", "mega"] as const).map((key) => <option key={key} value={key}>{t.graftBuckets[key]}</option>)}
            </select>
          </FormField>
          <FormField label={t.filterMonth} htmlFor="ap-export-month">
            <DateInput id="ap-export-month" type="month" className="field" value={exportMonth} onChange={(event) => setExportMonth(event.target.value || monthKey())} />
          </FormField>
          <button type="button" className="btn btn-outline" onClick={() => void exportCsv()} disabled={exporting}>
            {exporting ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} strokeWidth={1.6} />}
            {exporting ? t.exporting : t.exportCsv}
          </button>
          {hasFilters ? (
            <button type="button" className="link-quiet justify-self-start sm:col-span-2 xl:col-span-5" onClick={clearFilters}>
              <X size={13} strokeWidth={1.6} />
              {v.clear}
            </button>
          ) : null}
        </div>
      ) : null}

      <Notice notice={notice} />

      {/* Create form */}
      {showForm ? (
        <form onSubmit={createAppointment} className="rounded-[6px] border border-line bg-surface">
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

            <FormField label={t.date} htmlFor="ap-new-date" error={closedDate ? v.closed : undefined}>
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
                  <option key={slot} value={slot} disabled={taken.has(slot)}>
                    {slot}{taken.has(slot) ? ` · ${v.taken}` : ""}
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
            <button type="submit" className="btn btn-primary" disabled={creating || closedDate}>
              {creating ? <LoaderCircle size={15} className="animate-spin" /> : <Plus size={15} strokeWidth={1.8} />}
              {creating ? t.creating : t.create}
            </button>
          </footer>
        </form>
      ) : null}

      {appointments.length === 0 ? (
        <EmptyState title={d.admin.diagnostics.noneTitle} body={d.admin.diagnostics.noneBody} action={emptyAction} />
      ) : (
      <>
        {view === "week" ? (
          <>
            <WeekBoard lang={lang} today={today} start={weekStart} items={matching} selected={selectedId} onStart={setWeekStart} onSelect={(id) => setSelectedId(id === selectedId ? null : id)} />
            {selected ? <ul className="overflow-hidden rounded-[6px] border border-line bg-ivory">{card(selected, { startOpen: true, showDate: true })}</ul> : null}
          </>
        ) : (
          <>
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0">
              {SCOPES.map((key) => (
                <button key={key} type="button" aria-pressed={scope === key} onClick={() => setScope(key)} className={tabCls(scope === key)}>
                  {v.scopes[key]}
                  <span className="tabular-nums opacity-65">{formatNumber(matching.filter((item) => inScope(item, key)).length)}</span>
                </button>
              ))}
            </div>
            {days.length === 0 ? (
              <div className="rounded-[6px] border border-line bg-ivory px-6 py-14 text-center text-sm text-muted">
                <p>{v.none}</p>
                {hasFilters ? <button type="button" className="link-quiet mt-4" onClick={clearFilters}>{v.clear}</button> : null}
              </div>
            ) : (
              days.map(({ date, items }) => (
                <section key={date} aria-labelledby={`day-${date}`} className="overflow-hidden rounded-[6px] border border-line bg-ivory">
                  <h2 id={`day-${date}`} className="flex flex-wrap items-baseline gap-x-2.5 border-b border-line bg-sand/50 px-5 py-3 text-sm sm:px-6">
                    <span className="font-medium">{date === today ? v.today : date === addDaysISO(today, 1) ? v.tomorrow : formatWeekday(date, lang)}</span>
                    <span className="text-xs text-muted">{formatDate(date, lang)}</span>
                    <span className="ms-auto text-xs text-muted">{workspace[lang].week.visits(items.length)}</span>
                  </h2>
                  <ul className="divide-y divide-line">{items.map((item) => card(item))}</ul>
                </section>
              ))
            )}
          </>
        )}
      </>
      )}
    </div>
  );
}
