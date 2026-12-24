"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { BrandMark } from "@/components/landing/shared";
import { Photo } from "@/components/landing/Photo";
import { LanguageSwitch } from "@/components/landing/SiteHeader";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { toolsCopy } from "@/lib/toolsCopy";
import type { Doctor } from "@/types/clinic";

/** First screen of the workspace: pick a doctor and step in. */
export function WorkspaceGate({ lang, doctors, loaded, stats, onEnter }: { lang: Lang; doctors: Doctor[]; loaded: boolean; stats: number[] | null; onEnter: (id: string) => void }) {
  const t = toolsCopy[lang].gate;
  const [picked, setPicked] = useState<string | null>(null);
  const doctor = doctors.find((item) => item.id === picked) ?? doctors[0] ?? null;

  return (
    <main className="min-h-dvh bg-cream p-3 sm:p-5">
      <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-[1520px] overflow-hidden rounded-[6px] border border-line bg-ivory sm:min-h-[calc(100dvh-2.5rem)] lg:grid-cols-[1.04fr_0.96fr]">
        <div className="relative hidden lg:block">
          <Photo name="theatre" alt="" fill priority sizes="52vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-ink/20" />
          <BrandMark light sub={landing[lang].brandSub} className="absolute start-10 top-10 text-cream" />
          <div className="absolute inset-x-0 bottom-0 p-12 text-cream">
            <p className="max-w-xl text-[3.2rem] leading-[1] tracking-[-0.045em]">{t.line}</p>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-cream/20 pt-5 text-xs text-cream/75">
              {t.points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </div>
        </div>

        <div className="flex min-w-0 flex-col p-6 sm:p-10 xl:p-14">
          <div className="flex items-center justify-between gap-4">
            <BrandMark sub={landing[lang].brandSub} className="lg:hidden" />
            <LanguageSwitch lang={lang} className="ms-auto" />
            <Link href="/" className="link-quiet">
              <ArrowLeft size={13} strokeWidth={1.8} className="rtl:rotate-180" />
              {t.back}
            </Link>
          </div>

          <div className="my-auto w-full max-w-[33rem] py-10">
            <p className="text-xs text-muted">{t.tag}</p>
            <h1 className="mt-4 text-[2.65rem] leading-[1] tracking-[-0.045em] sm:text-[3.4rem]">
              {t.title[0]}
              <br />
              <span className="text-muted">{t.title[1]}</span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-[1.75] text-muted">{t.lead}</p>

            <p className="mt-8 text-xs text-muted">{t.enterAs}</p>
            {doctors.length > 0 ? (
              <div role="radiogroup" aria-label={t.enterAs} className="mt-2 space-y-2">
                {doctors.map((item) => {
                  const active = item.id === doctor?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPicked(item.id)}
                      className={cn("flex w-full items-center gap-3.5 rounded-[6px] border p-2.5 pe-4 text-start transition-colors duration-300", active ? "border-ink bg-cream" : "border-line bg-cream/40 hover:border-ink/30")}
                    >
                      <DoctorPhoto url={item.avatar_url} name={item.full_name} className="h-12 w-12" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.full_name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{item.specialty}</span>
                      </span>
                      <span aria-hidden className={cn("grid h-6 w-6 place-items-center rounded-full border", active ? "border-ink bg-ink text-cream" : "border-line-dark text-transparent")}>
                        <Check size={12} strokeWidth={2.4} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : loaded ? null : (
              <p role="status" className="mt-2 rounded-[6px] border border-line px-4 py-10 text-center text-sm text-muted">{t.loading}</p>
            )}

            <button type="button" disabled={!loaded} onClick={() => onEnter(doctor?.id ?? "guest")} className="btn btn-dark mt-6 w-full">
              <span className="truncate">{doctor ? `${t.enter} ${doctor.full_name}` : toolsCopy[lang].signedIn}</span>
              <ArrowRight size={16} strokeWidth={1.8} className="shrink-0 rtl:rotate-180" />
            </button>
            <p className="mt-3 text-center text-xs text-muted">{t.note}</p>

            {stats ? (
              <dl className="mt-8 grid grid-cols-3 gap-3 border-t border-line pt-5">
                {stats.map((value, index) => (
                  <div key={t.stats[index]} className="flex flex-col-reverse justify-end">
                    <dt className="mt-1.5 text-xs text-muted">{t.stats[index]}</dt>
                    <dd className="text-2xl leading-none tracking-[-0.045em] tabular-nums">{formatNumber(value)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
