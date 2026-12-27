"use client";

import Link from "next/link";
import { Reveal } from "@/components/landing/Motion";
import { Go, RiseText } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

/** Who does each step of the session, and what to ask any clinic before paying a deposit. */
export function TrustSection({ lang }: { lang: Lang }) {
  const t = landing[lang].trust;
  return (
    <section id="who" className="scroll-mt-10 bg-ink text-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-5">
          <div className="lg:col-span-4">
            <RiseText className="site-heading max-w-[16ch]" text={t.title} />
            <p className="site-body mt-4 max-w-[42ch] text-cream/75">{t.lead}</p>
          </div>
          <Reveal className="lg:col-span-7 lg:col-start-6">
            <table className="w-full text-start">
              <caption className="sr-only">{t.title}</caption>
              <thead className="site-label text-cream/65">
                <tr className="border-b border-cream/20">
                  <th scope="col" className="pb-3 text-start font-normal">{t.step}</th>
                  <th scope="col" className="w-20 pb-3 text-center font-normal sm:w-32">{t.doctor}</th>
                  <th scope="col" className="w-20 pb-3 text-center font-normal sm:w-32">{t.team}</th>
                </tr>
              </thead>
              <tbody>
                {t.steps.map(([step, who]) => (
                  <tr key={step} className="border-b border-cream/20">
                    <th scope="row" className="site-body py-4 pe-4 text-start font-normal">{step}</th>
                    {(["doctor", "team"] as const).map((role) => {
                      const on = who === role || who === "both";
                      return (
                        <td key={role} className="text-center">
                          <span aria-hidden className={cn("inline-block h-3 w-3 rounded-full", on ? "bg-cream" : "border border-cream/30")} />
                          <span className="sr-only">{on ? t.yes : t.no}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-[13px] leading-relaxed text-cream/65">{t.note}</p>
          </Reveal>
        </div>

        <div className="mt-20 grid gap-10 md:mt-28 lg:grid-cols-12 lg:gap-5">
          <div className="lg:col-span-4">
            <h3 className="site-heading max-w-[18ch]">{t.askTitle}</h3>
            <p className="site-body mt-4 max-w-[42ch] text-cream/75">
              {t.askLead}{" "}
              <a href="https://ishrs.org/2025-practice-census-results/" target="_blank" rel="noreferrer" className="underline underline-offset-4">{t.source}</a>
            </p>
            <Link href="/assessment" className="site-link mt-8">{t.cta} <Go /></Link>
          </div>
          <ul className="grid border-t border-cream/20 sm:grid-cols-2 sm:gap-x-5 lg:col-span-7 lg:col-start-6">
            {t.questions.map((question) => <li key={question} className="site-body border-b border-cream/20 py-5">{question}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
