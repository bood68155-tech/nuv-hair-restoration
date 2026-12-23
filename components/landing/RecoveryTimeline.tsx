import type { CSSProperties } from "react";
import { Ltr } from "@/components/Ltr";
import { SectionLabel } from "@/components/SectionLabel";
import type { Dictionary, Lang } from "@/lib/i18n";

/** Four documented recovery stages: Month 1, 3, 6 and 12. */
export function RecoveryTimeline({ d }: { d: Dictionary; lang: Lang }) {
  const t = d.timeline;

  return (
    <section id="results" className="border-b border-line py-20 lg:py-28">
      <div className="shell">
        <SectionLabel index={t.index} label={t.eyebrow} accent={t.eyebrowAccent} />

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end" data-reveal>
          <h2 className="display-lg lg:col-span-7">{t.title}</h2>
          <p className="text-base leading-8 text-muted lg:col-span-5">{t.lead}</p>
        </div>

        <ol className="mt-14 grid border-t border-line md:grid-cols-2 xl:grid-cols-4">
          {t.stages.map((stage, index) => {
            const isLastInRow = index % 2 === 1;
            const mobileTop = index > 0;
            return (
              <li
                key={t.months[index]}
                data-reveal
                style={{ "--reveal-delay": `${index * 80}ms` } as CSSProperties}
                className={`group relative flex flex-col border-b border-line py-8 md:px-7 xl:border-b-0 xl:border-s xl:first:border-s-0 xl:first:ps-0 xl:last:pe-0 ${
                  isLastInRow ? "md:border-s md:pe-0" : "md:ps-0 xl:ps-7"
                } ${!isLastInRow ? "md:pe-7" : ""} ${mobileTop ? "" : ""} xl:py-10`}
              >
                {/* Progress marker */}
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 shrink-0 bg-ink transition-transform duration-500 group-hover:scale-150" aria-hidden />
                  <span className="label-en text-muted">{t.monthsAccent[index]}</span>
                  <span className="label-en ms-auto text-muted">
                    <Ltr>0{index + 1} / 04</Ltr>
                  </span>
                </div>

                <span className="font-en mt-8 block text-5xl font-light leading-none tracking-[-0.04em] lg:text-6xl">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <h3 className="mt-6 text-xl font-medium lg:text-2xl">{t.months[index]}</h3>
                <p className="mt-1 text-sm font-medium text-muted">{stage.title}</p>
                <p className="mt-4 text-sm leading-[1.95] text-muted">{stage.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
