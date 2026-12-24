import Image from "next/image";
import { CountUp } from "@/components/landing/CountUp";
import { Ltr } from "@/components/Ltr";
import { RevealWords } from "@/components/RevealWords";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

export function AboutPhilosophy({ d, lang }: { d: Dictionary; lang: Lang }) {
  const p = d.philosophy;
  const t = landing[lang];

  return (
    <section id="about" className="section">
      <div className="shell">
        <h2 className="display-lg max-w-[30ch]">
          <RevealWords text={p.title} />
        </h2>
        <div className="rule mt-7 sm:mt-9" data-reveal="rule" aria-hidden />
        <div className="mt-6 grid gap-5 sm:mt-8 lg:grid-cols-12 lg:gap-8" data-reveal>
          <p className="dot-heading lg:col-span-5">{t.storyLabel}</p>
          <div className="space-y-6 lg:col-span-6 lg:col-start-6">
            {p.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="lead">{paragraph}</p>
            ))}
          </div>
        </div>

        <div className="mt-20 grid gap-12 lg:mt-32 lg:grid-cols-12 lg:gap-8">
          <figure className="lg:col-span-4" data-reveal="media">
            <div className="relative aspect-[4/5] overflow-hidden bg-band">
              <Image
                src="/images/hero-portrait.png"
                alt={d.hero.imageAlt}
                fill
                sizes="(min-width: 1024px) 32vw, 100vw"
                className="object-cover object-top"
              />
            </div>
            <figcaption className="mt-3 text-sm text-muted">{t.portraitCaption}</figcaption>
          </figure>

          <div className="lg:col-span-7 lg:col-start-6 lg:self-end">
            {p.pillars.map((pillar) => (
              <article key={pillar.no} className="grid gap-3 border-t border-line py-7 sm:grid-cols-7 sm:gap-8 lg:py-9" data-reveal>
                <h3 className="text-xl leading-snug sm:col-span-3 lg:text-[22px]">{pillar.title}</h3>
                <p className="text-[15px] leading-[1.75] text-muted sm:col-span-4">{pillar.body}</p>
              </article>
            ))}
          </div>
        </div>

        <dl className="mt-16 grid grid-cols-2 gap-x-8 gap-y-10 border-t border-line pt-8 lg:mt-28 lg:grid-cols-4">
          {d.hero.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 text-sm text-muted">{stat.label}</dt>
              <dd className="font-en text-4xl tracking-[-0.045em] tabular-nums sm:text-5xl lg:text-6xl">
                <Ltr><CountUp value={stat.value} /></Ltr>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
