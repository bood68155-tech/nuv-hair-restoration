"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Banknote, CalendarCheck, CalendarDays, Check, Inbox, Package, ScanLine, Tally5, Users, type LucideIcon } from "lucide-react";
import { DemoTour } from "@/components/admin/DemoTour";
import { STATUS_STYLE } from "@/components/admin/VisitCard";
import { WeekLoad } from "@/components/admin/WeekLoad";
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { Ltr } from "@/components/Ltr";
import { operationTotals, type ClinicTools } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import type { Dictionary, Lang } from "@/lib/i18n";
import { toolsCopy } from "@/lib/toolsCopy";
import { workspace } from "@/lib/workspace";
import type { AppointmentRow, AppointmentStatus, Doctor } from "@/types/clinic";

export type WorkspaceTab = "overview" | "appointments" | "patients" | "operations" | "planner" | "followups" | "supplies" | "leads" | "accounts" | "photos" | "doctors" | "documents" | "packages";

/** A number that needs a look. Pressing it opens the page where it is handled. */
function Stat({ label, value, note, icon: Icon, tone = "plain", onOpen }: { label: string; value: string; note: string; icon: LucideIcon; tone?: "dark" | "alert" | "plain"; onOpen: () => void }) {
  const dark = tone === "dark";
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group flex flex-col rounded-[6px] border p-4 text-start transition-colors duration-300 sm:p-5",
        dark ? "border-ink bg-ink text-cream hover:bg-ink-soft" : tone === "alert" ? "border-warning/30 bg-warning/5 hover:border-warning" : "border-line bg-ivory hover:border-ink",
      )}
    >
      <span className="flex w-full items-center justify-between gap-3">
        <span className={cn("text-xs", dark ? "text-cream/75" : "text-muted")}>{label}</span>
        <span aria-hidden className="relative block h-4 w-4 shrink-0">
          <Icon size={16} strokeWidth={1.7} className={cn("absolute inset-0 transition-opacity duration-200 group-hover:opacity-0", dark ? "text-cream/60" : "text-muted")} />
          <ArrowUpRight size={16} strokeWidth={1.7} className="absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 rtl:-scale-x-100" />
        </span>
      </span>
      <span className={cn("mt-4 block text-[2.6rem] leading-none tracking-[-0.045em] tabular-nums", tone === "alert" && "text-warning")}><Ltr>{value}</Ltr></span>
      <span className={cn("mt-2.5 block text-xs", dark ? "text-cream/75" : "text-muted")}>{note}</span>
    </button>
  );
}

