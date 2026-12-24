"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, FileText, Tags, Users, type LucideIcon } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import type { AppointmentRow, AppointmentStatus, Doctor, Patient } from "@/types/clinic";

export type WorkspaceTab = "overview" | "appointments" | "patients" | "doctors" | "documents" | "packages";

const STATUS_STYLE: Record<AppointmentStatus, string> = {
  pending: "border-warning/30 bg-warning/10 text-warning",
  confirmed: "border-sage/25 bg-sage/10 text-sage",
  completed: "border-line bg-sand text-muted",
  cancelled: "border-clay/25 bg-clay/5 text-clay",
};

function Stat({ label, value, note, icon: Icon, tone = "plain" }: { label: string; value: string; note: string; icon: LucideIcon; tone?: "dark" | "alert" | "plain" }) {
  const dark = tone === "dark";
  return (
    <div className={cn("rounded-[6px] border p-5 sm:p-6", dark ? "border-ink bg-ink text-cream" : tone === "alert" ? "border-warning/30 bg-warning/5" : "border-line bg-ivory")}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-xs", dark ? "text-cream/65" : "text-muted")}>{label}</p>
        <Icon size={17} strokeWidth={1.7} className={dark ? "text-cream/60" : "text-muted"} />
      </div>
      <p className={cn("mt-6 text-[2.9rem] leading-none tracking-[-0.045em] tabular-nums", tone === "alert" && "text-warning")}>
        <Ltr>{value}</Ltr>
      </p>
      <p className={cn("mt-3 text-xs", dark ? "text-cream/65" : "text-muted")}>{note}</p>
    </div>
  );
}

