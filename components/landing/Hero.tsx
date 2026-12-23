import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import type { Dictionary, Lang } from "@/lib/i18n";

export function Hero({ d, lang }: { d: Dictionary; lang: Lang }) {
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <section id="top" className="relative overflow-hidden border-b border-line">
      <div className="blueprint pointer-events-none absolute inset-0 opacity-50" aria-hidden />
      <div className="shell relative">
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-12">
          {/* Editorial headline column */}
          <div className="flex flex-col pt-10 lg:col-span-7 lg:pb-16 lg:pt-20">
            <div className="rise flex items-center gap-4">
              <span className="label-en text-muted">{d.hero.index}</span>
              <span className="h-px w-16 bg-line-strong" aria-hidden />
            </div>

            <p className="rise rise-1 mt-8 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              {d.hero.eyebrow}
            </p>

            <h1 className="display-xl rise rise-2 mt-5">
              <span className="block">{d.hero.titleLines[0]}</span>
              <span className="block">{d.hero.titleLines[1]}</span>
            </h1>

            <p className="label-en rise rise-3 mt-7 text-muted">
              <bdi dir="ltr">{d.hero.accent}</bdi>
            </p>

            <p className="rise rise-3 mt-6 max-w-xl text-base leading-[1.95] text-muted">{d.hero.lead}</p>

            <div className="rise rise-3 mt-9 flex flex-wrap items-center gap-3">
              <a href="#book" className="btn btn-primary">
                {d.hero.primaryCta}
                <Forward size={17} strokeWidth={1.5} />
              </a>
              <a href="#calculator" className="btn btn-outline">
                {d.hero.secondaryCta}
              </a>
            </div>

            <p className="label-en mt-10 text-muted lg:mt-auto lg:pt-14">{d.hero.badge}</p>
          </div>

          {/* Editorial portrait */}
          <div className="relative pb-10 lg:col-span-5 lg:pb-16 lg:pt-16">
            <figure className="rise rise-1 relative border border-line bg-surface">
              <div className="relative aspect-[4/5] overflow-hidden sm:aspect-[3/4]">
                <Image
                  src="/images/hero-portrait.png"
                  alt={d.hero.imageAlt}
                  fill
                  priority
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover object-center"
                />
                <span className="pointer-events-none absolute start-4 top-4 h-5 w-5 border-s border-t border-white/80" aria-hidden />
                <span className="pointer-events-none absolute end-4 top-4 h-5 w-5 border-e border-t border-white/80" aria-hidden />
                <span className="pointer-events-none absolute bottom-4 start-4 h-5 w-5 border-b border-s border-white/80" aria-hidden />
                <span className="pointer-events-none absolute bottom-4 end-4 h-5 w-5 border-b border-e border-white/80" aria-hidden />
                <span className="label-en absolute start-4 top-4 translate-y-9 bg-canvas/90 px-2.5 py-1 text-ink backdrop-blur-sm">
                  {d.hero.imageIndex}
                </span>
              </div>
              <figcaption className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-xs text-muted">
                <span>{d.hero.imageCaption}</span>
                <span className="label-en shrink-0">NUV / 01</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Key metrics strip */}
        <div className="grid grid-cols-2 border-t border-line lg:grid-cols-4">
          {d.hero.stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`border-line px-4 py-6 sm:px-6 lg:py-8 ${
                index % 2 === 1 ? "border-s" : ""
              } ${index > 1 ? "border-t lg:border-t-0" : ""} ${
                index > 0 ? "lg:border-s lg:ps-8" : "lg:ps-0"
              }`}
            >
              <span className="font-en block text-3xl font-medium tracking-tight sm:text-4xl lg:text-5xl">
                <Ltr>{stat.value}</Ltr>
              </span>
              <span className="mt-2 block text-xs leading-5 text-muted sm:text-sm">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
