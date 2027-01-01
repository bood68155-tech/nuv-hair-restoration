import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs, NightRoom } from "@/components/landing/PageParts";
import { Facts, Go, RiseText } from "@/components/landing/Pieces";
import { PlanLink } from "@/components/landing/PlanLink";
import { HeadStage } from "@/components/three/HeadStage";
import { Ltr } from "@/components/Ltr";
import { cn } from "@/lib/cn";
import { defaultZonesForStage, estimateGrafts } from "@/lib/estimate";
import { formatNumber } from "@/lib/format";
import { HAIR_TYPE_STAGE, HAIR_TYPES, hasPlan, isHairType } from "@/lib/hairTypes";
import { hairTypesCopy, TYPE_TECHNIQUE } from "@/lib/hairTypesCopy";
import { getLang } from "@/lib/lang";
import { landing } from "@/lib/landing";
import { WRAP } from "@/lib/wrap";

type Props = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { type } = await params;
  if (!isHairType(type)) return {};
  const t = hairTypesCopy[await getLang()].types[type];
  return { title: `${t.name} — NUV`, description: t.short };
}

export default async function HairTypePage({ params }: Props) {
  const { type } = await params;
  if (!isHairType(type)) notFound();
  const lang = await getLang();
  const t = hairTypesCopy[lang];
  const copy = t.types[type];
  const stage = HAIR_TYPE_STAGE[type];
  const technique = TYPE_TECHNIQUE[type];
  const grafts = stage && technique && hasPlan(type) ? estimateGrafts(defaultZonesForStage(stage), stage, technique) : null;
  const at = HAIR_TYPES.indexOf(type);
  const around = [HAIR_TYPES[(at + HAIR_TYPES.length - 1) % HAIR_TYPES.length], HAIR_TYPES[(at + 1) % HAIR_TYPES.length]];

  return (
    <>
      <section className="night">
        <NightRoom />
        <div className={cn(WRAP, "grid gap-10 pb-16 pt-28 md:pt-32 lg:grid-cols-12 lg:gap-5")}>
          <div className="lg:col-span-5 lg:self-center">
            <Crumbs lang={lang} trail={[{ label: landing[lang].nav[0].label, href: "/hair-types" }]} here={copy.name} />
            <RiseText as="h1" className="site-heading mt-8" text={copy.name} />
            <p className="site-body mt-4 max-w-[52ch] text-cream/85">{copy.body}</p>
            <Facts
              className="mt-8"
              rows={[
                [t.stage, stage ? <Ltr key="stage">{stage}</Ltr> : t.noStage],
                [t.grafts, grafts ? <Ltr key="grafts">{formatNumber(grafts.min_grafts)} – {formatNumber(grafts.max_grafts)}</Ltr> : t.noGrafts],
                [t.start, technique ? <Ltr key="technique">{technique}</Ltr> : t.noTechnique],
              ]}
            />
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
              {grafts && stage && technique ? <PlanLink stage={stage} technique={technique}>{t.calculate}</PlanLink> : null}
              <Link href={`/assessment?type=${type}`} className="site-link">{t.assess} <Go /></Link>
            </div>
          </div>
          <HeadStage dark lang={lang} type={type} withPlan={hasPlan(type)} priority className="h-[26rem] sm:h-[34rem] lg:col-span-6 lg:col-start-7 lg:h-[min(44rem,calc(100svh-10rem))]" />
        </div>
      </section>

      <section className="bg-cream">
        <div className={cn(WRAP, "grid gap-14 py-20 md:py-28 lg:grid-cols-12 lg:gap-5")}>
          {([[t.signs, copy.signs], [t.steps, copy.steps]] as const).map(([title, items], index) => (
            <div key={title} className={index === 0 ? "lg:col-span-5" : "lg:col-span-6 lg:col-start-7"}>
              <h2 className="site-heading">{title}</h2>
              <ul className="mt-6 border-t border-ink/20">
                {items.map((item) => <li key={item} className="site-body border-b border-ink/20 py-4">{item}</li>)}
              </ul>
            </div>
          ))}
          <div className="bg-ink p-6 text-cream md:p-10 lg:col-span-12 lg:grid lg:grid-cols-12 lg:gap-5">
            <h2 className="site-title lg:col-span-4">{t.limit}</h2>
            <p className="site-body mt-3 max-w-[62ch] text-cream/85 lg:col-span-7 lg:col-start-6 lg:mt-0">{copy.limit}</p>
          </div>
          <p className="site-body text-muted lg:col-span-12">{t.note}</p>
        </div>
        <nav aria-label={t.field} className={cn(WRAP, "grid grid-cols-2 gap-5 pb-20 md:pb-28")}>
          {around.map((item, index) => (
            <Link key={item} href={`/hair-types/${item}`} className={cn("group border-t border-ink/20 pt-5", index === 1 && "text-end")}>
              <span className="site-label block text-muted">{index === 0 ? t.previous : t.next}</span>
              <span className="site-heading mt-1 block"><span className="hover-line">{t.types[item].name}</span></span>
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}