/** First screen of the workspace: what is on today, what needs an answer and who is next. */
export function OverviewTab({
  d,
  lang,
  today,
  known,
  appointments,
  doctors,
  doctor,
  tools,
  followCount,
  lowCount,
  leadCount,
  lateCount,
  onOpenTab,
  onOpenWeek,
  onOpenPatient,
  reload,
  demo,
}: {
  d: Dictionary;
  lang: Lang;
  today: string;
  /** False without a database, so a dash is shown instead of a false zero. */
  known: boolean;
  appointments: AppointmentRow[];
  doctors: Doctor[];
  /** Who entered the workspace; null after entering without a doctor. */
  doctor: Doctor | null;
  tools: ClinicTools;
  followCount: number;
  lowCount: number;
  leadCount: number;
  lateCount: number;
  onOpenTab: (tab: WorkspaceTab) => void;
  onOpenWeek: () => void;
  onOpenPatient: (patientId: string) => void;
  reload: () => Promise<void>;
  /** Open demo: show what to try first. */
  demo: boolean;
}) {
  const w = workspace[lang];
  const tc = toolsCopy[lang];
  const g = growthCopy[lang].stats;
  const a = d.admin;
  const [filter, setFilter] = useState("");
  const [hour] = useState(() => new Date().getHours());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const { todayVisits, pending, upcoming } = useMemo(() => {
    const active = appointments
      .filter((item) => item.status === "pending" || item.status === "confirmed")
      .sort((x, y) => `${x.appointment_date} ${x.time_slot}`.localeCompare(`${y.appointment_date} ${y.time_slot}`));
    return {
      todayVisits: appointments
        .filter((item) => item.appointment_date === today && item.status !== "cancelled")
        .sort((x, y) => x.time_slot.localeCompare(y.time_slot)),
      pending: active.filter((item) => item.status === "pending" && item.appointment_date >= today).length,
      upcoming: active.filter((item) => item.appointment_date >= today),
    };
  }, [appointments, today]);

  const mine = (item: AppointmentRow) => !filter || item.doctor_id === filter;
  const list = todayVisits.length > 0 ? todayVisits.filter(mine) : upcoming.filter(mine).slice(0, 5);
  const next = upcoming.find((item) => item.doctor_id === doctor?.id) ?? upcoming[0];
  const doneToday = todayVisits.filter((item) => item.status === "completed").length;
  const session = tools.operation.find((item) => item.data.date === today && item.data.stage !== "done");
  const totals = session ? operationTotals(session.data) : null;
  const byId = new Map(doctors.map((item) => [item.id, item]));
  const show = (value: number) => (known ? formatNumber(value) : "—");

  async function setStatus(id: string, status: AppointmentStatus) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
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
    { tab: "operations", icon: Tally5 },
    { tab: "planner", icon: ScanLine },
    { tab: "followups", icon: CalendarCheck },
    { tab: "patients", icon: Users },
  ];

  return (
    <div>
      <h1 className="text-[2.35rem] leading-[0.98] tracking-[-0.045em] sm:text-[3.1rem]">
        {w.greeting[hour < 12 ? 0 : hour < 18 ? 1 : 2]}
        {doctor ? <><br /><span className="text-muted"><bdi>{doctor.full_name}</bdi></span></> : null}
      </h1>
      {known ? <p className="mt-4 text-sm leading-[1.75] text-muted">{w.summary(todayVisits.length, pending)}</p> : null}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat tone="dark" onOpen={() => onOpenTab("appointments")} label={w.today} value={show(todayVisits.length)} note={w.todayNote} icon={CalendarDays} />
        <Stat tone={pending > 0 ? "alert" : "plain"} onOpen={() => onOpenTab("appointments")} label={w.pending} value={show(pending)} note={pending > 0 ? w.pendingNote : w.allClear} icon={Check} />
        <Stat tone={leadCount > 0 ? "alert" : "plain"} onOpen={() => onOpenTab("leads")} label={g.leads} value={show(leadCount)} note={leadCount > 0 ? g.leadsNote : w.allClear} icon={Inbox} />
        <Stat tone={followCount > 0 ? "alert" : "plain"} onOpen={() => onOpenTab("followups")} label={tc.stats.follow} value={show(followCount)} note={followCount > 0 ? tc.stats.followNote : w.allClear} icon={CalendarCheck} />
        <Stat tone={lowCount > 0 ? "alert" : "plain"} onOpen={() => onOpenTab("supplies")} label={tc.stats.stock} value={show(lowCount)} note={lowCount > 0 ? tc.stats.stockNote : tc.stats.stockOk} icon={Package} />
        <Stat tone={lateCount > 0 ? "alert" : "plain"} onOpen={() => onOpenTab("accounts")} label={g.money} value={show(lateCount)} note={lateCount > 0 ? g.moneyNote : w.allClear} icon={Banknote} />
      </div>

      {demo ? <DemoTour lang={lang} onOpenTab={onOpenTab} /> : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.42fr_0.58fr]">
        <div className="min-w-0 space-y-6">
        <section className="overflow-hidden rounded-[6px] border border-line bg-ivory">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
            <h2 className="text-[1.6rem] leading-none tracking-[-0.045em]">{todayVisits.length > 0 ? w.todayList : w.upcomingList}</h2>
            <button type="button" onClick={() => onOpenTab("appointments")} className="link-quiet">
              {w.viewAll}
              <ArrowRight size={13} strokeWidth={1.8} className="rtl:rotate-180" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-line px-5 py-3 sm:px-6">
            {[{ id: "", full_name: w.everyone }, ...doctors.filter((item) => item.is_active)].map((item) => (
              <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-xs transition-colors", filter === item.id ? "border-ink bg-ink text-cream" : "border-ink/20 hover:border-ink")}>
                <bdi>{item.full_name}</bdi>
              </button>
            ))}
          </div>
          {todayVisits.length > 0 ? (
            <dl className="grid grid-cols-2 divide-x divide-line border-b border-line">
              {[[w.doneToday, doneToday], [w.leftToday, todayVisits.length - doneToday]].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 px-5 py-3 sm:px-6">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-lg tabular-nums">{formatNumber(value as number)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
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
                    <p className="mt-1.5 flex items-center gap-2 text-sm text-muted">
                      <DoctorPhoto url={byId.get(item.doctor_id)?.avatar_url ?? null} name={item.doctor_name} className="h-7 w-7" />
                      <span><Ltr>{item.package_name}</Ltr> · <Ltr>{item.patient_norwood_stage}</Ltr> · <bdi>{item.doctor_name}</bdi></span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("rounded-full border px-2.5 py-1 text-xs", STATUS_STYLE[item.status])}>{a.statuses[item.status]}</span>
                    {item.status === "pending" ? (
                      <button type="button" disabled={busyId === item.id} onClick={() => void setStatus(item.id, "confirmed")} className="btn btn-dark !min-h-8 !px-3 !py-1 !text-xs">
                        {w.confirm}
                      </button>
                    ) : item.status === "confirmed" && item.appointment_date === today ? (
                      <button type="button" disabled={busyId === item.id} onClick={() => void setStatus(item.id, "completed")} className="btn btn-outline !min-h-8 !px-3 !py-1 !text-xs">
                        {w.finish}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {known ? <WeekLoad lang={lang} today={today} appointments={appointments} onOpen={onOpenWeek} /> : null}
        </div>

        <div className="space-y-6">
          {session && totals ? (
            <section className="rounded-[6px] border border-line bg-ivory p-6">
              <p className="text-xs text-muted">{tc.tabs.operations} · {tc.op.stages[session.data.stage]}</p>
              <p className="mt-3 text-[1.35rem] leading-tight tracking-[-0.035em]"><bdi>{session.patient_name}</bdi></p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand-deep/60">
                <div className="h-full rounded-full bg-sage" style={{ width: `${Math.min(100, (totals.placed / session.data.target) * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">{tc.op.placed}: <span className="tabular-nums">{formatNumber(totals.placed)}</span> {tc.op.of} <span className="tabular-nums">{formatNumber(session.data.target)}</span></p>
              <button type="button" onClick={() => onOpenTab("operations")} className="btn btn-outline btn-sm mt-5 w-full">{w.continueSession}</button>
            </section>
          ) : null}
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
                  <span className="flex-1">{tab in tc.tabs ? tc.tabs[tab as keyof typeof tc.tabs] : a.tabs[tab as keyof typeof a.tabs]}</span>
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
