/**
 * Clinic opening hours and contact settings used by the public site.
 * Hours match the footer copy: Saturday to Thursday, 09:00 to 21:00.
 */
export const OPEN_MINUTES = 9 * 60;
export const CLOSE_MINUTES = 21 * 60;
/** 0 = Sunday … 5 = Friday. */
const CLOSED_WEEKDAY = 5;

export interface ClinicNow {
  /** YYYY-MM-DD in the clinic's time zone. */
  date: string;
  minutes: number;
}

/** Current date and minute of the day where the clinic is, not where the server runs. */
export function clinicNow(now: Date = new Date()): ClinicNow {
  const timeZone = process.env.CLINIC_TIME_ZONE?.trim() || "Asia/Gaza";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function isWorkingDay(isoDate: string): boolean {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay() !== CLOSED_WEEKDAY;
}

export function isClinicOpen({ date, minutes }: ClinicNow): boolean {
  return isWorkingDay(date) && minutes >= OPEN_MINUTES && minutes < CLOSE_MINUTES;
}

/** Public contact details, the same as on the NUV Aesthetics site. */
export const CLINIC_PHONE = "+970 599 608 181";
export const CLINIC_EMAIL = "bood68155@gmail.com";

/** wa.me link, or null until the clinic sets WHATSAPP_NUMBER. */
export function whatsappUrl(message: string): string | null {
  const digits = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
