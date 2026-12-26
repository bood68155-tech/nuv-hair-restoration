import type { Lang } from "@/lib/i18n";

/** Format a USD amount. Always shows the currency as USD to match DB pricing. */
export function formatUsd(value: number | string | null | undefined): string {
  const amount = typeof value === "string" ? Number(value) : value;
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-US");
}

/**
 * Format a date (YYYY-MM-DD string, ISO timestamp or Date) without timezone drift
 * for calendar dates. Accepts Date objects because the database driver returns
 * DATE and TIMESTAMPTZ columns as Date instances in Server Components.
 */
export function formatDate(value: string | Date | null | undefined, lang: Lang = "ar"): string {
  if (!value) return "—";

  let datePart: string;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "—";
    datePart = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  } else {
    datePart = value.slice(0, 10);
  }

  const [y, m, d] = datePart.split("-").map(Number);
  if (!y || !m || !d) return typeof value === "string" ? value : "—";
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined, lang: Lang = "ar"): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "—";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Today's date as YYYY-MM-DD using the local calendar. */
export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Add days to a YYYY-MM-DD date and return YYYY-MM-DD. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, (d ?? 1) + days));
  return date.toISOString().slice(0, 10);
}

/** Month key (YYYY-MM) for a date. */
export function monthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const DURATION_WORDS: [string, string][] = [
  ["جلسة واحدة", "One session"],
  ["جلسات", "sessions"],
  ["ساعات", "hours"],
  ["ساعة", "hour"],
  ["دقيقة", "minutes"],
];

/** Package durations are stored in Arabic; swap the usual words for the English page. */
export function formatDuration(label: string, lang: Lang): string {
  if (lang === "ar") return label;
  return DURATION_WORDS.reduce((text, [ar, en]) => text.replace(ar, en), label);
}

/** Weekday name of a YYYY-MM-DD date. */
export function formatWeekday(iso: string, lang: Lang, style: "short" | "long" = "long"): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-u-ca-gregory-nu-latn" : "en-GB", { weekday: style, timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

/** The clinic is closed on Fridays. */
export function isClosedDay(iso: string): boolean {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay() === 5;
}
