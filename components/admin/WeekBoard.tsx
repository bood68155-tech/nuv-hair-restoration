"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { addDaysISO, formatDate, formatWeekday, isClosedDay } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import type { AppointmentRow, AppointmentStatus } from "@/types/clinic";

const TILE: Record<AppointmentStatus, string> = {
  pending: "border-warning/35 bg-warning/10 hover:border-warning",
  confirmed: "border-sage/30 bg-sage/10 hover:border-sage",
  completed: "border-line bg-sand text-muted hover:border-line-dark",
  cancelled: "border-line text-muted line-through hover:border-line-dark",
};

/** Seven days side by side; on a phone the days run down the page. */
export function WeekBoard({ lang, today, start, items, selected, onStart, onSelect }: {
  lang: Lang;
  today: string;
  start: string;
  items: AppointmentRow[];
  selected: string | null;
  onStart: (start: string) => void;
  onSelect: (id: string) => void;
}) {
  const v = workspace[lang].visits;
  const days = Array.from({ length: 7 }, (_, index) => addDaysISO(start, index));
  const arrow = "grid h-10 w-10 place-items-center rounded-full border border-line transition-colors hover:border-ink";
  return (
    <section className="@container overflow-hidden rounded-[6px] border border-line bg-ivory">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <h2 className="text-base font-medium">{formatDate(days[0], lang)} – {formatDate(days[6], lang)}</h2>
        <div className="flex items-center gap-2">
          {start !== today ? <button type="button" className="link-quiet me-2" onClick={() => onStart(today)}>{v.back}</button> : null}
          <button type="button" aria-label={v.prev} onClick={() => onStart(addDaysISO(start, -7))} className={arrow}><ChevronLeft size={16} strokeWidth={1.7} className="rtl:rotate-180" /></button>
          <button type="button" aria-label={v.next} onClick={() => onStart(addDaysISO(start, 7))} className={arrow}><ChevronRight size={16} strokeWidth={1.7} className="rtl:rotate-180" /></button>
        </div>
      </div>
      <ol className="divide-y divide-line @3xl:grid @3xl:grid-cols-7 @3xl:divide-x @3xl:divide-y-0">
        {days.map((day) => {
          const visits = items.filter((item) => item.appointment_date === day).sort((a, b) => a.time_slot.localeCompare(b.time_slot));
          const closed = isClosedDay(day);
          return (
            <li key={day} className={cn("grid min-w-0 grid-cols-[4.5rem_1fr] gap-3 p-4 @3xl:block @3xl:min-h-[19rem] @3xl:p-2.5", closed && visits.length === 0 && "bg-sand/40")}>
              <div className={cn("@3xl:mb-3 @3xl:border-b @3xl:border-line @3xl:pb-2.5 @3xl:pt-1", day === today && "@3xl:border-ink")}>
                <p className={cn("text-xs", day === today ? "font-medium" : "text-muted")}>{day === today ? v.today : formatWeekday(day, lang)}</p>
                <p className="mt-0.5 text-lg leading-none tabular-nums">{Number(day.slice(8))}</p>
              </div>
              {visits.length === 0 ? (
                <p className="self-center text-xs text-muted">{closed ? v.closed : v.free}</p>
              ) : (
                <ul className="space-y-1.5">
                  {visits.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-pressed={selected === item.id}
                        onClick={() => onSelect(item.id)}
                        className={cn("block w-full rounded-[4px] border px-2.5 py-2 text-start text-xs leading-[1.5] transition-colors", TILE[item.status], selected === item.id && "!border-ink ring-1 ring-ink")}
                      >
                        <span className="block font-medium tabular-nums"><Ltr>{item.time_slot}</Ltr></span>
                        <span className="block truncate"><bdi>{item.patient_name}</bdi></span>
                        <span className="block truncate text-muted"><bdi>{item.doctor_name}</bdi></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
