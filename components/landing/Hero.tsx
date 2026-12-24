import { NextSlotCard } from "@/components/landing/NextSlotCard";
import { ParallaxImage } from "@/components/landing/ParallaxImage";
import { RevealWords } from "@/components/RevealWords";
import type { NextSlot } from "@/lib/availability";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

export function Hero({ d, lang, open, next }: { d: Dictionary; lang: Lang; open: boolean; next: NextSlot | null }) {
  return (
    <section id="top" className="pt-[168px] sm:pt-[188px]">
      <div className="shell">
        <h1 className="display-xl max-w-[26ch]">
          <RevealWords text={d.hero.titleLines.join(" ")} />
        </h1>
        <div className="rule mt-8" data-reveal="rule" aria-hidden />
        <div className="mt-7 grid gap-6 lg:grid-cols-12 lg:gap-8" data-reveal>
          <p className="dot-heading lg:col-span-5">{landing[lang].heroLabel}</p>
          <div className="lg:col-span-6 lg:col-start-6">
            <p className="lead">{d.hero.lead}</p>
            <div className="mt-7 flex flex-wrap gap-x-8 gap-y-3 text-[15px]">
              <a href="#book" className="link-line link-on">{d.hero.primaryCta}</a>
              <a href="#calculator" className="link-line link-on">{d.hero.secondaryCta}</a>
            </div>
            <div className="mt-10">
              <NextSlotCard lang={lang} open={open} next={next} />
            </div>
          </div>
        </div>
        <ParallaxImage src="/images/hairline.jpg" alt="" className="mt-14 aspect-[4/5] sm:aspect-[2/1] lg:mt-24" />
      </div>
    </section>
  );
}
