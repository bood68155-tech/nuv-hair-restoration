"use client";

import Link from "next/link";
import { useState } from "react";
import { Ltr } from "@/components/Ltr";
import { Go, RiseText } from "@/components/landing/Pieces";
import { HeadStage } from "@/components/three/HeadStage";
import { cn } from "@/lib/cn";
import { HAIR_TYPE_STAGE, HAIR_TYPES, hasPlan, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { WRAP } from "@/lib/wrap";

/** Home page: the 3D head with the list of types beside it. The full tour is the gallery on /hair-types. */
export function HairTypesExplorer({ lang }: { lang: Lang }) {
  const t = hairTypesCopy[lang];
  const [type, setType] = useState<HairType>("temples");
  const copy = t.types[type];

  return (
    <section id="hair-types" className="bg-sand">
      <div className={cn(WRAP, "py-20 md:py-28")}>
        <div className="mb-10 grid gap-4 lg:grid-cols-12 lg:gap-5">
            <RiseText className="site-heading lg:col-span-6" text={t.teaserTitle} />
            <p className="site-body max-w-[48ch] text-muted lg:col-span-5 lg:col-start-8">{t.teaserLead}</p>
          </div>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-5">
          <HeadStage lang={lang} type={type} withPlan={hasPlan(type)} className="h-[24rem] sm:h-[34rem] lg:col-span-7 lg:h-[min(46rem,calc(100svh-8rem))]" />

          <div className="flex flex-col lg:col-span-5 lg:col-start-8">
            <h3 className="site-label text-muted">{t.pick}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 border-t border-ink/20 lg:grid-cols-1 lg:gap-x-0">
              {HAIR_TYPES.map((item, index) => (
                <li key={item} className="border-b border-ink/20">
                  <button
                    type="button"
                    aria-pressed={item === type}
                    onClick={() => setType(item)}
                    className={cn("flex min-h-12 w-full items-center gap-3 text-start transition-[padding,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]", item === type ? "lg:ps-3" : "text-muted hover:text-ink")}
                  >
                    <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full border border-current", item === type && "bg-current")} />
                    <span className="site-title flex-1 py-2">{t.types[item].name}</span>
                    <span aria-hidden className="site-label hidden text-muted tabular-nums lg:block"><Ltr>{HAIR_TYPE_STAGE[item] ?? "—"}</Ltr></span>
                    <span className="sr-only">{index + 1}/{HAIR_TYPES.length}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div aria-live="polite" className="mt-6 lg:min-h-[6.5rem]">
              <p className="site-body max-w-[48ch]">{copy.short}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4">
              <Link href={`/hair-types/${type}`} className="site-link">{t.details} <Go /></Link>
              <Link href="/hair-types" className="site-link">{t.teaserCta} <Go /></Link>
            </div>
            <p className="mt-6 text-[13px] leading-relaxed text-muted">{t.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
