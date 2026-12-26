"use client";

import { DoctorPhoto } from "@/components/DoctorPhoto";
import { isDemoDoctor } from "@/lib/demoTeam";
import { toolsCopy } from "@/lib/toolsCopy";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Phone } from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { GrowthSlider } from "@/components/landing/GrowthSlider";
import { HairHero } from "@/components/landing/HairHero";
import { Reveal, RevealLines, ScrollWords, useScrollProgress } from "@/components/landing/Motion";
import { Photo } from "@/components/landing/Photo";
import { RecoveryTracker } from "@/components/landing/RecoveryTracker";
import { BrandMark, ParallaxImage, toLines } from "@/components/landing/shared";
import { LanguageSwitch } from "@/components/landing/SiteHeader";
import { Ltr } from "@/components/Ltr";
import type { NextSlot } from "@/lib/availability";
import { CLINIC_EMAIL, CLINIC_PHONE } from "@/lib/clinic";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { PhotoName } from "@/lib/photos";
import type { Doctor } from "@/types/clinic";

const WRAP = "mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-[3.75rem]";
const TEL = `tel:${CLINIC_PHONE.replace(/[^+\d]/g, "")}`;

export function HeroSection({ lang, open, next }: { lang: Lang; open: boolean; next: NextSlot | null }) {
  const t = landing[lang];
  const { openBooking, requestSlot } = useBooking();

  return (
    <section id="top" className="grain bg-gold relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-[4.4rem]">
      <HairHero />
      <div className={cn(WRAP, "relative flex flex-1 flex-col pb-[42svh] pt-[clamp(1.5rem,5svh,4rem)] md:pb-[40svh]")}>
        <RevealLines
          as="h1"
          immediate
          delay={150}
          stagger={110}
          className="display-hero hero-fit"
          lines={[
            { content: t.hero.l1, className: "ps-[16%] sm:ps-[22%]" },
            {
              content: (
                <span className="flex flex-wrap items-baseline justify-between gap-x-6">
                  <span>{t.hero.l2[0]}</span>
                  <span>{t.hero.l2[1]}</span>
                </span>
              ),
            },
            {
              content: (
                <span className="flex flex-row-reverse flex-wrap items-baseline justify-between gap-x-6">
                  <span>{t.hero.l3}</span>
                  <span className="text-[0.4em] tracking-[-0.03em] sm:text-[0.24em]">{t.hero.l4}</span>
                </span>
              ),
            },
          ]}
        />
      </div>

      <div className={cn(WRAP, "absolute inset-x-0 bottom-0 grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-5 pb-8 text-cream md:grid-cols-3")}>
        <Reveal immediate delay={700}>
          <a href="#intro" className="eyebrow inline-flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-cream/50">
              <ArrowDown size={14} strokeWidth={1.5} />
            </span>
            {t.hero.scroll}
          </a>
        </Reveal>
        <Reveal immediate delay={800} className="order-first col-span-2 text-sm leading-[1.6] md:order-none md:col-span-1 md:text-center">
          <p className="inline-flex items-center gap-2">
            <span className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-cream" : "border border-cream")} aria-hidden />
            {open ? t.open : t.closed}
          </p>
          {next ? (
            <p>
              {t.nextSlot}:{" "}
              <button
                type="button"
                onClick={() => requestSlot({ doctorId: next.doctorId, date: next.date, slot: next.slot })}
                title={t.takeSlot}
                className="border-b border-cream/50 transition-colors hover:border-cream"
              >
                {formatDate(next.date, lang)} · <Ltr>{next.slot}</Ltr>
              </button>
            </p>
          ) : null}
        </Reveal>
        <Reveal immediate delay={900} className="flex justify-end">
          <button type="button" onClick={openBooking} className="btn btn-light btn-sm">
            {t.hero.bookCta}
            <ArrowUpRight size={14} strokeWidth={1.6} className="rtl:-scale-x-100" />
          </button>
        </Reveal>
      </div>
    </section>
  );
}

