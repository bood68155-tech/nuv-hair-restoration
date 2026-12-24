import type { CSSProperties } from "react";
import { RecoveryTracker } from "@/components/landing/RecoveryTracker";
import { SectionIntro } from "@/components/SectionIntro";
import type { Dictionary, Lang } from "@/lib/i18n";

/** Four documented recovery stages (months 1, 3, 6 and 12) and the personal tracker. */
export function RecoveryTimeline({ d, lang, today }: { d: Dictionary; lang: Lang; today: string }) {
  const t = d.timeline;

  return (
    <section id="results" className="section">
      <div className="shell">
        <SectionIntro label={t.eyebrow} title={t.title} lead={t.lead} />
        <ol className="mt-14 lg:mt-20">
          {t.stages.map((stage, index) => (
            <li
              key={t.months[index]}
              data-reveal
              style={{ "--reveal-delay": `${index * 60}ms` } as CSSProperties}
              className="grid gap-x-8 gap-y-2 border-t border-line py-7 lg:grid-cols-12 lg:py-8"
            >
              <p className="text-[15px] text-muted lg:col-span-2">{t.months[index]}</p>
              <h3 className="text-[22px] leading-snug lg:col-span-3">{stage.title}</h3>
              <p className="max-w-[62ch] text-[15px] leading-[1.75] text-muted lg:col-span-6 lg:col-start-6">{stage.body}</p>
            </li>
          ))}
        </ol>
        <RecoveryTracker lang={lang} plan={d.admin.docPage.postOp.items} today={today} />
      </div>
    </section>
  );
}
