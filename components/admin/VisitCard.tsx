"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, CalendarClock, Check, ChevronDown, LoaderCircle, RotateCcw, Trash2, X } from "lucide-react";
import { DateInput } from "@/components/DateInput";
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, isClosedDay } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import { TIME_SLOTS, type AppointmentRow, type AppointmentStatus, type Doctor, type Patient } from "@/types/clinic";

export const STATUS_STYLE: Record<AppointmentStatus, string> = {
  pending: "border-warning/30 bg-warning/10 text-warning",
  confirmed: "border-sage/25 bg-sage/10 text-sage",
  completed: "border-line bg-sand text-muted",
  cancelled: "border-clay/25 bg-clay/5 text-clay",
};

/** Slots a doctor already holds on a day, leaving out the visit being moved. */
export function takenSlots(appointments: AppointmentRow[], doctorId: string, date: string, exceptId?: string): Set<string> {
  return new Set(
    appointments
      .filter((item) => item.id !== exceptId && item.doctor_id === doctorId && item.appointment_date === date && (item.status === "pending" || item.status === "confirmed"))
      .map((item) => item.time_slot),
  );
}

export interface VisitActions {
  busyId: string | null;
  setStatus: (id: string, status: AppointmentStatus) => Promise<void>;
  move: (id: string, date: string, slot: string) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  openPatient: (patientId: string) => void;
}

