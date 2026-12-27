"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { useBooking } from "@/components/BookingProvider";
import { DoctorPhoto } from "@/components/DoctorPhoto";
import { Wordmark } from "@/components/landing/Brand";
import { GrowthSlider } from "@/components/landing/GrowthSlider";
import { Reveal, useScrollProgress } from "@/components/landing/Motion";
import { Photo } from "@/components/landing/Photo";
import { Go, RiseText, StepPhoto } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { LanguageSwitch, fromPage } from "@/components/landing/SiteHeader";
import { Ltr } from "@/components/Ltr";
import type { NextSlot } from "@/lib/availability";
import { CLINIC_EMAIL, CLINIC_PHONE } from "@/lib/clinic";
import { cn } from "@/lib/cn";
import { isDemoDoctor } from "@/lib/demoTeam";
import { formatDate } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { toolsCopy } from "@/lib/toolsCopy";
import type { Doctor } from "@/types/clinic";

const TEL = `tel:${CLINIC_PHONE.replace(/[^+\d]/g, "")}`;

export function HeroSection({ lang, open, next }: { lang: Lang; open: boolean; next: NextSlot | null }) {
  const t = landing[lang];
  const { requestSlot } = useBooking();
  return (
    <section id="top" className="hero relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink text-cream">
      <h1 className="sr-only">{t.hero.title}</h1>
      <div className="hero-photo">
        <Photo name="hero" alt={t.hero.alt} fill priority sizes="(min-width: 768px) 60vw, 110vw" className="object-cover object-top" />
      </div>
      <div className={cn(WRAP, "relative pt-[4.6rem]")}>
        <Wordmark rise />
      </div>
      <div className={cn(WRAP, "hero-foot relative mt-auto grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-5 pb-8 md:grid-cols-12 md:pb-10")}>
        <p className="site-label col-span-2 max-w-[19rem] md:col-span-3">{t.hero.one}</p>
        <div className="site-label md:col-span-4 md:col-start-8 lg:col-span-3 lg:col-start-9">
          <p className="flex items-center gap-2.5">
            <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-cream" : "border border-cream")} />
            {open ? t.open : t.closed}
          </p>
          {next ? (
            <p className="mt-1">
              {t.nextSlot}:{" "}
              <button type="button" title={t.takeSlot} onClick={() => requestSlot({ doctorId: next.doctorId, date: next.date, slot: next.slot })} className="border-b border-current/50 transition-colors hover:border-current">
                {formatDate(next.date, lang)} · <Ltr>{next.slot}</Ltr>
              </button>
            </p>
          ) : null}
        </div>
        <a href="#intro" className="site-link justify-self-end md:col-span-1 md:col-start-12">{t.hero.scroll} <Go down /></a>
      </div>
    </section>
  );
}

/** Dark opening statement: one photo, one sentence, the numbers. */
export function IntroSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="intro" className="bg-ink text-cream">
      <div className={cn(WRAP, "grid gap-12 py-20 md:py-28 lg:grid-cols-12 lg:gap-5")}>
        <StepPhoto name="suit" alt={t.statementAlt} sizes="(min-width: 1024px) 34vw, 100vw" cover="ink" at="60% 20%" className="aspect-[4/5] w-full lg:col-span-4" />
        <div className="flex flex-col lg:col-span-6 lg:col-start-7">
          <RiseText className="site-heading max-w-[20ch]" text={t.statement} />
          <Reveal delay={150} className="mt-12 lg:mt-auto">
            <p className="site-body max-w-[58ch] text-cream/80">{t.intro.text}</p>
            <p className="site-body mt-5 max-w-[58ch] text-cream/80">{t.statementBody}</p>
          </Reveal>
        </div>
        <dl className="grid gap-x-5 border-t border-cream/15 pt-6 sm:grid-cols-3 lg:col-span-12 lg:mt-16">
          {t.stats.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-2 py-3">
              <dt className="site-label text-cream/65">{label}</dt>
              <dd className="site-heading tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Two portraits at different heights, with the promise between them. */
export function LooksSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section className="bg-cream">
      <div className={cn(WRAP, "grid gap-5 pb-24 md:grid-cols-12 md:pb-32")}>
        <StepPhoto name="leather" alt={t.looks[0]} sizes="(min-width: 768px) 58vw, 100vw" at="55% 30%" className="aspect-[3/2] w-full md:col-span-7" />
        <div className="flex flex-col gap-5 md:col-span-4 md:col-start-9">
          <StepPhoto name="curls" alt={t.looks[1]} sizes="(min-width: 768px) 32vw, 100vw" at="50% 40%" className="aspect-[4/5] w-full md:mt-24" />
        </div>
        <div className="md:col-span-7 md:-mt-16 lg:-mt-20">
          <RiseText className="site-heading max-w-[24ch]" text={t.looksTitle} />
          <p className="site-body mt-4 text-muted">{t.looksNote}</p>
        </div>
      </div>
    </section>
  );
}

