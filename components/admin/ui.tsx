"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";

export type NoticeState = { tone: "success" | "error" | "info"; text: string } | null;

export function FormField({
  label,
  htmlFor,
  error,
  className = "",
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-danger">
          <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({ notice }: { notice: NoticeState }) {
  if (!notice) return null;
  const styles: Record<"success" | "error" | "info", string> = {
    success: "border-success/40 bg-success/5 text-success",
    error: "border-danger/40 bg-danger/5 text-danger",
    info: "border-line bg-wash text-muted",
  };
  const Icon = notice.tone === "success" ? CircleCheck : notice.tone === "error" ? CircleAlert : Info;
  return (
    <div
      role={notice.tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 border p-3.5 text-sm leading-6 ${styles[notice.tone]}`}
    >
      <Icon size={15} strokeWidth={1.6} className="mt-1 shrink-0" />
      <span>{notice.text}</span>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-line bg-surface ${className}`}>
      {title || action ? (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          {title ? <h2 className="text-base font-medium">{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

/**
 * A table on wide screens. On narrow ones each row turns into a card (see .stack-table),
 * and every cell shows its column name, copied here from the header.
 */
export function TableWrap({ children, minWidth = "lg:min-w-[920px]" }: { children: ReactNode; minWidth?: string }) {
  const ref = useRef<HTMLTableElement>(null);
  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    const names = [...table.querySelectorAll("thead th")].map((cell) => cell.textContent ?? "");
    table.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row) => {
      if (row.cells.length !== names.length) return;
      [...row.cells].forEach((cell, index) => {
        if (cell.dataset.label !== names[index]) cell.dataset.label = names[index];
      });
    });
  });
  return (
    <div className="overflow-x-auto rounded-[6px] border border-line bg-surface">
      <table ref={ref} className={`stack-table w-full ${minWidth} text-start text-sm`}>{children}</table>
    </div>
  );
}

export function Th({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={`whitespace-nowrap border-b border-line bg-canvas/70 px-4 py-3 text-start text-xs font-medium text-muted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`border-b border-line px-4 py-3.5 align-top ${className}`}>{children}</td>;
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 border border-line bg-surface px-5 py-10 sm:items-center sm:px-8 sm:py-14 sm:text-center">
      <span aria-hidden className="block h-1.5 w-1.5 bg-ink" />
      <h3 className="text-base font-medium">{title}</h3>
      <p className="max-w-md text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-muted">
        {text}
      </td>
    </tr>
  );
}

/** Extract a readable message from an API error response. */
export async function readError(res: Response, fallback: string): Promise<string> {
  const raw: unknown = await res.json().catch(() => null);
  if (raw && typeof raw === "object") {
    const data = raw as { details?: Record<string, string[]>; error?: string };
    if (data.details) {
      const first = Object.values(data.details)[0]?.[0];
      if (first) return first;
    }
    if (typeof data.error === "string" && data.error) return data.error;
  }
  return fallback;
}

export const adminLabelCls = "block text-sm font-medium";
export const adminErrorCls = "mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-danger";
