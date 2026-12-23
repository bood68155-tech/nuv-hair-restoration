"use client";

import { Database, LoaderCircle, RefreshCw, Sprout } from "lucide-react";
import { Notice, type NoticeState } from "@/components/admin/ui";
import type { DatabaseHealth, DatabaseHealthCode, HealthStageKey } from "@/lib/dbHealth";
import { formatNumber } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";

export interface SourceFailure {
  status: number;
  message: string;
  code?: string;
}

interface Props {
  d: Dictionary;
  lang: Lang;
  health: DatabaseHealth | null;
  checking: boolean;
  failures: Record<string, SourceFailure>;
  onRefresh: () => void;
  onSeed: () => void;
  seeding: boolean;
  notice: NoticeState;
}

const STAGE_ORDER: HealthStageKey[] = ["env", "connect", "schema", "data"];

function statusLabel(d: Dictionary, health: DatabaseHealth): string {
  const t = d.admin.diagnostics;
  switch (health.status) {
    case "ok":
      return t.statusOk;
    case "empty":
      return t.statusEmpty;
    case "not_configured":
      return t.statusNotConfigured;
    case "schema_missing":
      return t.statusSchemaMissing;
    default:
      return health.code === "DB_AUTH_FAILED" ? t.statusAuthFailed : t.statusUnreachable;
  }
}

function toneClass(health: DatabaseHealth): string {
  if (health.status === "ok") return "border-success/50 text-success";
  if (health.status === "empty") return "border-warning/50 text-warning";
  return "border-danger/50 text-danger";
}

