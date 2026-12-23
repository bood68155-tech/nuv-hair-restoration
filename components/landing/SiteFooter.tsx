import { ArrowUpRight } from "lucide-react";
import type { Dictionary, Lang } from "@/lib/i18n";

export function SiteFooter({ d }: { d: Dictionary; lang: Lang }) {
  const f = d.footer;
  const links = [
    { href: "#about", label: d.nav.about },
    { href: "#techniques", label: d.nav.techniques },
    { href: "#calculator", label: d.nav.calculator },
    { href: "#results", label: d.nav.results },
    { href: "#book", label: d.nav.book },
  ];

  return (
    <footer className="bg-ink text-canvas">
      <div className="shell">
        <div className="grid gap-12 py-16 lg:grid-cols-12 lg:gap-10 lg:py-20">
          <div className="lg:col-span-5">
            <div className="flex items-baseline gap-4">
              <span className="font-en text-3xl font-semibold leading-none tracking-[-0.05em]">{d.brand.short}</span>
              <span className="text-base font-medium">{d.brand.full}</span>
            </div>
            <p className="mt-6 max-w-sm text-sm leading-[1.95] text-canvas/65">{f.tagline}</p>
            <a href="#book" className="btn mt-8 border-canvas bg-canvas text-ink hover:bg-canvas/90">
              {d.hero.primaryCta}
              <ArrowUpRight size={16} strokeWidth={1.6} />
            </a>
          </div>

          <nav className="lg:col-span-2 lg:col-start-7" aria-label={f.exploreTitle}>
            <h2 className="label-en text-canvas/50">{f.exploreTitle}</h2>
            <ul className="mt-5 space-y-3">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="link-line text-sm text-canvas/85 hover:text-canvas">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-2">
            <h2 className="label-en text-canvas/50">{f.clinicTitle}</h2>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-canvas/65">
              {f.clinicItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="label-en text-canvas/50">{f.contactTitle}</h2>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-canvas/65">
              {f.contactItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Oversized wordmark */}
        <div className="hairline-t border-canvas/15 pt-6" aria-hidden>
          <span className="font-en block select-none text-[22vw] font-semibold leading-[0.8] tracking-[-0.06em] text-canvas/[0.07]">
            {f.bigWord}
          </span>
        </div>

        <div className="flex flex-col gap-4 border-t border-canvas/15 py-6 text-xs leading-6 text-canvas/55 lg:flex-row lg:items-center lg:justify-between">
          <p>{f.rights}</p>
          <p className="max-w-xl lg:text-center">{f.disclaimer}</p>
          <a href="/admin" className="label-en link-line w-fit text-canvas/80 hover:text-canvas">
            {f.adminLink} ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
