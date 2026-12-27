"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  CalendarCheck,
  CalendarDays,
  CirclePlus,
  FileText,
  Images,
  Inbox,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Package,
  RefreshCw,
  ScanLine,
  Search,
  Stethoscope,
  Tally5,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { BrandMark } from "@/components/landing/Brand";
import { LanguageSwitch } from "@/components/landing/SiteHeader";
import { AccountsTab } from "@/components/admin/AccountsTab";
import { AppointmentsTab } from "@/components/admin/AppointmentsTab";
import { DiagnosticsPanel, type SourceFailure } from "@/components/admin/DiagnosticsPanel";
import { DoctorsTab } from "@/components/admin/DoctorsTab";
import { DocumentsTab } from "@/components/admin/DocumentsTab";
import { FollowupsTab } from "@/components/admin/FollowupsTab";
import { LeadsTab } from "@/components/admin/LeadsTab";
import { OperationsTab } from "@/components/admin/OperationsTab";
import { OverviewTab, type WorkspaceTab } from "@/components/admin/OverviewTab";
import { PackagesTab } from "@/components/admin/PackagesTab";
import { PatientsTab } from "@/components/admin/PatientsTab";
import { PhotosTab } from "@/components/admin/PhotosTab";
import { PlannerTab } from "@/components/admin/PlannerTab";
import { QuickSearch } from "@/components/admin/QuickSearch";
import { SuppliesTab } from "@/components/admin/SuppliesTab";
import { WorkspaceGate } from "@/components/admin/WorkspaceGate";
import { isLow, nextCheckpoint } from "@/components/admin/toolsUi";
import { useClinicTools } from "@/components/admin/useClinicTools";
import { readError, type NoticeState } from "@/components/admin/ui";
import { EMPTY_TOOLS, accountTotals, leadNeedsAction, type ClinicRecord, type ClinicTools } from "@/lib/clinicRecords";
import type { DatabaseHealth } from "@/lib/dbHealth";
import { cn } from "@/lib/cn";
import { doctorName, localizeDoctor } from "@/lib/demoTeam";
import { formatDate } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { toolsCopy } from "@/lib/toolsCopy";
import { workspace } from "@/lib/workspace";
import type {
  AppointmentRow,
  ConsentDocumentRow,
  Doctor,
  HairPackage,
  Patient,
} from "@/types/clinic";

type ToolTab = keyof (typeof toolsCopy)["en"]["tabs"];

const NAV: { key: WorkspaceTab; icon: LucideIcon; group: "clinic" | "doctor" | "manage" }[] = [
  { key: "overview", icon: LayoutDashboard, group: "clinic" },
  { key: "leads", icon: Inbox, group: "clinic" },
  { key: "appointments", icon: CalendarDays, group: "clinic" },
  { key: "patients", icon: Users, group: "clinic" },
  { key: "accounts", icon: Banknote, group: "clinic" },
  { key: "operations", icon: Tally5, group: "doctor" },
  { key: "planner", icon: ScanLine, group: "doctor" },
  { key: "followups", icon: CalendarCheck, group: "doctor" },
  { key: "photos", icon: Images, group: "doctor" },
  { key: "supplies", icon: Package, group: "doctor" },
  { key: "doctors", icon: Stethoscope, group: "manage" },
  { key: "documents", icon: FileText, group: "manage" },
  { key: "packages", icon: Tags, group: "manage" },
];

/** The doctor chosen on the entry screen, kept for this browser tab. */
const DOCTOR_KEY = "nuv_workspace_doctor";
const listeners = new Set<() => void>();
let memoryDoctor: string | null = null;

function readDoctor(): string | null {
  try {
    return window.sessionStorage.getItem(DOCTOR_KEY);
  } catch {
    return memoryDoctor;
  }
}

function writeDoctor(id: string | null) {
  memoryDoctor = id;
  try {
    if (id) window.sessionStorage.setItem(DOCTOR_KEY, id);
    else window.sessionStorage.removeItem(DOCTOR_KEY);
  } catch {
    // Storage can be blocked; memoryDoctor covers this page view.
  }
  listeners.forEach((listener) => listener());
}