export function DiagnosticsPanel({
  d,
  lang,
  health,
  checking,
  failures,
  onRefresh,
  onSeed,
  seeding,
  notice,
}: Props) {
  const t = d.admin.diagnostics;
  const c = d.admin.common;
  const failedSources = Object.entries(failures);

  const steps: string[] = health ? t.steps[health.code as DatabaseHealthCode] ?? [] : [];
  const canSeed = health !== null && (health.status === "empty" || health.status === "schema_missing");
  const tables = health?.tables ?? [];

  return (
    <section className="border border-line bg-surface" aria-labelledby="diag-title">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <span className="label-en flex items-center gap-2 text-muted">
            <Database size={13} strokeWidth={1.6} />
            {t.title}
          </span>
          <h2 id="diag-title" className="mt-2 text-lg font-medium">
            {health ? statusLabel(d, health) : t.checking}
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted">{t.lead}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {health ? (
            <span className={`chip chip-dot ${toneClass(health)}`}>
              {health.status === "ok" ? t.stageOk : t.stageFailed}
            </span>
          ) : null}
          <button type="button" className="btn btn-outline btn-sm" onClick={onRefresh} disabled={checking}>
            {checking ? (
              <LoaderCircle size={13} className="animate-spin" />
            ) : (
              <RefreshCw size={13} strokeWidth={1.6} />
            )}
            {checking ? t.checking : t.rerun}
          </button>
        </div>
      </header>

      {/* Stage strip: env → connect → schema → data */}
      <ol className="grid grid-cols-1 border-b border-line sm:grid-cols-2 lg:grid-cols-4">
        {STAGE_ORDER.map((key, index) => {
          const stage = health?.stages.find((item) => item.key === key);
          const state = stage?.state ?? "skipped";
          return (
            <li
              key={key}
              className={`min-w-0 border-line px-4 py-4 sm:px-6 ${
                index > 0 ? "border-t sm:border-t-0 sm:border-s" : ""
              } ${index === 2 ? "sm:border-t lg:border-t-0" : ""} ${index === 3 ? "sm:border-t lg:border-t-0" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="label-en text-muted">
                  {String(index + 1).padStart(2, "0")} · {t.stages[key]}
                </span>
                <span
                  aria-hidden
                  className={`block h-1.5 w-1.5 shrink-0 ${
                    state === "ok" ? "bg-success" : state === "failed" ? "bg-danger" : "bg-line-strong"
                  }`}
                />
              </div>
              <p className="mt-2 text-sm font-medium">
                {state === "ok" ? t.stageOk : state === "failed" ? t.stageFailed : t.stageSkipped}
              </p>
              {stage?.detail ? (
                <p className="font-en mt-1 break-words text-xs leading-5 text-muted" dir="ltr">
                  {stage.detail}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Facts: env var, host, latency, tables */}
      {health ? (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 border-b border-line px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="min-w-0">
            <dt className="label-en text-muted">{t.envVar}</dt>
            <dd className="font-en mt-1 break-all text-sm" dir="ltr">
              {health.envVar ?? t.envMissing}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-en text-muted">{t.target}</dt>
            <dd className="font-en mt-1 break-all text-sm" dir="ltr">
              {health.target ? `${health.target.host} / ${health.target.database}` : c.shed}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-en text-muted">{t.latency}</dt>
            <dd className="font-en mt-1 text-sm">
              {health.latencyMs === null ? c.shed : `${formatNumber(health.latencyMs)} ms`}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-en text-muted">{t.checkedAt}</dt>
            <dd className="font-en mt-1 text-sm" dir="ltr">
              {new Date(health.checkedAt).toLocaleTimeString(lang === "ar" ? "ar-SA-u-nu-latn" : "en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </dd>
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-4">
            <dt className="label-en text-muted">{t.rows}</dt>
            <dd className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {tables.map((table) => (
                <span key={table.name} className="inline-flex items-center gap-2 text-sm">
                  <span className="font-en text-xs text-muted" dir="ltr">
                    {table.name}
                  </span>
                  <span
                    className={`font-en text-sm font-medium ${
                      table.exists ? "" : health.status === "schema_missing" ? "text-danger" : "text-muted"
                    }`}
                  >
                    {table.exists
                      ? table.rows === null
                        ? c.shed
                        : formatNumber(table.rows)
                      : health.status === "schema_missing"
                        ? t.stageFailed
                        : c.shed}
                  </span>
                </span>
              ))}
            </dd>
          </div>
        </dl>
      ) : null}

      {/* Details + steps */}
      {health?.error ? (
        <div className="border-b border-line px-4 py-4 sm:px-6">
          <p className="label-en text-muted">{t.errorLabel}</p>
          <p className="font-en mt-1.5 break-words text-sm leading-6" dir="ltr">
            {health.error.message}
            {health.error.code ? <span className="text-muted"> · {health.error.code}</span> : null}
          </p>
        </div>
      ) : null}

      {steps.length > 0 ? (
        <div className="border-b border-line px-4 py-5 sm:px-6">
          <p className="label-en text-muted">{t.stepsTitle}</p>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3 py-3">
                <span className="font-en mt-0.5 text-xs text-muted" dir="ltr">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 break-words text-sm leading-6">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted">{t.docsHint}</p>
        </div>
      ) : null}

      {/* Per-source failures when the database itself is healthy */}
      {health && (health.status === "ok" || health.status === "empty") && failedSources.length > 0 ? (
        <div className="border-b border-line px-4 py-4 sm:px-6">
          <p className="label-en text-muted">{t.partialTitle}</p>
          <ul className="mt-2 space-y-1.5">
            {failedSources.map(([source, failure]) => (
              <li key={source} className="text-sm leading-6">
                <span className="font-en text-xs text-muted" dir="ltr">
                  {source}
                </span>
                {" — "}
                <span className="font-en" dir="ltr">
                  {failure.code ? `${failure.code} (${failure.status})` : `${failure.status}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Guarded demo data loader */}
      {canSeed ? (
        <div className="flex flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <p className="label-en text-muted">{t.seedTitle}</p>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted">{t.seedBody}</p>
          </div>
          <button type="button" className="btn btn-primary shrink-0" onClick={onSeed} disabled={seeding}>
            {seeding ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              <Sprout size={15} strokeWidth={1.6} />
            )}
            {seeding ? t.seedRunning : t.seedButton}
          </button>
        </div>
      ) : null}

      {notice ? (
        <div className="px-4 pb-5 sm:px-6">
          <Notice notice={notice} />
        </div>
      ) : null}
    </section>
  );
}