/** One visit: the essentials on a line, the medical summary and the less common actions underneath. */
export function VisitCard({ item, d, lang, today, doctor, patient, documentCount, appointments, actions, startOpen = false, showDate = false }: {
  item: AppointmentRow;
  d: Dictionary;
  lang: Lang;
  today: string;
  doctor: Doctor | undefined;
  patient: Patient | undefined;
  documentCount: number;
  appointments: AppointmentRow[];
  actions: VisitActions;
  startOpen?: boolean;
  showDate?: boolean;
}) {
  const v = workspace[lang].visits;
  const act = d.admin.appointments.act;
  const [open, setOpen] = useState(startOpen);
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(item.appointment_date);
  const [slot, setSlot] = useState<string>(item.time_slot);
  const busy = actions.busyId === item.id;
  const active = item.status === "pending" || item.status === "confirmed";
  const taken = takenSlots(appointments, item.doctor_id, date, item.id);
  const none = d.admin.docPage.none;
  const noGrafts = item.estimated_max_grafts === 0;
  const blocked = date < today || isClosedDay(date) || taken.has(slot) || (date === item.appointment_date && slot === item.time_slot);
  const small = "btn !min-h-9 !px-3.5 !py-1.5 !text-xs";

  async function saveMove(event: FormEvent) {
    event.preventDefault();
    if (await actions.move(item.id, date, slot)) setMoving(false);
  }

  const facts: [string, string][] = [
    [d.admin.patients.form.age, patient?.age ? String(patient.age) : none],
    [d.admin.patients.form.donor_density, patient?.donor_density || none],
    [d.admin.patients.form.allergies, patient?.allergies || none],
    [d.admin.patients.form.chronic_conditions, patient?.chronic_conditions || none],
    [d.admin.documents.countLabel, formatNumber(documentCount)],
    [v.source, d.admin.sources[item.booking_source]],
  ];

  return (
    <li className="@container">
      <div className="grid gap-x-5 gap-y-4 px-5 py-5 @2xl:grid-cols-[4.75rem_minmax(0,1.15fr)_minmax(0,1fr)] @2xl:items-center @4xl:grid-cols-[4.75rem_minmax(0,1.1fr)_minmax(0,1.1fr)_auto] sm:px-6">
        <div className="flex items-baseline justify-between gap-3 @2xl:block">
          <p className={cn("text-[1.5rem] leading-none tracking-[-0.045em] tabular-nums", item.status === "cancelled" && "text-muted line-through")}>
            <Ltr>{item.time_slot}</Ltr>
          </p>
          {showDate ? <p className="mt-1.5 text-xs text-muted">{formatDate(item.appointment_date, lang)}</p> : null}
        </div>

        <div className="min-w-0">
          <button type="button" onClick={() => actions.openPatient(item.patient_id)} className="link-line text-start text-[0.98rem] font-medium">
            <bdi>{item.patient_name}</bdi>
          </button>
          <p className="mt-1 text-xs text-muted">
            <Ltr>{item.patient_phone}</Ltr> · <Ltr>{item.patient_norwood_stage}</Ltr>
          </p>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          <DoctorPhoto url={doctor?.avatar_url ?? null} name={item.doctor_name} className="h-9 w-9" />
          <div className="min-w-0 text-sm">
            <p className="truncate"><Ltr>{item.package_name}</Ltr> · <bdi>{item.doctor_name}</bdi></p>
            <p className="mt-1 text-xs text-muted">
              {noGrafts ? v.session : <><Ltr className="tabular-nums">{formatNumber(item.estimated_min_grafts)} – {formatNumber(item.estimated_max_grafts)}</Ltr> {v.grafts}</>}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 @2xl:col-start-2 @2xl:col-end-4 @4xl:col-start-4 @4xl:col-end-5 @4xl:justify-end">
          <span className={cn("me-1 rounded-full border px-2.5 py-1 text-xs", STATUS_STYLE[item.status])}>{d.admin.statuses[item.status]}</span>
          {item.status === "pending" ? (
            <button type="button" className={cn(small, "btn-dark")} disabled={busy} onClick={() => void actions.setStatus(item.id, "confirmed")}>
              {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} strokeWidth={2} />}
              {act.confirm}
            </button>
          ) : null}
          {item.status === "confirmed" ? (
            <button type="button" className={cn(small, "btn-outline")} disabled={busy} onClick={() => void actions.setStatus(item.id, "completed")}>
              {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} strokeWidth={2} />}
              {act.complete}
            </button>
          ) : null}
          {item.status === "cancelled" ? (
            <button type="button" className={cn(small, "btn-outline")} disabled={busy} onClick={() => void actions.setStatus(item.id, "pending")}>
              <RotateCcw size={13} strokeWidth={1.8} />
              {act.reopen}
            </button>
          ) : null}
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? v.hide : v.details}: ${item.patient_name}`}
            onClick={() => setOpen(!open)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line transition-colors hover:border-ink"
          >
            <ChevronDown size={15} strokeWidth={1.8} className={cn("transition-transform duration-300", open && "rotate-180")} />
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-line bg-cream/60 px-5 py-5 sm:px-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @3xl:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-1 text-sm leading-6">{value}</dd>
              </div>
            ))}
            <div className="col-span-full">
              <dt className="text-xs text-muted">{d.admin.appointments.table.zones}</dt>
              <dd className="mt-2 flex flex-wrap gap-1.5">{item.selected_zones.map((zone) => <span key={zone} className="chip">{d.admin.zones[zone] ?? zone}</span>)}</dd>
            </div>
            {item.notes ? (
              <div className="col-span-full">
                <dt className="text-xs text-muted">{v.notes}</dt>
                <dd className="mt-1 max-w-2xl text-sm leading-6">{item.notes}</dd>
              </div>
            ) : null}
            {patient?.surgeon_notes ? (
              <div className="col-span-full">
                <dt className="text-xs text-muted">{d.admin.patients.form.surgeon_notes}</dt>
                <dd className="mt-1 max-w-2xl text-sm leading-6">{patient.surgeon_notes}</dd>
              </div>
            ) : null}
          </dl>

          {moving ? (
            <form onSubmit={saveMove} aria-label={v.moveTitle} className="mt-5 grid gap-4 border-t border-line pt-5 @2xl:grid-cols-[1fr_1fr_auto] @2xl:items-end">
              <div>
                <label htmlFor={`move-date-${item.id}`} className="block text-xs text-muted">{d.admin.appointments.date}</label>
                <div className="mt-1.5">
                  <DateInput id={`move-date-${item.id}`} type="date" className="field" required min={today} value={date} onChange={(event) => setDate(event.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor={`move-slot-${item.id}`} className="block text-xs text-muted">{d.admin.appointments.time}</label>
                <select id={`move-slot-${item.id}`} className="field mt-1.5" value={slot} onChange={(event) => setSlot(event.target.value)}>
                  {TIME_SLOTS.map((time) => (
                    <option key={time} value={time} disabled={taken.has(time)}>{time}{taken.has(time) ? ` · ${v.taken}` : ""}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-dark btn-sm" disabled={busy || blocked}>{busy ? v.saving : v.save}</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMoving(false)}>{v.keep}</button>
              </div>
              {date < today || isClosedDay(date) ? <p role="alert" className="text-xs text-danger @2xl:col-span-3">{date < today ? v.past : v.closed}</p> : null}
            </form>
          ) : (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              <button type="button" className={cn(small, "btn-outline")} onClick={() => actions.openPatient(item.patient_id)}>
                {d.admin.appointments.openFile}
                <ArrowUpRight size={13} strokeWidth={1.8} className="rtl:-scale-x-100" />
              </button>
              {active ? (
                <>
                  <button type="button" className={cn(small, "btn-outline")} disabled={busy} onClick={() => setMoving(true)}>
                    <CalendarClock size={13} strokeWidth={1.8} />
                    {v.move}
                  </button>
                  <button type="button" className={cn(small, "btn-ghost text-clay")} disabled={busy} onClick={() => void actions.setStatus(item.id, "cancelled")}>
                    <X size={13} strokeWidth={1.8} />
                    {v.cancel}
                  </button>
                </>
              ) : null}
              <button type="button" className={cn(small, "btn-ghost ms-auto text-muted hover:text-danger")} disabled={busy} onClick={() => void actions.remove(item.id)}>
                <Trash2 size={13} strokeWidth={1.8} />
                {v.more}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
}
