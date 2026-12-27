import Link from "next/link";
import { GUIDES } from "@/components/landing/photoGuides";
import { Go, RiseText } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { CASE_TYPES, PHOTO_ANGLES } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

/** Short way into the photo assessment. The form has its own page. */
export function AssessmentTeaser({ lang }: { lang: Lang }) {
  const t = landing[lang].assessment;
  return (
    <section id="assessment" className="scroll-mt-10 bg-sand">
      <div className={cn(WRAP, "grid gap-12 py-24 md:py-32 lg:grid-cols-12 lg:gap-5")}>
        <div className="lg:col-span-5">
          <RiseText className="site-heading max-w-[20ch]" text={t.title} />
          <p className="site-body mt-4 max-w-[46ch] text-muted">{t.lead}</p>
          <div aria-hidden className="mt-10 grid max-w-md grid-cols-5 gap-2 sm:gap-3">
            {PHOTO_ANGLES.map((angle) => (
              <span key={angle} className="grid aspect-[4/5] place-items-center bg-cream">
                <svg viewBox="0 0 120 120" className="w-4/5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{GUIDES[angle]}</svg>
              </span>
            ))}
          </div>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <h3 className="site-label text-muted">{t.caseTitle}</h3>
          <ul className="mt-4 border-t border-ink/20">
            {CASE_TYPES.map((item) => (
              <li key={item} className="border-b border-ink/20">
                <Link href={`/assessment?case=${item}`} className="group flex items-start justify-between gap-6 py-6">
                  <span>
                    <span className="site-title block">{t.cases[item].title}</span>
                    <span className="site-body mt-2 block max-w-[52ch] text-muted">{t.cases[item].body}</span>
                  </span>
                  <span className="site-title transition-transform duration-500 group-hover:translate-x-2 rtl:group-hover:-translate-x-2"><Go /></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
