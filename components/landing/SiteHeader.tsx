"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import type { Dictionary, Lang } from "@/lib/i18n";

export function SiteHeader({ d, lang }: { d: Dictionary; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const links = [
    { href: "#about", label: d.nav.about },
    { href: "#techniques", label: d.nav.techniques },
    { href: "#calculator", label: d.nav.calculator },
    { href: "#results", label: d.nav.results },
    { href: "#book", label: d.nav.book },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas">
      <div className="shell flex h-16 items-center justify-between gap-4 lg:h-20">
        <a href="#top" className="flex shrink-0 items-center gap-3" aria-label={d.brand.full}>
          <span className="font-en text-[26px] font-semibold leading-none tracking-[-0.05em]">NUV</span>
          <span className="hidden border-s border-line ps-3 sm:block">
            <span className="block text-[13px] font-medium leading-tight">{d.brand.full}</span>
            <span className="label-en mt-1 block text-muted">{d.brand.tagline}</span>
          </span>
        </a>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="link-line text-sm text-ink/80 hover:text-ink">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <a href="/admin" className="link-line hidden text-sm text-muted hover:text-ink md:inline-flex">
            {d.nav.admin}
          </a>
          <LanguageToggle lang={lang} label={d.nav.langLabel} />
          <a href="#book" className="btn btn-primary btn-sm hidden sm:inline-flex">
            {d.nav.book}
          </a>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center border border-line lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label={d.nav.menu}
            aria-expanded={open}
          >
            {open ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-line bg-canvas lg:hidden">
          <nav className="shell flex flex-col py-3" aria-label="Mobile">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-line py-3.5 text-base last:border-b-0"
              >
                {link.label}
                <span className="label-en text-muted">↗</span>
              </a>
            ))}
            <a
              href="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between py-3.5 text-sm text-muted"
            >
              {d.nav.admin}
              <span className="label-en">/admin</span>
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
