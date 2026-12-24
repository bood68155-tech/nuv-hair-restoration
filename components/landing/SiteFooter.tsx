import { ArrowUpRight } from "lucide-react";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

export function SiteFooter({ d, lang, whatsapp }: { d: Dictionary; lang: Lang; whatsapp: string | null }) {
  const f = d.footer;
  const t = landing[lang];
  const links = [
    { href: "#about", label: d.nav.about },
    { href: "#techniques", label: d.nav.techniques },
    { href: "#calculator", label: d.nav.calculator },
    { href: "#results", label: d.nav.results },
    { href: "#track", label: t.track.title },
    { href: "#book", label: d.nav.book },
  ];

  return (
    <footer className="bg-deep text-deep-ink">
      <div className="shell flex min-h-[92svh] flex-col justify-between gap-16 pb-6 pt-28 lg:pt-14">
        <div className="grid gap-12 text-[15px] lg:grid-cols-12 lg:gap-8">
          <nav className="lg:col-span-3" aria-label={f.exploreTitle}>
            <ul className="space-y-2.5">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="link-line">{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="lg:col-span-4 lg:col-start-6 lg:pt-14">
            <p className="max-w-[36ch] text-lg leading-[1.7]">{f.tagline}</p>
            <p className="mt-6 max-w-[48ch] text-sm leading-[1.75] opacity-70">{f.disclaimer}</p>
          </div>
          <div className="space-y-2.5 lg:col-span-2 lg:col-start-11 lg:text-end">
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noreferrer" className="link-line">
                {t.whatsapp}
                <ArrowUpRight size={15} strokeWidth={1.5} className="icon-flip" />
              </a>
            ) : null}
            <p>{t.hours}</p>
            <a href="/admin" className="link-line">
              {f.adminLink}
              <ArrowUpRight size={15} strokeWidth={1.5} className="icon-flip" />
            </a>
          </div>
        </div>

        <div>
          {/* Drawn letters, so the word fills the width at every screen size. */}
          <svg viewBox="0 0 1000 300" className="block w-full" role="img" aria-label="NUV" fill="currentColor">
            <path d="M0 300V0h66l166 196V0h62v300h-66L62 104v196z" />
            <path d="M344 0h64v170c0 50 24 76 70 76s70-26 70-76V0h64v172c0 84-50 128-134 128s-134-44-134-128z" />
            <path d="M642 0h72l108 224L930 0h70L856 300h-70z" />
          </svg>
          <p className="mt-6 text-sm opacity-70">{f.rights}</p>
        </div>
      </div>
    </footer>
  );
}