/** Full picture with three panels stepping down across it. */
export function ApproachSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const ref = useScrollProgress<HTMLElement>("through");
  const { openBooking } = useBooking();
  return (
    <section id="about" ref={ref} className="relative isolate overflow-hidden bg-ink text-cream" style={{ "--progress": 0 } as CSSProperties}>
      <div className="absolute inset-0 -z-10">
        <Photo name="theatre" alt={t.modelAlt} fill sizes="100vw" className="photo-grade object-cover" style={{ objectPosition: "50% 62%", transform: "translateY(calc((0.5 - var(--progress)) * 8%)) scale(1.12)" }} />
        <div aria-hidden className="absolute inset-0 bg-ink/45" />
      </div>
      <div className={cn(WRAP, "grid gap-14 py-20 md:py-28 lg:min-h-[54rem] lg:grid-cols-12 lg:gap-5")}>
        <div className="flex flex-col items-start lg:col-span-4">
          <RiseText className="site-heading max-w-[18ch]" text={t.modelTitle} />
          <p className="site-body mt-4 max-w-[36ch] text-cream/85">{t.modelBody}</p>
          <button type="button" onClick={openBooking} className="site-link mt-10 lg:mt-auto">{t.book} <Go /></button>
        </div>
        <ol className="grid gap-4 md:grid-cols-3 lg:col-span-8 lg:gap-5">
          {t.distinctions.map((item, index) => (
            <Reveal key={item.title} as="li" delay={index * 120} className={cn("self-start", ["", "md:mt-24 lg:mt-44", "md:mt-48 lg:mt-88"][index])}>
              <div className="flex flex-col md:min-h-[20rem] bg-ink/70 p-5 backdrop-blur-md lg:p-6">
                <h3 className="site-title">{item.title}</h3>
                <p className="site-body mt-auto pt-6 text-cream/85 md:pt-10">{item.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Numbered list of names. The photo beside it follows the name under the pointer or focus. */
export function TeamSection({ lang, doctors }: { lang: Lang; doctors: Doctor[] }) {
  const t = landing[lang];
  const [active, setActive] = useState(0);
  if (doctors.length === 0) return null;
  const shown = doctors[active] ?? doctors[0];
  return (
    <section id="team" className="scroll-mt-10 bg-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <RiseText className="site-heading" text={t.teamTitle} />
        {doctors.some(isDemoDoctor) ? <p className="site-body mt-3 text-muted">{toolsCopy[lang].demoTeam}</p> : null}
        <div className="mt-12 grid gap-10 lg:mt-4 lg:grid-cols-12 lg:gap-5">
          <div aria-hidden className="hidden lg:col-span-3 lg:col-start-4 lg:block">
            <div className="relative aspect-[4/5] overflow-hidden">
              {doctors.map((doctor, index) => (
                <div key={doctor.id} className={cn("absolute inset-0 transition-[clip-path] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]", doctor.id === shown.id ? "z-10 [clip-path:inset(0)]" : index < active ? "[clip-path:inset(0_0_100%_0)]" : "[clip-path:inset(100%_0_0_0)]")}>
                  <DoctorPhoto shape="card" eager url={doctor.avatar_url} name="" className="h-full w-full !rounded-none" />
                </div>
              ))}
            </div>
          </div>
          <ol className="lg:col-span-6 lg:col-start-7">
            {doctors.map((doctor, index) => (
              <li key={doctor.id}>
                <button
                  type="button"
                  aria-pressed={index === active}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onClick={() => setActive(index)}
                  className={cn("flex w-full items-center gap-4 border-b border-ink/15 py-4 text-start transition-colors duration-300 lg:items-baseline lg:gap-6 lg:border-0 lg:py-2.5", index === active ? "" : "lg:text-muted")}
                >
                  <span className="site-label w-6 shrink-0 text-muted tabular-nums">0{index + 1}</span>
                  <DoctorPhoto shape="card" url={doctor.avatar_url} name="" className="h-20 w-16 shrink-0 !rounded-none lg:hidden" />
                  <span className="min-w-0">
                    <span className="site-heading block"><bdi>{doctor.full_name}</bdi></span>
                    <span className="site-body mt-1 block text-muted"><bdi>{doctor.specialty}</bdi> · {doctor.years_experience} {t.years}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Accordion({ id, items, initial = null, active, onSelect }: {
  id: string;
  items: { head: string; tag?: string; body: string }[];
  initial?: number | null;
  /** Set both to control the open row from outside. */
  active?: number | null;
  onSelect?: (index: number | null) => void;
}) {
  const [ownIndex, setOwnIndex] = useState<number | null>(initial);
  const openIndex = active === undefined ? ownIndex : active;
  const setOpenIndex = onSelect ?? setOwnIndex;
  return (
    <div>
      {items.map((item, index) => {
        const on = openIndex === index;
        return (
          <div key={item.head} className="border-b border-ink/20 first:border-t">
            <h3>
              <button
                type="button"
                id={`${id}-trigger-${index}`}
                aria-expanded={on}
                aria-controls={`${id}-panel-${index}`}
                onClick={() => setOpenIndex(on ? null : index)}
                className="flex w-full items-start gap-6 py-5 text-start"
              >
                {item.tag ? <span className="site-label w-20 shrink-0 pt-1 text-muted">{item.tag}</span> : null}
                <span className="site-title flex-1">{item.head}</span>
                <span className="plus-mark mt-1 !h-5 !w-5 shrink-0" data-open={on} />
              </button>
            </h3>
            <div
              id={`${id}-panel-${index}`}
              role="region"
              aria-labelledby={`${id}-trigger-${index}`}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden" inert={!on}>
                <p className={cn("max-w-2xl site-body pb-7 pe-10 text-muted", item.tag && "sm:ms-[6.5rem]")}>{item.body}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const STAGE_MONTHS = [1, 3, 6, 12];

export function JourneySection({ d, lang }: { d: Dictionary; lang: Lang }) {
  const t = landing[lang];
  const [month, setMonth] = useState(12);
  const [stage, setStage] = useState<number | null>(3);

  function moveTo(next: number) {
    setMonth(next);
    setStage(next < 2 ? 0 : next < 4.5 ? 1 : next < 9 ? 2 : 3);
  }

  return (
    <section id="journey" className="scroll-mt-20 bg-cream">
      <div className={cn(WRAP, "grid gap-12 py-24 md:py-32 lg:grid-cols-12 lg:gap-5")}>
        <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
          <RiseText className="site-heading" text={t.journeyTitle} />
          <Reveal delay={120}>
            <p className="site-body mt-3 max-w-sm text-muted">{d.timeline.lead}</p>
          </Reveal>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <Reveal className="mb-14">
            <GrowthSlider
              month={month}
              onChange={moveTo}
              label={t.growth.label}
              value={t.growth.value(month)}
              note={t.growth.note}
              ticks={t.growth.ticks}
            />
          </Reveal>
          <Accordion
            id="journey"
            active={stage}
            onSelect={(index) => {
              setStage(index);
              if (index !== null) setMonth(STAGE_MONTHS[index]);
            }}
            items={d.timeline.stages.map((stage, index) => ({ head: stage.title, tag: d.timeline.months[index], body: stage.body }))}
          />
          <Link href="/care" className="site-link mt-10">{t.care.cta} <Go /></Link>
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="faq" className="scroll-mt-10 bg-cream">
      <div className={cn(WRAP, "grid gap-12 pb-24 md:pb-32 lg:grid-cols-12 lg:gap-5")}>
        <div className="lg:col-span-4">
          <RiseText className="site-heading" text={t.faqTitle} />
          <p className="site-body mt-3 max-w-sm text-muted">{t.faqIntro}</p>
          <a href={TEL} className="site-link mt-8"><span dir="ltr">{CLINIC_PHONE}</span> <Go /></a>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <Accordion
            id="faq"
            initial={0}
            items={[
              ...t.faq.map((item) => ({ head: item.q, body: item.a })),
              { head: t.photosTitle, body: `${t.photosLead} ${t.photos.join(lang === "ar" ? "، " : ", ")}.` },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

export function ClosingSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const { openBooking } = useBooking();
  return (
    <section className="relative bg-ink text-cream">
      <StepPhoto name="closing" alt="" sizes="100vw" at="70% 20%" className="closing-photo h-[86svh] min-h-[34rem] w-full">
        <div className={cn(WRAP, "absolute inset-x-0 bottom-0 z-10 flex flex-col items-start pb-10 md:pb-14")}>
          <RiseText className="site-heading max-w-[26ch]" text={t.closing} />
          <button type="button" onClick={openBooking} className="site-link mt-8">{t.book} <Go /></button>
        </div>
      </StepPhoto>
    </section>
  );
}

export function SiteFooter({ lang, whatsapp, inner = false }: { lang: Lang; whatsapp: string | null; inner?: boolean }) {
  const t = landing[lang];
  const { openBooking } = useBooking();
  return (
    <footer className="site-footer flex flex-col bg-cream">
      <div className={cn(WRAP, "grid flex-1 content-between gap-14 pb-12 pt-14 md:pt-20")}>
        <div className="grid gap-10 md:grid-cols-12 md:gap-5">
          <div className="md:col-span-6">
            <p className="site-heading max-w-[20ch]">{t.footerTitle}</p>
            <button type="button" onClick={openBooking} className="site-link mt-7">{t.book} <Go /></button>
          </div>
          <address className="site-label space-y-1.5 not-italic md:col-span-3 md:col-start-8">
            <p><a href={`mailto:${CLINIC_EMAIL}`} className="hover-line normal-case">{CLINIC_EMAIL}</a></p>
            <p><a href={TEL} dir="ltr" className="hover-line">{CLINIC_PHONE}</a></p>
            {whatsapp ? <p><a href={whatsapp} target="_blank" rel="noreferrer" className="hover-line">{t.whatsapp}</a></p> : null}
          </address>
          <p className="site-label md:col-span-2">{t.address[0]}<br />{t.address[1]}</p>
        </div>
        <div className="grid gap-10 md:grid-cols-12 md:gap-5">
          <nav aria-label={t.footerPages} className="md:col-span-6">
            <ul className="space-y-1.5">
              {t.nav.map((item) => <li key={item.href}><a href={fromPage(item.href, inner)} className="site-title hover-line">{item.label}</a></li>)}
            </ul>
          </nav>
          <ul className="site-label space-y-1.5 md:col-span-3 md:col-start-8">
            <li><Link href="/care" className="hover-line">{t.care.short}</Link></li>
            <li><Link href="/care#track" className="hover-line">{t.track.title}</Link></li>
            <li><Link href="/admin" className="hover-line">{t.clinic}</Link></li>
            <li><LanguageSwitch lang={lang} /></li>
          </ul>
          <dl className="site-label space-y-1.5 md:col-span-2">
            {t.hours.map(([days, hours]) => <div key={days}><dt>{days}</dt><dd className="text-muted tabular-nums">{hours}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className={WRAP}><Wordmark className="footer-mark" /></div>
      <div className="relative bg-ink text-cream">
        <div className={cn(WRAP, "site-label flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-3.5")}>
          <p>{t.copyright}</p>
          <p>{t.footerLeft}</p>
          <a href="#top" className="hover-line">{t.backToTop}</a>
        </div>
      </div>
    </footer>
  );
}
