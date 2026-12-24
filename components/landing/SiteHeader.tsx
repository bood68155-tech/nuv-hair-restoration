"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { setSmoothScrollPaused } from "@/components/landing/Motion";
import { BrandMark } from "@/components/landing/shared";
import { cn } from "@/lib/cn";
import { CLINIC_PHONE } from "@/lib/clinic";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { LANG_COOKIE, LANG_COOKIE_VALUE_MAX_AGE } from "@/lib/langCookie";

function writeLanguage(next: Lang) {
  document.cookie = `${LANG_COOKIE}=${next};path=/;max-age=${LANG_COOKIE_VALUE_MAX_AGE};samesite=lax`;
}

export function LanguageSwitch({ lang, className }: { lang: Lang; className?: string }) {
  const t = landing[lang];
  const next: Lang = lang === "ar" ? "en" : "ar";
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      lang={next}
      aria-label={t.switchAria}
      disabled={pending}
      onClick={() => {
        writeLanguage(next);
        start(() => router.refresh());
      }}
      className={cn("lang-switch eyebrow transition-opacity hover:opacity-55", pending && "opacity-50", className)}
    >
      {t.switchLabel}
    </button>
  );
}

export function SiteHeader({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const { openBooking } = useBooking();
  const [solid, setSolid] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const update = () => setSolid(window.scrollY > window.innerHeight * 0.72);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    setSmoothScrollPaused(menuOpen);
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const arrow = <ArrowUpRight size={12} strokeWidth={1.6} className="rtl:-scale-x-100" />;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b border-ink/80 transition-colors duration-500",
        solid || menuOpen ? "bg-cream" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-[4.4rem] w-full max-w-[1600px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-[3.75rem]">
        <a href="#top" aria-label={t.homeLabel}>
          <BrandMark sub={t.brandSub} />
        </a>

        <nav aria-label={t.footerPages} className="hidden items-center gap-9 lg:flex">
          {t.nav.map((link) => (
            <a key={link.href} href={link.href} className="eyebrow transition-opacity hover:opacity-55">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-8 lg:flex">
          <LanguageSwitch lang={lang} />
          <Link href="/admin" className="eyebrow transition-opacity hover:opacity-55">
            {t.clinic}
          </Link>
          <button type="button" onClick={openBooking} className="eyebrow inline-flex items-center gap-1.5 transition-opacity hover:opacity-55">
            {t.book}
            {arrow}
          </button>
        </div>

        <LanguageSwitch lang={lang} className="ms-auto p-2 lg:hidden" />
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? t.closeMenu : t.openMenu}
          className="relative grid h-10 w-10 place-items-center lg:hidden"
        >
          <span className={cn("absolute h-px w-6 bg-current transition-transform duration-500", menuOpen ? "rotate-45" : "-translate-y-[3px]")} />
          <span className={cn("absolute h-px w-6 bg-current transition-transform duration-500", menuOpen ? "-rotate-45" : "translate-y-[3px]")} />
        </button>
      </div>

      <div
        id="mobile-menu"
        data-lenis-prevent
        inert={!menuOpen}
        className={cn(
          "absolute inset-x-0 top-full h-[calc(100dvh-4.4rem)] overflow-y-auto bg-cream px-5 pb-10 pt-6 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-8 lg:hidden",
          menuOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0",
        )}
      >
        <nav aria-label={t.footerPages} className="flex flex-col">
          {t.nav.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="border-b border-ink/20 py-4 text-[2.4rem] leading-none tracking-[-0.045em]"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              openBooking();
            }}
            className="btn btn-dark w-full"
          >
            {t.book}
            <ArrowUpRight size={15} strokeWidth={1.6} className="rtl:-scale-x-100" />
          </button>
          <Link href="/admin" className="btn btn-outline w-full">
            {t.clinic}
            <ArrowRight size={15} strokeWidth={1.6} className="rtl:rotate-180" />
          </Link>
        </div>
        <p className="mt-8 text-sm leading-relaxed text-muted">
          {t.address.join(" · ")}
          <br />
          <span dir="ltr">{CLINIC_PHONE}</span>
        </p>
      </div>
    </header>
  );
}
