"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LockKeyholeOpen,
  LogOut,
  RefreshCw,
  Stethoscope,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BrandMark } from "@/components/landing/shared";
import { LanguageSwitch } from "@/components/landing/SiteHeader";
import { AppointmentsTab } from "@/components/admin/AppointmentsTab";
import { DiagnosticsPanel, type SourceFailure } from "@/components/admin/DiagnosticsPanel";
import { DoctorsTab } from "@/components/admin/DoctorsTab";
import { DocumentsTab } from "@/components/admin/DocumentsTab";
import { OverviewTab, type WorkspaceTab } from "@/components/admin/OverviewTab";
import { PackagesTab } from "@/components/admin/PackagesTab";
import { PatientsTab } from "@/components/admin/PatientsTab";
import { readError, type NoticeState } from "@/components/admin/ui";
import type { DatabaseHealth } from "@/lib/dbHealth";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { workspace } from "@/lib/workspace";
import type {
  AppointmentRow,
  ConsentDocumentRow,
  Doctor,
  HairPackage,
  Patient,
} from "@/types/clinic";

const NAV: { key: WorkspaceTab; icon: LucideIcon }[] = [
  { key: "overview", icon: LayoutDashboard },
  { key: "appointments", icon: CalendarDays },
  { key: "patients", icon: Users },
  { key: "doctors", icon: Stethoscope },
  { key: "documents", icon: FileText },
  { key: "packages", icon: Tags },
];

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
  failures: Record<string, SourceFailure>;
  health: DatabaseHealth | null;
}

/** Load every clinic source independently so one failure never blanks the rest. */
async function loadAllSources(): Promise<LoadResult> {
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

  return { data, failures, health };
}

export function AdminDashboard({ d, lang, today, locked }: { d: Dictionary; lang: Lang; today: string; locked: boolean }) {
  const a = d.admin;
  const w = workspace[lang];

  const [tab, setTab] = useState<WorkspaceTab>("overview");
  const [data, setData] = useState<AdminData>(EMPTY_DATA);
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [failures, setFailures] = useState<Record<string, SourceFailure>>({});
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [focusPatient, setFocusPatient] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [diagNotice, setDiagNotice] = useState<NoticeState>(null);

  /** Manual refresh (button + after every create/update/delete in the tabs). */
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadAllSources();
      setData(result.data);
      setFailures(result.failures);
      setHealth(result.health);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  // Initial load. State is updated only after the promise settles.
  useEffect(() => {
    let cancelled = false;
    loadAllSources()
      .then((result) => {
        if (cancelled) return;
        setData(result.data);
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
  }, []);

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
  const labelOf = (key: WorkspaceTab) => (key === "overview" ? w.overview : a.tabs[key]);

  function openPatient(patientId: string) {
    setFocusPatient(patientId);
    setTab("patients");
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    window.location.assign("/admin/login");
  }

  const badge = (key: WorkspaceTab, active: boolean) =>
    key === "appointments" && pendingCount > 0 ? (
      <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] tabular-nums", active ? "bg-cream/20" : "bg-warning/15 text-warning")}>
        {pendingCount}
      </span>
    ) : null;

  const sideLink =
    "flex w-full items-center gap-2.5 rounded-[6px] px-3.5 py-2.5 text-start text-xs text-muted transition-colors hover:bg-sand hover:text-ink";

  return (
    <div className="workspace flex min-h-dvh bg-cream">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-e border-line bg-ivory px-5 py-6 lg:flex">
        <Link href="/" aria-label={d.brand.full} className="px-2">
          <BrandMark sub={landing[lang].brandSub} />
        </Link>
        <nav className="mt-10 space-y-1" aria-label={a.title}>
          {NAV.map(({ key, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setTab(key)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[6px] px-3.5 py-3 text-start text-sm transition-colors duration-300",
                  active ? "bg-ink text-cream" : "text-muted hover:bg-sand hover:text-ink",
                )}
              >
                <Icon size={17} strokeWidth={1.7} className="shrink-0" />
                <span className="flex-1">{labelOf(key)}</span>
                {badge(key, active)}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto pt-6">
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
            {locked ? (
              <button type="button" onClick={() => void signOut()} aria-label={w.signOut} className="grid h-9 w-9 place-items-center rounded-full border border-line">
                <LogOut size={14} strokeWidth={1.8} />
              </button>
            ) : null}
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3">
            {NAV.map(({ key, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(key)}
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
          <header className="flex items-center justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-sm">
                <span className="text-muted">{w.workspace} / </span>
                {labelOf(tab)}
              </p>
              <p className="mt-1 text-xs text-muted">{formatDate(today, lang)}</p>
            </div>
            <div className="flex items-center gap-4">
              <LanguageSwitch lang={lang} />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadAll()} disabled={loading}>
                {loading ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} strokeWidth={1.6} />}
                {a.refresh}
              </button>
            </div>
          </header>

          {locked ? null : (
            <div className="mt-6 flex items-start gap-3 rounded-[6px] border border-warning/30 bg-warning/5 px-5 py-4 text-sm">
              <LockKeyholeOpen size={16} strokeWidth={1.7} className="mt-0.5 shrink-0 text-warning" />
              <p>
                <span className="font-medium">{w.openTitle}</span> <span className="text-ink/75">{w.openBody}</span>
              </p>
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
            {loaded && tab !== "overview" ? (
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
              appointments={data.appointments}
              patients={data.patients}
              doctors={data.doctors}
              onOpenTab={setTab}
              onOpenPatient={openPatient}
              reload={loadAll}
            />
          ) : tab === "appointments" ? (
            <AppointmentsTab
              d={d}
              lang={lang}
              today={today}
              appointments={data.appointments}
              doctors={data.doctors}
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
              d={d}
              lang={lang}
              patients={data.patients}
              appointments={data.appointments}
              reload={loadAll}
              focusPatientId={focusPatient}
            />
          ) : tab === "doctors" ? (
            <DoctorsTab d={d} lang={lang} doctors={data.doctors} reload={loadAll} />
          ) : tab === "documents" ? (
            <DocumentsTab
              d={d}
              lang={lang}
              documents={data.documents}
              patients={data.patients}
              appointments={data.appointments}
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
