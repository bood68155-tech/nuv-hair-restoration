"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import type { Dictionary, Lang } from "@/lib/i18n";

/**
 * Haven-style quiet header: wordmark left, a single centred menu pill, and a
 * plain talk/book link on the right. The pill opens a full-screen editorial
 * menu instead of a crowded navigation bar.
 */
export function SiteHeader({ d, lang }: { d: Dictionary; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const links = [
    { href: "#about", label: d.nav.about },
    { href: "#techniques", label: d.nav.techniques },
    { href: "#calculator", label: d.nav.calculator },
    { href: "#results", label: d.nav.results },
    { href: "#book", label: d.nav.book },
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas">
      <div className="shell grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 lg:h-20">
        <a href="#top" className="flex shrink-0 items-center gap-3" aria-label={d.brand.full}>
          <span className="font-en text-[24px] font-semibold leading-none tracking-[-0.05em] lg:text-[26px]">
            NUV
          </span>
          <span className="hidden border-s border-line ps-3 md:block">
            <span className="block text-[12px] font-medium leading-tight">{d.brand.full}</span>
            <span className="label-en mt-1 block text-muted">{d.brand.tagline}</span>
          </span>
        </a>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={d.nav.menu}
          className="menu-pill group inline-flex h-10 items-center gap-3 border border-line px-4 text-[13px] font-medium transition-colors hover:border-line-strong sm:px-5"
        >
          <span>{open ? <X size={15} strokeWidth={1.5} /> : d.nav.menu}</span>
          <span className="flex w-6 flex-col gap-[3px]" aria-hidden>
            <span className="h-px w-full bg-ink" />
            <span className="h-px w-full bg-ink" />
            <span className="h-px w-full bg-ink" />
          </span>
        </button>

        <div className="flex items-center justify-end gap-3 sm:gap-5">
          <LanguageToggle lang={lang} label={d.nav.langLabel} />
          <a
            href="#book"
            onClick={() => setOpen(false)}
            className="link-line hidden text-sm text-ink sm:inline-flex"
          >
            {d.nav.book}
            <ArrowUpRight size={13} strokeWidth={1.6} />
          </a>
        </div>
      </div>

      {open ? (
        <div
          id="site-menu"
          className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-line bg-canvas lg:top-20"
        >
          <div className="shell grid min-h-full gap-12 py-10 lg:grid-cols-12 lg:py-16">
            <nav className="lg:col-span-8" aria-label={d.nav.menu}>
              <ul>
                {links.map((link, index) => (
                  <li key={link.href} className="border-b border-line">
                    <a
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="group flex items-baseline justify-between gap-6 py-5 sm:py-6"
                    >
                      <span className="flex items-baseline gap-4 sm:gap-6">
                        <span className="label-en text-muted">0{index + 1}</span>
                        <span className="display-md transition-opacity group-hover:opacity-60">
                          {link.label}
                        </span>
                      </span>
                      <ArrowUpRight
                        size={18}
                        strokeWidth={1.4}
                        className="icon-flip shrink-0 text-muted transition-transform duration-500 group-hover:-translate-y-1"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex flex-col justify-between gap-10 border-t border-line pt-8 lg:col-span-3 lg:col-start-10 lg:border-t-0 lg:pt-0">
              <div>
                <p className="dot-heading text-muted">{d.brand.full}</p>
                <p className="mt-4 max-w-xs text-sm leading-7 text-muted">{d.footer.tagline}</p>
              </div>
              <div className="space-y-3">
                <a
                  href="/admin"
                  className="link-line flex text-sm text-ink"
                  aria-label={d.nav.admin}
                >
                  {d.nav.admin}
                  <ArrowUpRight size={13} strokeWidth={1.6} />
                </a>
                <a href="#book" onClick={() => setOpen(false)} className="link-line flex text-sm text-ink">
                  {d.hero.primaryCta}
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
