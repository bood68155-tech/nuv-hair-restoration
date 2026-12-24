"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { setSmoothScrollPaused } from "@/components/landing/Motion";
import { BrandMark } from "@/components/landing/shared";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

/** Holds the booking form. The browser's own dialog gives focus trapping, Escape and the backdrop. */
export function BookingDialog({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = landing[lang];
  const { bookingOpen, openBooking, closeBooking } = useBooking();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (bookingOpen && !node.open) node.showModal();
    if (!bookingOpen && node.open) node.close();
    setSmoothScrollPaused(bookingOpen);
    document.documentElement.style.overflow = bookingOpen ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [bookingOpen]);

  // Links that point at #book (older pages, shared URLs) open the form too.
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#book") openBooking();
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [openBooking]);

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="booking-title"
      onClose={closeBooking}
      onClick={(event) => {
        if (event.target === dialog.current) closeBooking();
      }}
    >
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
        <div className="flex items-center gap-4">
          <BrandMark sub={t.brandSub} />
          <span className="hidden h-4 w-px bg-line-dark sm:block" />
          <span className="eyebrow hidden text-muted sm:block">{t.dialogTag}</span>
        </div>
        <button
          type="button"
          onClick={closeBooking}
          aria-label={t.close}
          className="grid h-10 w-10 place-items-center rounded-full border border-line transition-colors hover:border-ink hover:bg-ink hover:text-cream"
        >
          <X size={17} strokeWidth={1.8} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
        {children}
      </div>
    </dialog>
  );
}
