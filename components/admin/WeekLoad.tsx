"use client";

import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { addDaysISO, formatWeekday, isClosedDay } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import type { AppointmentRow } from "@/types/clinic";

/** Visits per day for the coming week, confirmed under waiting. */
export function WeekLoad({ lang, today, appointments, onOpen }: { lang: Lang; today: string; appointments: AppointmentRow[]; onOpen: () => void }) {
  const w = workspace[lang];
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDaysISO(today, index);
    const visits = appointments.filter((item) => item.appointment_date === date && item.status !== "cancelled");
    const pending = visits.filter((item) => item.status === "pending").length;
    return { date, pending, confirmed: visits.length - pending, total: visits.length };
  });
  const max = Math.max(4, ...days.map((day) => day.total));
  const height = (count: number) => `${(count / max) * 100}%`;

  return (
    <section className="rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[1.6rem] leading-none tracking-[-0.045em]">{w.week.title}</h2>
        <button type="button" onClick={onOpen} className="link-quiet">
          {w.week.show}
          <ArrowRight size={13} strokeWidth={1.8} className="rtl:rotate-180" />
        </button>
      </div>
      <ul className="mt-4 flex gap-5 text-xs text-muted">
        <li className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-sage" />{w.week.confirmed}</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[#c08a45]" />{w.week.pending}</li>
      </ul>
      <ol className="mt-6 grid grid-cols-7 gap-2 sm:gap-4">
        {days.map((day) => {
          const closed = day.total === 0 && isClosedDay(day.date);
          return (
            <li key={day.date} className="min-w-0 text-center">
              <span className="sr-only">{`${formatWeekday(day.date, lang)}: ${closed ? w.week.closed : `${w.week.visits(day.total)}، ${w.week.confirmed} ${day.confirmed}، ${w.week.pending} ${day.pending}`}`}</span>
              <div aria-hidden>
                <div className="flex h-32 flex-col justify-end">
                  <p className={cn("mb-1.5 text-sm tabular-nums", day.total === 0 && "text-muted")}>{closed ? "" : day.total}</p>
                  {day.pending > 0 ? <div className="mx-auto w-full max-w-11 rounded-t-[3px] bg-[#c08a45]" style={{ height: height(day.pending) }} /> : null}
                  {day.confirmed > 0 ? <div className={cn("mx-auto w-full max-w-11 bg-sage", day.pending > 0 ? "mt-0.5" : "rounded-t-[3px]")} style={{ height: height(day.confirmed) }} /> : null}
                </div>
                <div className="border-t border-line-dark pt-2">
                  <p className={cn("truncate text-[0.6875rem] sm:text-xs", day.date === today ? "font-medium text-ink" : "text-muted")}>{day.date === today ? w.visits.today : formatWeekday(day.date, lang, "short")}</p>
                  <p className="mt-0.5 truncate text-xs tabular-nums text-muted">{closed ? w.week.closed : Number(day.date.slice(8))}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