function subscribeDoctor(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

interface AdminData {
  appointments: AppointmentRow[];
  patients: Patient[];
  doctors: Doctor[];
  documents: ConsentDocumentRow[];
  packages: HairPackage[];
}

const EMPTY_DATA: AdminData = {
  appointments: [],
  patients: [],
  doctors: [],
  documents: [],
  packages: [],
};

const SOURCES = ["appointments", "patients", "doctors", "documents", "packages"] as const;

class SourceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "SourceError";
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    let code: string | undefined;
    try {
      const body = (await res.json()) as { error?: string; code?: string };
      if (body?.error) message = body.error;
      if (body?.code) code = body.code;
    } catch {
      // keep the status-based message
    }
    throw new SourceError(res.status, message, code);
  }
  return (await res.json()) as T;
}

async function fetchHealth(): Promise<DatabaseHealth | null> {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    return (await res.json()) as DatabaseHealth;
  } catch {
    return null;
  }
}

interface LoadResult {
  data: AdminData;
  tools: ClinicTools;
  failures: Record<string, SourceFailure>;
  health: DatabaseHealth | null;
}

/** Load every clinic source independently so one failure never blanks the rest. */
async function loadAllSources(): Promise<LoadResult> {
  // First: the tools route also creates the demo doctors and visits the rest read.
  const [toolsResult] = await Promise.allSettled([fetchJson<ClinicTools>("/api/workspace")]);
  const requests = {
    appointments: fetchJson<AppointmentRow[]>("/api/appointments?limit=500"),
    patients: fetchJson<Patient[]>("/api/patients?limit=500"),
    doctors: fetchJson<Doctor[]>("/api/doctors?includeInactive=true"),
    documents: fetchJson<ConsentDocumentRow[]>("/api/consents?limit=500"),
    packages: fetchJson<HairPackage[]>("/api/packages?includeInactive=true"),
  } as const;

  const [health, settled] = await Promise.all([
    fetchHealth(),
    Promise.allSettled(SOURCES.map((key) => requests[key])),
  ]);

  const data: AdminData = { ...EMPTY_DATA };
  const failures: Record<string, SourceFailure> = {};
  if (toolsResult.status === "rejected") {
    const reason = toolsResult.reason as SourceError | Error;
    failures.workspace = { status: reason instanceof SourceError ? reason.status : 0, message: reason?.message ?? "Request failed.", code: reason instanceof SourceError ? reason.code : undefined };
  }

  SOURCES.forEach((key, index) => {
    const result = settled[index] as PromiseSettledResult<unknown>;
    if (result.status === "fulfilled") {
      (data as unknown as Record<string, unknown>)[key] = result.value;
      return;
    }
    const reason = result.reason as SourceError | Error;
    failures[key] = {
      status: reason instanceof SourceError ? reason.status : 0,
      message: reason?.message ?? "Request failed.",
      code: reason instanceof SourceError ? reason.code : undefined,
    };
  });

  return { data, tools: toolsResult.status === "fulfilled" ? toolsResult.value : EMPTY_TOOLS, failures, health };
}