/** First screen of the workspace: what is on today, what needs an answer and who is next. */
export function OverviewTab({
  d,
  lang,
  today,
  known,
  appointments,
  patients,
  doctors,
  onOpenTab,
  onOpenPatient,
  reload,
}: {
  d: Dictionary;
  lang: Lang;
  today: string;
  /** False without a database, so a dash is shown instead of a false zero. */
  known: boolean;
  appointments: AppointmentRow[];
  patients: Patient[];
  doctors: Doctor[];
  onOpenTab: (tab: WorkspaceTab) => void;
  onOpenPatient: (patientId: string) => void;
  reload: () => Promise<void>;
}) {
  const w = workspace[lang];
  const a = d.admin;
  const [hour] = useState(() => new Date().getHours());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const { todayVisits, pending, upcoming, grafts } = useMemo(() => {
    const active = appointments
      .filter((item) => item.status === "pending" || item.status === "confirmed")
      .sort((x, y) => `${x.appointment_date} ${x.time_slot}`.localeCompare(`${y.appointment_date} ${y.time_slot}`));
    return {
      todayVisits: active.filter((item) => item.appointment_date === today),
      pending: active.filter((item) => item.status === "pending" && item.appointment_date >= today).length,
      upcoming: active.filter((item) => item.appointment_date >= today),
      grafts: appointments.filter((item) => item.status !== "cancelled").reduce((sum, item) => sum + (item.estimated_max_grafts || 0), 0),
    };
  }, [appointments, today]);

  const list = todayVisits.length > 0 ? todayVisits : upcoming.slice(0, 5);
  const next = upcoming[0];
  const show = (value: number) => (known ? formatNumber(value) : "—");

  async function confirm(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "confirmed" }),
      });
      if (!response.ok) throw new Error(String(response.status));
      await reload();
    } catch {
      setError(a.common.error);
    } finally {
      setBusyId(null);
    }
  }

  const actions: { tab: WorkspaceTab; icon: LucideIcon }[] = [
    { tab: "appointments", icon: CalendarDays },
    { tab: "patients", icon: Users },
    { tab: "documents", icon: FileText },
    { tab: "packages", icon: Tags },
  ];

  return (
    <div>
      <h1 className="text-[2.35rem] leading-[0.98] tracking-[-0.045em] sm:text-[3.1rem]">
        {w.greeting[hour < 12 ? 0 : hour < 18 ? 1 : 2]}
      </h1>
      {known ? <p className="mt-4 text-sm leading-[1.75] text-muted">{w.summary(todayVisits.length, pending)}</p> : null}

      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat tone="dark" label={w.today} value={show(todayVisits.length)} note={w.todayNote} icon={CalendarDays} />
        <Stat tone={pending > 0 ? "alert" : "plain"} label={w.pending} value={show(pending)} note={pending > 0 ? w.pendingNote : w.allClear} icon={Check} />
        <Stat label={w.patients} value={show(patients.length)} note={w.patientsNote(doctors.filter((doc) => doc.is_active).length)} icon={Users} />
        <Stat label={w.grafts} value={show(grafts)} note={w.graftsNote} icon={Tags} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.42fr_0.58fr]">
        <section className="overflow-hidden rounded-[6px] border border-line bg-ivory">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
            <h2 className="text-[1.6rem] leading-none tracking-[-0.045em]">{todayVisits.length > 0 ? w.todayList : w.upcomingList}</h2>
            <button type="button" onClick={() => onOpenTab("appointments")} className="link-quiet">
              {w.viewAll}
              <ArrowRight size={13} strokeWidth={1.8} className="rtl:rotate-180" />
            </button>
          </div>
          {error ? <p role="alert" className="px-6 pt-4 text-sm text-danger">{error}</p> : null}
          {list.length === 0 ? (
            <p className="px-6 py-12 text-sm text-muted">{w.none}</p>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((item) => (
                <li key={item.id} className="grid gap-3 px-5 py-5 transition-colors hover:bg-cream/50 sm:px-6 md:grid-cols-[7rem_1fr_auto] md:items-center">
                  <div>
                    <p className="text-[1.55rem] leading-none tracking-[-0.045em] tabular-nums"><Ltr>{item.time_slot}</Ltr></p>
                    <p className="mt-1.5 text-xs text-muted">{formatDate(item.appointment_date, lang)}</p>
                  </div>
                  <div className="min-w-0">
                    <button type="button" onClick={() => onOpenPatient(item.patient_id)} className="link-line text-start text-[0.95rem] font-medium">
                      <bdi>{item.patient_name}</bdi>
                    </button>
                    <p className="mt-1 text-sm text-muted">
                      <Ltr>{item.package_name}</Ltr> · <Ltr>{item.patient_norwood_stage}</Ltr> · <bdi>{item.doctor_name}</bdi>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("rounded-full border px-2.5 py-1 text-xs", STATUS_STYLE[item.status])}>{a.statuses[item.status]}</span>
                    {item.status === "pending" ? (
                      <button type="button" disabled={busyId === item.id} onClick={() => void confirm(item.id)} className="btn btn-dark !min-h-8 !px-3 !py-1 !text-xs">
                        {w.confirm}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-[6px] bg-ink p-6 text-cream">
            <p className="text-xs text-cream/65">{w.nextUp}</p>
            {next ? (
              <>
                <p className="mt-5 text-[1.9rem] leading-[1.05] tracking-[-0.045em]"><bdi>{next.patient_name}</bdi></p>
                <p className="mt-2 text-sm text-cream/75">
                  <Ltr>{next.package_name}</Ltr> · {formatDate(next.appointment_date, lang)} · <Ltr>{next.time_slot}</Ltr>
                </p>
                {next.notes ? <p className="mt-4 border-t border-cream/15 pt-4 text-xs leading-relaxed text-cream/70">{next.notes}</p> : null}
                <button type="button" onClick={() => onOpenPatient(next.patient_id)} className="btn btn-light btn-sm mt-5 w-full">
                  {w.openChart}
                  <ArrowUpRight size={14} strokeWidth={1.8} className="rtl:-scale-x-100" />
                </button>
              </>
            ) : (
              <p className="mt-4 text-sm text-cream/75">{w.noNext}</p>
            )}
          </section>

          <section className="rounded-[6px] border border-line bg-ivory p-6">
            <h2 className="text-xs text-muted">{w.quick}</h2>
            <div className="mt-2 divide-y divide-line">
              {actions.map(({ tab, icon: Icon }) => (
                <button key={tab} type="button" onClick={() => onOpenTab(tab)} className="group flex w-full items-center gap-3 py-3.5 text-start text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-cream transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-cream">
                    <Icon size={14} strokeWidth={1.8} />
                  </span>
                  <span className="flex-1">{a.tabs[tab as Exclude<WorkspaceTab, "overview">]}</span>
                  <ArrowUpRight size={14} strokeWidth={1.8} className="text-muted rtl:-scale-x-100" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
