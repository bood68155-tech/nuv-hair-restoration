"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { AppointmentsTab } from "@/components/admin/AppointmentsTab";
import { DiagnosticsPanel, type SourceFailure } from "@/components/admin/DiagnosticsPanel";
import { DoctorsTab } from "@/components/admin/DoctorsTab";
import { DocumentsTab } from "@/components/admin/DocumentsTab";
import { PackagesTab } from "@/components/admin/PackagesTab";
import { PatientsTab } from "@/components/admin/PatientsTab";
import { Notice, readError, type NoticeState } from "@/components/admin/ui";
import type { DatabaseHealth } from "@/lib/dbHealth";
import { formatNumber } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import type {
  AppointmentRow,
  ConsentDocumentRow,
  Doctor,
  HairPackage,
  Patient,
} from "@/types/clinic";

type TabKey = "appointments" | "patients" | "doctors" | "documents" | "packages";

const TAB_KEYS: TabKey[] = ["appointments", "patients", "doctors", "documents", "packages"];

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
type SourceKey = (typeof SOURCES)[number];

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

export function AdminDashboard({ d, lang, today }: { d: Dictionary; lang: Lang; today: string }) {
  const a = d.admin;

  const [tab, setTab] = useState<TabKey>("appointments");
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

  const kpis = useMemo(() => {
    const pending = data.appointments.filter((item) => item.status === "pending").length;
    const confirmed = data.appointments.filter((item) => item.status === "confirmed").length;
    const grafts = data.appointments
      .filter((item) => item.status !== "cancelled")
      .reduce((sum, item) => sum + (item.estimated_max_grafts || 0), 0);
    const activeDoctors = data.doctors.filter((doc) => doc.is_active).length;
    const show = (value: number) => (dataKnown ? formatNumber(value) : "—");
    return [
      { key: "pending", label: a.kpis.pending, value: show(pending) },
      { key: "confirmed", label: a.kpis.confirmed, value: show(confirmed) },
      { key: "grafts", label: a.kpis.grafts, value: show(grafts) },
      { key: "doctors", label: a.kpis.doctors, value: show(activeDoctors) },
    ];
  }, [data, a.kpis, dataKnown]);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Admin top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-canvas">
        <div className="shell flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label={d.brand.full}>
            <span className="font-en text-2xl font-semibold leading-none tracking-[-0.05em]">NUV</span>
            <span className="hidden border-s border-line ps-3 text-[13px] font-medium sm:block">{a.brand}</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/" className="link-line hidden text-sm text-muted hover:text-ink sm:inline-flex">
              {a.backToSite}
            </Link>
            <LanguageToggle lang={lang} label={d.nav.langLabel} />
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadAll()} disabled={loading}>
              {loading ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <RefreshCw size={14} strokeWidth={1.6} />
              )}
              {a.refresh}
            </button>
          </div>
        </div>
      </header>

      <main className="shell flex-1 py-10 lg:py-14">
        {/* Heading */}
        <div className="flex flex-col gap-4">
          <span className="label-en text-muted">NUV / CLINIC ADMIN</span>
          <h1 className="display-md mt-1">{a.title}</h1>
          <p className="max-w-xl text-sm leading-7 text-muted">{a.lead}</p>
        </div>

        {/* KPI summary bar */}
        <dl className="mt-9 grid grid-cols-2 border border-line bg-surface lg:grid-cols-4">
          {kpis.map((kpi, index) => (
            <div
              key={kpi.key}
              className={`border-line px-4 py-6 sm:px-6 lg:py-7 ${
                index % 2 === 1 ? "border-s" : ""
              } ${index > 1 ? "border-t lg:border-t-0" : ""} ${index > 0 ? "lg:border-s" : ""}`}
            >
              <dt className="text-xs leading-5 text-muted">{kpi.label}</dt>
              <dd className="font-en mt-2 text-3xl font-medium tracking-tight lg:text-4xl">{kpi.value}</dd>
            </div>
          ))}
        </dl>

        {showDiagnostics ? (
          <div className="mt-8">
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

        {/* Tabs */}
        <div
          role="tablist"
          aria-label={a.title}
          className="mt-10 flex flex-nowrap gap-x-1 overflow-x-auto border-b border-line"
        >
          {TAB_KEYS.map((key) => {
            const active = tab === key;
            const counts: Record<TabKey, number> = {
              appointments: data.appointments.length,
              patients: data.patients.length,
              doctors: data.doctors.length,
              documents: data.documents.length,
              packages: data.packages.length,
            };
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`admin-tab-${key}`}
                aria-selected={active}
                aria-controls={`admin-panel-${key}`}
                onClick={() => setTab(key)}
                className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3.5 text-sm transition-colors sm:px-4 ${
                  active
                    ? "border-ink font-medium text-ink"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {a.tabs[key]}
                <span
                  className={`font-en px-1.5 py-0.5 text-[10px] leading-none ${
                    active ? "bg-ink text-canvas" : "bg-wash text-muted"
                  }`}
                >
                  {dataKnown ? counts[key] : "—"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-8" role="tabpanel" id={`admin-panel-${tab}`} aria-labelledby={`admin-tab-${tab}`}>
          {!loaded ? (
            <p className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
              <LoaderCircle size={16} className="animate-spin" />
              {a.loading}
            </p>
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
              onOpenPatient={(patientId) => {
                setFocusPatient(patientId);
                setTab("patients");
              }}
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

      <footer className="border-t border-line py-6">
        <div className="shell flex flex-col gap-2 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>{d.footer.rights}</span>
          <Link href="/" className="link-line w-fit hover:text-ink">
            {a.backToSite}
          </Link>
        </div>
      </footer>
    </div>
  );
}
