import Image from "next/image";
import Link from "next/link";
import { Ltr } from "@/components/Ltr";
import { Reveal } from "@/components/landing/Motion";
import { RiseText } from "@/components/landing/Pieces";
import { cn } from "@/lib/cn";
import { HAIR_TYPE_STAGE, HAIR_TYPES, hairTypeImage } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { WRAP } from "@/lib/wrap";

/** Every type with its picture, leading to its own page. */
export function HairTypeCards({ lang }: { lang: Lang }) {
  const t = hairTypesCopy[lang];
  return (
    <section id="types" className="scroll-mt-10 bg-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <RiseText className="site-heading" text={t.compare} />
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-14 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-14">
          {HAIR_TYPES.map((type, index) => {
            const stage = HAIR_TYPE_STAGE[type];
            return (
              <Reveal key={type} as="li" delay={(index % 4) * 80}>
                <Link href={`/hair-types/${type}`} className="group block">
                  <span className="relative block aspect-[4/5] overflow-hidden bg-sand">
                    <Image src={hairTypeImage(type)} alt="" fill sizes="(min-width: 1024px) 24vw, 48vw" className="head-fade object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]" />
                  </span>
                  <span className="mt-4 flex items-baseline justify-between gap-3">
                    <span className="site-title"><span className="hover-line">{t.types[type].name}</span></span>
                    {stage ? <span className="site-label shrink-0 text-muted"><Ltr>{stage}</Ltr></span> : null}
                  </span>
                  <span className="site-body mt-1 block text-muted">{t.types[type].short}</span>
                </Link>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
