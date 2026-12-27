"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { WorkspaceTab } from "@/components/admin/OverviewTab";
import { growthCopy } from "@/lib/growthCopy";
import type { Lang } from "@/lib/i18n";

const STEPS = ["leads", "operations", "photos", "accounts"] as const satisfies readonly WorkspaceTab[];

/** Four things worth trying first, for a doctor who opens the demo alone. */
export function DemoTour({ lang, onOpenTab }: { lang: Lang; onOpenTab: (tab: WorkspaceTab) => void }) {
  const t = growthCopy[lang].tour;
  const row = "group flex w-full items-start gap-4 py-4 text-start";
  const body = (index: number, title: string, text: string) => (
    <>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/25 text-xs tabular-nums transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-cream">{index}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-muted">{text}</span>
      </span>
      <ArrowUpRight size={14} strokeWidth={1.8} className="mt-1 shrink-0 text-muted rtl:-scale-x-100" />
    </>
  );
  return (
    <section className="mt-6 rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
      <h2 className="text-[1.6rem] leading-none tracking-[-0.045em]">{t.title}</h2>
      <p className="mt-2.5 text-xs text-muted">{t.lead}</p>
      <ol className="mt-3 grid gap-x-8 md:grid-cols-2 xl:grid-cols-3">
        <li className="border-t border-line"><Link href="/assessment" className={row}>{body(1, t.request.title, t.request.text)}</Link></li>
        {STEPS.map((tab, index) => (
          <li key={tab} className="border-t border-line"><button type="button" onClick={() => onOpenTab(tab)} className={row}>{body(index + 2, t[tab].title, t[tab].text)}</button></li>
        ))}
      </ol>
    </section>
  );
}