export function AdminDashboard({ d, lang, today, locked, startTab = "overview" }: { d: Dictionary; lang: Lang; today: string; locked: boolean; startTab?: WorkspaceTab }) {
  const a = d.admin;
  const w = workspace[lang];
  const tc = toolsCopy[lang];
  const doctorId = useSyncExternalStore<string | null | undefined>(subscribeDoctor, readDoctor, () => undefined);

  const [tab, setTab] = useState<WorkspaceTab>(startTab);
  const [data, setData] = useState<AdminData>(EMPTY_DATA);
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [failures, setFailures] = useState<Record<string, SourceFailure>>({});
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [focusPatient, setFocusPatient] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [diagNotice, setDiagNotice] = useState<NoticeState>(null);
  // Changes when "New booking" is pressed, so the tab opens with its form showing.
  const [bookingKey, setBookingKey] = useState(0);
  const [visitView, setVisitView] = useState<"list" | "week">("list");
  const [focusVisit, setFocusVisit] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const strip = useRef<HTMLDivElement>(null);

  // Ctrl/⌘ + K opens the search from any page of the workspace.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep the open page visible in the phone tab strip, and start each page at its top.
  useEffect(() => {
    const row = strip.current;
    const active = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && active) row.scrollBy({ left: active.getBoundingClientRect().left + active.offsetWidth / 2 - (row.getBoundingClientRect().left + row.clientWidth / 2), behavior: "smooth" });
    window.scrollTo({ top: 0 });
  }, [tab]);

  const loadRef = useRef<() => Promise<void>>(async () => undefined);
  const { tools: rawTools, setTools, api, flush } = useClinicTools(useCallback(() => loadRef.current(), []));

  /** Manual refresh (button + after every create/update/delete in the tabs). */
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadAllSources();
      setData(result.data);
      setTools(result.tools);
      setFailures(result.failures);
      setHealth(result.health);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [setTools]);

  useEffect(() => {
    loadRef.current = loadAll;
  }, [loadAll]);

  /** Save waiting edits before reading everything again. */
  const refresh = useCallback(async () => {
    await flush();
    await loadAll();
  }, [flush, loadAll]);

  // Initial load. State is updated only after the promise settles.
  useEffect(() => {
    let cancelled = false;
    loadAllSources()
      .then((result) => {
        if (cancelled) return;
        setData(result.data);
        setTools(result.tools);
        setFailures(result.failures);
        setHealth(result.health);
      })
      .catch(() => {
        if (!cancelled) setFailures({ health: { status: 0, message: "Network error." } });
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setTools]);

  async function resetDemo(leave = false) {
    if (!window.confirm(leave ? tc.endAsk : tc.resetAsk)) return;
    await flush();
    const res = await fetch("/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reset: true }) }).catch(() => null);
    if (res?.ok && leave) {
      writeDoctor(null);
      window.location.assign("/");
      return;
    }
    setDiagNotice(res?.ok ? null : { tone: "error", text: tc.error });
    await loadAll();
  }

  async function seedDemoData() {
    if (!window.confirm(a.diagnostics.seedConfirm)) return;
    setSeeding(true);
    setDiagNotice(null);
    try {
      const res = await fetch("/api/admin/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "SEED" }),
      });
      if (res.ok) {
        setDiagNotice({ tone: "success", text: a.diagnostics.seedOk });
        await loadAll();
      } else if (res.status === 409) {
        setDiagNotice({ tone: "error", text: a.diagnostics.seedNotEmpty });
      } else {
        setDiagNotice({ tone: "error", text: await readError(res, a.diagnostics.seedFailed) });
      }
    } catch {
      setDiagNotice({ tone: "error", text: a.diagnostics.seedFailed });
    } finally {
      setSeeding(false);
    }
  }

  // Wait for the first load so the panel never flashes while data is in flight.
  const showDiagnostics =
    loaded && (!health || health.status !== "ok" || Object.keys(failures).length > 0);

  // With no database connection a "0" would look like real zero activity.
  const dataKnown = health?.status === "ok" || health?.status === "empty";

  const pendingCount = data.appointments.filter((item) => item.status === "pending" && item.appointment_date >= today).length;
  const labelOf = (key: WorkspaceTab) => (key === "overview" ? w.overview : key in tc.tabs ? tc.tabs[key as ToolTab] : a.tabs[key as keyof typeof a.tabs]);

  // The demo team has English names; everything the visitor typed stays as typed.
  const doctors = useMemo(() => data.doctors.map((item) => localizeDoctor(item, lang)), [data.doctors, lang]);
  const appointments = useMemo(() => data.appointments.map((item) => ({ ...item, doctor_name: doctorName(item.doctor_name, lang) })), [data.appointments, lang]);
  const tools = useMemo(() => {
    const names = (records: ClinicRecord[]) => records.map((item) => ({ ...item, doctor_name: item.doctor_name && doctorName(item.doctor_name, lang) }));
    return Object.fromEntries(Object.entries(rawTools).map(([kind, records]) => [kind, names(records as ClinicRecord[])])) as unknown as ClinicTools;
  }, [rawTools, lang]);
  const doctor = doctors.find((item) => item.id === doctorId) ?? null;
  const followCount = tools.followup.filter((item) => ["late", "due"].includes(nextCheckpoint(item.data, today)?.status ?? "")).length;
  const leadCount = tools.lead.filter((item) => leadNeedsAction(item.data, today)).length;
  const lateCount = tools.account.filter((item) => accountTotals(item.data, today).late.length > 0).length;
  const lowCount = tools.stock.filter((item) => isLow(item.data)).length;

  function newBooking() {
    setFocusVisit(null);
    setBookingKey((key) => key + 1);
    setTab("appointments");
  }

  function openTab(key: WorkspaceTab, view: "list" | "week" = "list") {
    setBookingKey(0);
    setFocusVisit(null);
    setFocusPatient(null);
    setVisitView(view);
    setTab(key);
  }

  function openVisit(id: string) {
    setBookingKey(0);
    setFocusVisit(id);
    setTab("appointments");
  }

  function openPatient(patientId: string) {
    setFocusPatient(patientId);
    setTab("patients");
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    window.location.assign("/admin/login");
  }

  const badge = (key: WorkspaceTab, active: boolean) => {
    const value = key === "appointments" ? pendingCount : key === "followups" ? followCount : key === "supplies" ? lowCount : key === "leads" ? leadCount : key === "accounts" ? lateCount : 0;
    return value > 0 ? (
      <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] tabular-nums", active ? "bg-cream/20" : "bg-warning/15 text-warning")}>
        {value}
      </span>
    ) : null;
  };

  const sideLink =
    "flex w-full items-center gap-2.5 rounded-[6px] px-3.5 py-2.5 text-start text-xs text-muted transition-colors hover:bg-sand hover:text-ink";

  // The chosen doctor is only known in the browser, so the server sends this first.
  if (doctorId === undefined) {
    return (
      <main className="workspace grid min-h-dvh place-items-center bg-cream">
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
          <LoaderCircle size={16} className="animate-spin" />
          {w.workspace} · {a.loading}
        </p>
      </main>
    );
  }

  if (!doctorId) {
    return (
      <WorkspaceGate
        lang={lang}
        doctors={doctors.filter((item) => item.is_active)}
        loaded={loaded}
        stats={loaded && dataKnown ? [appointments.filter((item) => item.appointment_date === today && item.status !== "cancelled").length, followCount, lowCount] : null}
        onEnter={writeDoctor}
      />
    );
  }

  const toolProps = { lang, today, doctor, patients: data.patients, tools, api };

  return (
    <div className="workspace flex min-h-dvh bg-cream">
      {searching ? (
        <QuickSearch
          lang={lang}
          patients={data.patients}
          appointments={appointments}
          pages={NAV.map(({ key, icon }) => ({ label: labelOf(key), icon, open: () => openTab(key) }))}
          onPatient={openPatient}
          onVisit={openVisit}
          onClose={() => setSearching(false)}
        />
      ) : null}
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-e border-line bg-ivory px-5 py-6 lg:flex">
        <Link href="/" aria-label={d.brand.full} className="px-2">
          <BrandMark sub={landing[lang].brandSub} />
        </Link>
        <nav className="no-scrollbar -mx-1 mt-8 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1" aria-label={a.title}>
          {NAV.map(({ key, icon: Icon, group }, index) => {
            const active = tab === key;
            return (
              <div key={key}>
              {NAV[index - 1]?.group !== group ? <p className={cn("px-3.5 pb-1.5 text-[0.6875rem] text-muted", index > 0 && "pt-4")}>{tc.groups[group]}</p> : null}
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => openTab(key)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[6px] px-3.5 py-2.5 text-start text-sm transition-colors duration-300",
                  active ? "bg-ink text-cream" : "text-muted hover:bg-sand hover:text-ink",
                )}
              >
                <Icon size={17} strokeWidth={1.7} className="shrink-0" />
                <span className="flex-1">{labelOf(key)}</span>
                {badge(key, active)}
              </button>
              </div>
            );
          })}
        </nav>
        <div className="mt-4 border-t border-line pt-4">
          {doctor ? (
            <div className="mb-2 flex items-center gap-3 rounded-[6px] border border-line bg-cream p-3">
              <DoctorPhoto url={doctor.avatar_url} name={doctor.full_name} className="h-11 w-11" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium"><bdi>{doctor.full_name}</bdi></p>
                <p className="mt-0.5 truncate text-xs text-muted"><bdi>{doctor.specialty}</bdi></p>
              </div>
            </div>
          ) : null}
          <button type="button" onClick={() => writeDoctor(null)} className={sideLink}>
            <Stethoscope size={14} strokeWidth={1.8} />
            {tc.exit}
          </button>
          {locked ? (
            <button type="button" onClick={() => void signOut()} className={sideLink}>
              <LogOut size={14} strokeWidth={1.8} />
              {w.signOut}
            </button>
          ) : null}
          <Link href="/" className={sideLink}>
            <ArrowLeft size={14} strokeWidth={1.8} className="rtl:rotate-180" />
            {a.backToSite}
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Mobile header */}
        <div className="sticky top-0 z-30 border-b border-line bg-cream lg:hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-3">
            <Link href="/" aria-label={d.brand.full}>
              <BrandMark sub={landing[lang].brandSub} />
            </Link>
            <button type="button" onClick={() => writeDoctor(null)} aria-label={tc.exit} className="ms-auto grid h-10 w-10 place-items-center rounded-full border border-line">
              {doctor ? <DoctorPhoto url={doctor.avatar_url} name={doctor.full_name} className="h-9 w-9" /> : <Stethoscope size={15} strokeWidth={1.8} />}
            </button>
            {locked ? (
              <button type="button" onClick={() => void signOut()} aria-label={w.signOut} className="grid h-9 w-9 place-items-center rounded-full border border-line">
                <LogOut size={14} strokeWidth={1.8} />
              </button>
            ) : null}
          </div>
          <div ref={strip} className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3">
            {NAV.map(({ key, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => openTab(key)}
                  className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs", active ? "border-ink bg-ink text-cream" : "border-line bg-ivory text-muted")}
                >
                  <Icon size={14} strokeWidth={1.8} />
                  {labelOf(key)}
                  {badge(key, active)}
                </button>
              );
            })}
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1480px] px-5 pb-16 pt-6 sm:px-8 lg:px-10 lg:pb-20 lg:pt-9 xl:px-12">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-sm">
                <span className="text-muted">{w.workspace} / </span>
                {labelOf(tab)}
              </p>
              <p className="mt-1 text-xs text-muted">{formatDate(today, lang)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <LanguageSwitch lang={lang} />
              <button type="button" onClick={() => setSearching(true)} aria-label={w.search.open} aria-keyshortcuts="Control+K Meta+K" className="btn btn-outline btn-sm">
                <Search size={14} strokeWidth={1.7} />
                <span className="hidden sm:inline">{w.search.open}</span>
                <kbd dir="ltr" className="hidden text-[0.6875rem] font-normal opacity-60 xl:inline">Ctrl K</kbd>
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()} disabled={loading} aria-label={a.refresh}>
                {loading ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} strokeWidth={1.6} />}
                <span className="hidden xl:inline">{a.refresh}</span>
              </button>
              <button type="button" className="btn btn-dark btn-sm" onClick={newBooking}>
                <CirclePlus size={14} strokeWidth={1.8} />
                {tc.newBooking}
              </button>
            </div>
          </header>

          {locked ? null : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
              <p className="max-w-3xl leading-relaxed">{tc.demoNote}</p>
              <div className="flex gap-5">
                <button type="button" onClick={() => void resetDemo()} className="link-line min-h-8 text-ink">{tc.reset}</button>
                <button type="button" onClick={() => void resetDemo(true)} className="link-line min-h-8 text-ink">{tc.end}</button>
              </div>
            </div>
          )}

          {showDiagnostics ? (
            <div className="mt-6">
              <DiagnosticsPanel
                d={d}
                lang={lang}
                health={health}
                checking={loading}
                failures={failures}
                onRefresh={() => void loadAll()}
                onSeed={() => void seedDemoData()}
                seeding={seeding}
                notice={diagNotice}
              />
            </div>
          ) : null}

          <div className="mt-8">
            {loaded && tab !== "overview" && !(tab in tc.tabs) ? (
              <h1 className="mb-7 text-[2.1rem] leading-[1] tracking-[-0.045em] sm:text-[2.7rem]">{labelOf(tab)}</h1>
            ) : null}
          {!loaded ? (
            <p className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
              <LoaderCircle size={16} className="animate-spin" />
              {a.loading}
            </p>
          ) : tab === "overview" ? (
            <OverviewTab
              d={d}
              lang={lang}
              today={today}
              known={dataKnown}
              appointments={appointments}
              doctors={doctors}
              doctor={doctor}
              tools={tools}
              followCount={followCount}
              lowCount={lowCount}
              leadCount={leadCount}
              lateCount={lateCount}
              onOpenTab={(key) => openTab(key)}
              onOpenWeek={() => openTab("appointments", "week")}
              onOpenPatient={openPatient}
              reload={loadAll}
              demo={!locked}
            />
          ) : tab === "appointments" ? (
            <AppointmentsTab
              key={`${bookingKey}-${focusVisit ?? ""}-${visitView}`}
              startWithForm={bookingKey > 0}
              startView={visitView}
              focusId={focusVisit}
              d={d}
              lang={lang}
              today={today}
              appointments={appointments}
              doctors={doctors}
              patients={data.patients}
              packages={data.packages}
              documents={data.documents}
              reload={loadAll}
              onOpenPatient={openPatient}
              emptyAction={
                health && (health.status === "empty" || health.status === "schema_missing") ? (
                  <button type="button" className="btn btn-primary" onClick={() => void seedDemoData()} disabled={seeding}>
                    {seeding ? <LoaderCircle size={15} className="animate-spin" /> : null}
                    {a.diagnostics.seedButton}
                  </button>
                ) : null
              }
            />
          ) : tab === "patients" ? (
            <PatientsTab
              key={focusPatient ?? "all"}
              d={d}
              lang={lang}
              patients={data.patients}
              appointments={appointments}
              reload={loadAll}
              focusPatientId={focusPatient}
            />
          ) : tab === "operations" ? (
            <OperationsTab {...toolProps} />
          ) : tab === "planner" ? (
            <PlannerTab {...toolProps} />
          ) : tab === "followups" ? (
            <FollowupsTab {...toolProps} />
          ) : tab === "photos" ? (
            <PhotosTab {...toolProps} locked={locked} />
          ) : tab === "leads" ? (
            <LeadsTab {...toolProps} locked={locked} reload={refresh} />
          ) : tab === "accounts" ? (
            <AccountsTab {...toolProps} />
          ) : tab === "supplies" ? (
            <SuppliesTab {...toolProps} />
          ) : tab === "doctors" ? (
            <DoctorsTab d={d} lang={lang} doctors={data.doctors} reload={loadAll} />
          ) : tab === "documents" ? (
            <DocumentsTab
              d={d}
              lang={lang}
              documents={data.documents}
              patients={data.patients}
              appointments={appointments}
              reload={loadAll}
            />
          ) : (
            <PackagesTab d={d} lang={lang} packages={data.packages} reload={loadAll} />
          )}
          </div>
        </main>
      </div>
    </div>
  );
}
