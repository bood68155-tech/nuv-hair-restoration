"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

/**
 * The wordmark and the booking link sit on the page and scroll away with it.
 * Only the centred menu box stays: it narrows after the first scroll and opens
 * downwards into the navigation list.
 */
export function SiteHeader({ d, lang }: { d: Dictionary; lang: Lang }) {
  const t = landing[lang];
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  const links = [
    { href: "#about", label: d.nav.about },
    { href: "#techniques", label: d.nav.techniques },
    { href: "#calculator", label: d.nav.calculator },
    { href: "#results", label: d.nav.results },
    { href: "#questions", label: t.faqLabel },
    { href: "#book", label: d.nav.book },
  ];

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <header>
      <div className="shell absolute inset-x-0 top-0 z-40 flex h-[108px] items-center justify-between sm:h-[116px]">
        <a href="#top" className="font-en text-[26px] font-semibold leading-none tracking-[-0.06em]" aria-label={d.brand.full}>
          NUV
        </a>
        <div className="flex items-center gap-5">
          <span className="hidden sm:block">
            <LanguageToggle lang={lang} label={d.nav.langLabel} />
          </span>
          <a href="#book" className="link-line text-[15px]">
            {t.talk}
          </a>
        </div>
      </div>

      <div ref={box} className={`menu-box ${compact ? "is-compact" : ""} ${open ? "is-open" : ""}`}>
        <button
          ref={toggle}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="site-menu"
          className="flex h-10 w-full items-center justify-between gap-6 px-4 text-[15px]"
        >
          <span>{open ? t.close : d.nav.menu}</span>
          <span className="menu-lines" aria-hidden>
            <span />
            <span />
          </span>
        </button>
        <div id="site-menu" className="menu-panel" inert={!open}>
          <div className="min-h-0 overflow-hidden">
            <nav aria-label={d.nav.menu} className="px-4 pb-4 pt-5">
              <ul className="space-y-1">
                {links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} onClick={() => setOpen(false)} className="block py-1 text-[22px] leading-snug transition-opacity hover:opacity-50">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex items-center justify-between gap-4 border-t border-line pt-4 text-sm">
                <a href="/admin" className="link-line">
                  {d.nav.admin}
                  <ArrowUpRight size={13} strokeWidth={1.6} className="icon-flip" />
                </a>
                <LanguageToggle lang={lang} label={d.nav.langLabel} />
              </div>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
