import { Plus } from "lucide-react";
import { SectionIntro } from "@/components/SectionIntro";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

export function QuestionsSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="questions" className="section">
      <div className="shell">
        <SectionIntro label={t.faqLabel} title={t.faqTitle} />
        <div className="mt-10 grid gap-14 lg:-mt-6 lg:grid-cols-12 lg:gap-8">
          <div className="order-2 lg:order-1 lg:col-span-4">
            <h3 className="text-[22px] leading-snug lg:mt-14">{t.photosTitle}</h3>
            <p className="mt-3 text-[15px] leading-[1.75] text-muted">{t.photosLead}</p>
            <ul className="mt-5 text-[15px]">
              {t.photos.map((photo) => (
                <li key={photo} className="border-t border-line py-2.5">{photo}</li>
              ))}
            </ul>
          </div>
          <div className="order-1 border-b border-line lg:order-2 lg:col-span-7 lg:col-start-6">
            {t.faq.map((item) => (
              <details key={item.q} className="faq group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg">
                  {item.q}
                  <Plus size={18} strokeWidth={1.4} className="shrink-0 transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <p className="max-w-[62ch] pb-6 text-[15px] leading-[1.8] text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
