"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { setSmoothScrollPaused } from "@/components/landing/Motion";
import { BrandMark } from "@/components/landing/Brand";
import { Go } from "@/components/landing/Pieces";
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
      className={cn("lang-switch site-label hover-line", pending && "opacity-50", className)}
    >
      {t.switchLabel}
    </button>
  );
}

export function SiteHeader({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const pathname = usePathname();
  const inner = pathname !== "/";
  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);
  const { openBooking } = useBooking();
  const [scrolled, setScrolled] = useState(false);
  const solid = scrolled || inner;
  const [away, setAway] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Over the hero the bar is part of the picture. Below it, the bar leaves on the way down and returns on the way up.
  useEffect(() => {
    let last = window.scrollY;
    const update = () => {
      const now = window.scrollY;
      const past = now > window.innerHeight * 0.8;
      setScrolled(past);
      if (Math.abs(now - last) > 6) {
        setAway(past && now > last);
        last = now;
      }
    };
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

  return (
    <header
      className={cn(
        "site-header fixed inset-x-0 top-0 z-50 transition-[transform,background-color,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] focus-within:translate-y-0",
        solid || menuOpen ? "bg-cream text-ink" : "bg-transparent text-cream",
        away && !menuOpen && "-translate-y-full",
      )}
    >
      <div className="mx-auto flex h-[4.4rem] w-full max-w-[1760px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-[2.9vw]">
        <Link href="/" aria-label={t.homeLabel}>
          <BrandMark light={!solid && !menuOpen} />
        </Link>

        <nav aria-label={t.footerPages} className="ms-auto hidden items-center gap-4 whitespace-nowrap lg:flex xl:gap-7">
          {t.nav.map((link) => (
            <Link key={link.href} href={link.href} aria-current={current(link.href)} className="site-label hover-line">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-4 whitespace-nowrap ps-2 lg:flex xl:gap-7 xl:ps-8">
          <LanguageSwitch lang={lang} />
          <Link href="/admin" className="site-label hover-line">
            {t.clinic}
          </Link>
          <button type="button" onClick={openBooking} className="site-link">{t.book} <Go /></button>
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
          "absolute inset-x-0 top-full h-[calc(100dvh-4.4rem)] overflow-y-auto bg-cream text-ink px-5 pb-10 pt-6 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-8 lg:hidden",
          menuOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0",
        )}
      >
        <nav aria-label={t.footerPages} className="flex flex-col">
          {t.nav.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current(link.href)}
              onClick={() => setMenuOpen(false)}
              className="site-heading border-b border-ink/15 py-4"
            >
              {link.label}
            </Link>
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