export function IntroSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="intro" className="scroll-mt-20 bg-cream">
      <div className={cn(WRAP, "py-24 md:py-32")}>
        <ScrollWords className="lead-text max-w-[66rem]" highlight={t.intro.highlight} text={t.intro.text} />
        <div className="mt-20 h-px w-full bg-ink/50 md:mt-28" />
        <div className="grid gap-8 pt-8 sm:grid-cols-3">
          {t.stats.map(([value, label], index) => (
            <Reveal key={label} delay={index * 120}>
              <p className="display-title">{value}</p>
              <p className="mt-2 text-sm text-muted">{label}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Full-bleed picture that opens out of a framed window while scrolling. */
export function FocusSection({ lang }: { lang: Lang }) {
  const t = landing[lang].focus;
  const ref = useScrollProgress<HTMLElement>("sticky");
  const open = "min(var(--progress) * 1.6, 1)";
  const slide = (distance: string) => ({ transform: `translateX(calc((1 - min(var(--progress) * 1.4, 1)) * ${distance}))` });

  return (
    <section ref={ref} aria-label={t.aria} className="relative h-[230vh] bg-cream" style={{ "--progress": 0 } as CSSProperties}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div
          className="absolute inset-0 will-change-[clip-path]"
          style={{ clipPath: `inset(calc((1 - ${open}) * 18%) calc((1 - ${open}) * 28%) round calc((1 - ${open}) * 6px))` }}
        >
          <Photo
            name="focus"
            alt={t.alt}
            fill
            sizes="max(100vw, 150vh)"
            className="object-cover"
            style={{ objectPosition: "42% 45%", transform: `scale(calc(1.25 - ${open} * 0.25))` }}
          />
          <div className="absolute inset-0 bg-ink/35" aria-hidden />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[64%] w-[34%] -translate-x-1/2 -translate-y-1/2 border border-cream/45"
          style={{ opacity: "clamp(0, (var(--progress) - 0.08) * 3, 1)" }}
        />
        <div className={cn(WRAP, "relative flex h-full flex-col justify-center text-cream")}>
          <h2 className="display-section" style={{ opacity: "clamp(0, (var(--progress) - 0.12) * 4, 1)" }}>
            <span className="block" style={slide("-12vw")}>{t.lines[0]}</span>
            <span className="block text-end" style={slide("12vw")}>{t.lines[1]}</span>
            <span className="block ps-[18%]" style={slide("-8vw")}>{t.lines[2]}</span>
          </h2>
          <p className="mt-10 max-w-md self-end text-[0.95rem] leading-[1.6] text-cream/90" style={{ opacity: "calc(max(var(--progress) * 2.4 - 1.1, 0))" }}>
            {t.body}
          </p>
        </div>
      </div>
    </section>
  );
}

const APPROACH_PHOTOS: { name: PhotoName; at: string }[] = [
  { name: "examine", at: "50% 62%" },
  { name: "donor", at: "50% 40%" },
  { name: "written", at: "50% 60%" },
];

export function ApproachSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <section id="about" className="scroll-mt-20 bg-cream">
      <div className={cn(WRAP, "py-24 md:py-36")}>
        <RevealLines className="display-section" lines={toLines(t.approachLines)} />
        <div className="mt-16 grid gap-3 md:mt-24 md:grid-cols-3 md:gap-4">
          {t.distinctions.map((item, index) => {
            const on = openIndex === index;
            return (
              <Reveal key={item.title} delay={index * 110}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpenIndex(on ? null : index)}
                  className="group flex h-full w-full flex-col overflow-hidden rounded-[4px] bg-sand/70 text-start transition-colors duration-500 hover:bg-sand"
                >
                  <span className="relative block aspect-[4/3] w-full overflow-hidden">
                    <Photo
                      name={APPROACH_PHOTOS[index].name}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                      style={{ objectPosition: APPROACH_PHOTOS[index].at }}
                    />
                    <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-ink/25 via-transparent to-transparent" />
                    <span className="absolute start-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-cream/90 md:start-6 md:top-6">
                      <span className="plus-mark !h-4 !w-4" data-open={on} />
                    </span>
                    <span className="eyebrow absolute end-5 top-6 text-cream md:end-6 md:top-7">0{index + 1}</span>
                  </span>
                  <span className="flex flex-1 flex-col p-7 md:p-8">
                    <span className="display-title block !text-[1.6rem] md:!text-[1.75rem]">{item.title}</span>
                    <span
                      className={cn(
                        "grid transition-[grid-template-rows,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                        on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 md:group-hover:grid-rows-[1fr] md:group-hover:opacity-100",
                      )}
                    >
                      <span className="overflow-hidden">
                        <span className="block pt-4 text-[0.92rem] leading-[1.6] text-muted">{item.body}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}


/** Statement next to a picture, followed by the active doctors from the database. */
export function StatementSection({ lang, doctors }: { lang: Lang; doctors: Doctor[] }) {
  const t = landing[lang];
  return (
    <section className="bg-cream">
      <div className={cn(WRAP, "pb-24 md:pb-36")}>
        <div className="h-px w-full bg-ink/50" />
        <div className="grid gap-12 pt-20 md:pt-28 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <RevealLines className="display-section" lines={toLines(t.statementLines)} />
            <Reveal delay={200} className="mt-12 max-w-lg">
              <p className="text-[1.05rem] leading-[1.65] text-ink/80">{t.statementBody}</p>
            </Reveal>
          </div>
          <div className="lg:col-span-5">
            <ParallaxImage name="density" alt={t.statementAlt} sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[4/5] w-full lg:sticky lg:top-28" />
          </div>
        </div>
        {doctors.length > 0 ? (
          <div id="team" className="mt-20 scroll-mt-28 border-t border-ink/20 pt-8 md:mt-28">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="text-[2rem] leading-none tracking-[-0.045em] sm:text-[2.6rem]">{t.teamTitle}</h3>
              {doctors.some(isDemoDoctor) ? <p className="text-xs text-muted">{toolsCopy[lang].demoTeam}</p> : null}
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {doctors.map((doctor) => (
                <li key={doctor.id}>
                  <DoctorPhoto shape="card" url={doctor.avatar_url} name={doctor.full_name} className="aspect-[4/5] w-full" />
                  <p className="mt-4 text-[1.15rem] leading-tight tracking-[-0.03em] sm:text-[1.35rem]"><bdi>{doctor.full_name}</bdi></p>
                  <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm"><bdi>{doctor.specialty}</bdi></p>
                  <p className="mt-1 text-xs text-muted">{doctor.years_experience} {t.years}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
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
          <div key={item.head} className="border-b border-ink/30 first:border-t">
            <h3>
              <button
                type="button"
                id={`${id}-trigger-${index}`}
                aria-expanded={on}
                aria-controls={`${id}-panel-${index}`}
                onClick={() => setOpenIndex(on ? null : index)}
                className="flex w-full items-start gap-6 py-6 text-start"
              >
                {item.tag ? <span className="eyebrow w-20 shrink-0 pt-2 text-muted">{item.tag}</span> : null}
                <span className="flex-1 text-[1.25rem] leading-[1.3] tracking-[-0.03em] sm:text-[1.45rem]">{item.head}</span>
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
                <p className={cn("max-w-2xl pb-7 pe-10 text-[0.95rem] leading-[1.7] text-ink/75", item.tag && "sm:ms-[6.5rem]")}>{item.body}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const STAGE_MONTHS = [1, 3, 6, 12];

export function JourneySection({ d, lang, today }: { d: Dictionary; lang: Lang; today: string }) {
  const t = landing[lang];
  const [month, setMonth] = useState(12);
  const [stage, setStage] = useState<number | null>(3);

  function moveTo(next: number) {
    setMonth(next);
    setStage(next < 2 ? 0 : next < 4.5 ? 1 : next < 9 ? 2 : 3);
  }

  return (
    <section id="journey" className="scroll-mt-20 bg-cream">
      <div className={cn(WRAP, "grid gap-12 pb-24 md:pb-36 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
          <RevealLines className="display-title" lines={[t.journeyTitle]} />
          <Reveal delay={120}>
            <p className="mt-5 max-w-sm text-sm leading-[1.7] text-muted">{d.timeline.lead}</p>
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
          <RecoveryTracker lang={lang} plan={d.admin.docPage.postOp.items} today={today} />
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ lang }: { lang: Lang }) {
  const t = landing[lang];
  return (
    <section id="faq" className="scroll-mt-20 bg-cream">
      <div className={cn(WRAP, "grid gap-12 pb-24 md:pb-36 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-4">
          <RevealLines className="display-title" lines={[t.faqTitle]} />
          <Reveal delay={120}>
            <p className="mt-5 max-w-sm text-sm leading-[1.7] text-muted">{t.faqIntro}</p>
            <a href={TEL} className="circle-link mt-7">
              <span className="circle"><Phone size={13} strokeWidth={1.5} /></span>
              <span dir="ltr">{CLINIC_PHONE}</span>
            </a>
          </Reveal>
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
    <section className="bg-cream">
      <div className={cn(WRAP, "pb-10 md:pb-14")}>
        <div className="flex flex-col gap-8 rounded-[4px] bg-sand/70 p-8 md:flex-row md:items-end md:justify-between md:p-14">
          <div>
            <p className="eyebrow text-muted">{t.readyEyebrow}</p>
            <RevealLines className="mt-4 text-[clamp(2.4rem,4.6vw,4rem)] leading-[0.95] tracking-[-0.045em]" lines={toLines(t.closingLines)} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={openBooking} className="btn btn-dark">
              {t.book}
              <ArrowUpRight size={15} strokeWidth={1.6} className="rtl:-scale-x-100" />
            </button>
            <a href="#track" className="btn btn-outline">
              {t.track.title}
              <ArrowRight size={15} strokeWidth={1.6} className="rtl:rotate-180" />
            </a>
            <Link href="/admin" className="btn btn-outline">
              {t.clinic}
              <ArrowRight size={15} strokeWidth={1.6} className="rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ lang, whatsapp }: { lang: Lang; whatsapp: string | null }) {
  const t = landing[lang];
  const link = "transition-opacity hover:opacity-60";
  return (
    <footer className="relative bg-cream">
      <div
        aria-hidden
        className="bg-gold h-24 md:h-40"
        style={{ clipPath: lang === "ar" ? "polygon(0 0, 100% 100%, 0 100%)" : "polygon(0 100%, 100% 0, 100% 100%)" }}
      />
      <div className="grain bg-gold relative isolate -mt-px">
        <div className={cn(WRAP, "relative z-10 pb-8 pt-10")}>
          <div className="grid gap-10 pb-16 md:grid-cols-12 md:gap-8">
            <div className="md:col-span-4">
              <BrandMark sub={t.brandSub} />
              <p className="mt-6 max-w-[18rem] text-xs leading-[1.6]">{t.copyright}</p>
            </div>
            <nav aria-label={t.footerPages} className="md:col-span-2">
              <p className="eyebrow">{t.footerPages}</p>
              <ul className="mt-5 space-y-2 text-xs">
                {t.nav.map((item) => (
                  <li key={item.href}><a href={item.href} className={link}>{item.label}</a></li>
                ))}
                <li><a href="#track" className={link}>{t.track.title}</a></li>
                <li><Link href="/admin" className={link}>{t.clinic}</Link></li>
                <li><LanguageSwitch lang={lang} className="!text-xs" /></li>
              </ul>
            </nav>
            <div className="md:col-span-3">
              <p className="eyebrow">{t.footerHours}</p>
              <dl className="mt-5 space-y-2 text-xs">
                {t.hours.map(([days, hours]) => (
                  <div key={days} className="flex gap-6">
                    <dt className="w-32 shrink-0">{days}</dt>
                    <dd className="tabular-nums">{hours}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="md:col-span-3">
              <p className="eyebrow">{t.footerContact}</p>
              <address className="mt-5 space-y-2 text-xs not-italic leading-[1.7]">
                <p>
                  {t.brand}
                  <br />
                  {t.address[0]}
                  <br />
                  {t.address[1]}
                </p>
                <p>
                  <a href={TEL} dir="ltr" className={link}>{CLINIC_PHONE}</a>
                  <br />
                  <a href={`mailto:${CLINIC_EMAIL}`} className={link}>{CLINIC_EMAIL}</a>
                  {whatsapp ? (
                    <>
                      <br />
                      <a href={whatsapp} target="_blank" rel="noreferrer" className={link}>{t.whatsapp}</a>
                    </>
                  ) : null}
                </p>
              </address>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-ink/60 pt-5 text-[0.6875rem] uppercase sm:flex-row sm:items-center sm:justify-between">
            <p>{t.footerLeft}</p>
            <p>{t.footerRight}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
