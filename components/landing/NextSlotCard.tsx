"use client";

import { ArrowUpRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import type { NextSlot } from "@/lib/availability";
import { formatDate } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

/** Opening status plus the first free consultation, which fills the booking form in one tap. */
export function NextSlotCard({ lang, open, next }: { lang: Lang; open: boolean; next: NextSlot | null }) {
  const t = landing[lang];
  const { requestSlot } = useBooking();

  function take() {
    if (!next) return;
    requestSlot({ doctorId: next.doctorId, date: next.date, slot: next.slot });
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 border-t border-line pt-5 text-sm">
      <div>
        <p className="flex items-center gap-2 font-medium">
          <span className={`h-2 w-2 ${open ? "bg-success" : "bg-line-strong"}`} aria-hidden />
          {open ? t.open : t.closed}
        </p>
        <p className="mt-1 text-muted">{t.hours}</p>
      </div>
      {next ? (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <p>
            <span className="block text-muted">{t.nextSlot}</span>
            <span className="mt-1 block font-medium">
              {formatDate(next.date, lang)} · <Ltr>{next.slot}</Ltr>
            </span>
          </p>
          <button type="button" onClick={take} className="btn btn-primary btn-sm">
            {t.takeSlot}
            <ArrowUpRight size={14} strokeWidth={1.6} className="icon-flip" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
