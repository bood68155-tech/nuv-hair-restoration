"use client";

import Image from "next/image";
import Link from "next/link";
import { RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Ltr } from "@/components/Ltr";
import { Go } from "@/components/landing/Pieces";
import { PlanLink } from "@/components/landing/PlanLink";
import type { JourneyScene } from "@/components/three/journeyScene";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { HAIR_TYPE_STAGE, hairTypeImage, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { WRAP } from "@/lib/wrap";

const STAGES: readonly HairType[] = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare"];
/** The stages, then the planting. */
const STOPS = STAGES.length + 1;

/** Each stop rests for a while, then the hair moves on to the next one. */
function placeAt(progress: number) {
  const scroll = Math.min(STOPS - 0.0001, progress * STOPS);
  const stop = Math.floor(scroll);
  const moving = Math.max(0, (scroll - stop - 0.34) / 0.66);
  return stop === STOPS - 1 ? stop : stop + moving;
}

/** One head loses its hair strand by strand as the page scrolls; at the end the visitor plants it back. */
export function HairJourney({ lang }: { lang: Lang }) {
  const t = hairTypesCopy[lang];
  const j = t.journey;
  const track = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<JourneyScene | null>(null);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [grafts, setGrafts] = useState({ count: 0, share: 0 });
  const live = ready && !failed;
  const playing = live && active === STOPS - 1;

  useEffect(() => {
    const section = track.current!;
    const box = room.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gone = false;
    let started = false;
    let frame = 0;

    const update = () => {
      frame = 0;
      const { top, height } = section.getBoundingClientRect();
      let place = placeAt(Math.max(0, Math.min(1, -top / Math.max(1, height - box.clientHeight))));
      if (still) place = Math.round(place);
      setActive(Math.floor(place + 0.4));
      box.style.setProperty("--place", String(place / (STOPS - 1)));
      scene.current?.setPlace(place, box.clientWidth < 1024 ? 0 : lang === "ar" ? -1 : 1);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };

    async function start() {
      started = true;
      try {
        const { JourneyScene } = await import("@/components/three/journeyScene");
        if (gone || !canvas.current) return;
        const light = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 2;
        const head = new JourneyScene(canvas.current, {
          strands: light ? 26000 : 42000,
          still,
          onReady: () => setReady(true),
          onLost: () => setFailed(true),
          onPlant: (count, share) => setGrafts({ count, share }),
        });
        scene.current = head;
        update();
        head.resize(box.clientWidth, box.clientHeight);
        await head.start();
      } catch {
        if (!gone) setFailed(true);
      }
    }

    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) void start();
      scene.current?.setSeen(entry.isIntersecting);
    }, { rootMargin: "300px 0px" });
    near.observe(section);
    const size = new ResizeObserver(() => {
      update();
      scene.current?.resize(box.clientWidth, box.clientHeight);
    });
    size.observe(box);
    window.addEventListener("scroll", request, { passive: true });
    return () => {
      gone = true;
      near.disconnect();
      size.disconnect();
      window.removeEventListener("scroll", request);
      cancelAnimationFrame(frame);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [lang]);

  function go(stop: number) {
    const section = track.current!;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((stop + 0.15) / STOPS) * (section.offsetHeight - room.current!.clientHeight), behavior: "instant" });
  }

  function plant(event: PointerEvent<HTMLDivElement>) {
    if (!playing) return;
    const box = event.currentTarget.getBoundingClientRect();
    scene.current?.plant((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  }

  const words = (on: boolean) => ({ inert: !on, "data-on": on, className: "journey-words absolute inset-x-0 bottom-0 max-lg:z-20 lg:bottom-auto lg:top-0" });

  return (
    <section id="journey" ref={track} aria-label={j.label} className="relative bg-sand" style={{ height: `${STOPS * 85 + 100}svh` }}>
      <div ref={room} className="sticky top-0 h-svh overflow-hidden">
        {/* A consultation room in the site's colours, rendered for this page. It drifts as the head turns. */}
        <div aria-hidden className="journey-room">
          <Image src="/images/clinic-room.webp" alt="" fill priority sizes="115vw" className="object-cover" />
        </div>
        <div className={cn("absolute inset-x-5 bottom-[42svh] top-20 transition-opacity duration-700 lg:bottom-32 lg:end-[6vw] lg:start-auto lg:top-24 lg:w-[42vw]", live && "opacity-0")}>
          <Image src={hairTypeImage(STAGES[Math.min(active, STAGES.length - 1)])} alt="" fill priority sizes="(min-width: 1024px) 42vw, 90vw" className="head-fade object-contain object-bottom" />
        </div>

        <div className={cn(WRAP, "journey-copy relative flex h-full flex-col justify-end pb-6 pt-24 lg:pb-10")}>
          <div className="relative min-h-[16rem] lg:my-auto lg:min-h-[24rem] lg:w-[44%]">
            {STAGES.map((type, index) => (
              <article key={type} {...words(index === active)}>
                <p className="site-label text-muted tabular-nums"><Ltr>{String(index + 1).padStart(2, "0")}{HAIR_TYPE_STAGE[type] ? ` · ${HAIR_TYPE_STAGE[type]}` : ""}</Ltr></p>
                <h2 className="journey-name mt-2"><span>{t.types[type].name}</span></h2>
                <p className="site-body mt-3 max-w-[44ch] text-muted lg:mt-5">{t.types[type].short}</p>
                <Link href={`/hair-types/${type}`} className="site-link relative z-20 mt-6">{t.details} <Go /></Link>
              </article>
            ))}
            <article {...words(active === STOPS - 1)} className="journey-words pointer-events-none absolute inset-x-0 bottom-0 max-lg:z-20 lg:bottom-auto lg:top-0">
              <h2 className="journey-name"><span>{j.gameTitle}</span></h2>
              <p className="site-body mt-1 max-w-[44ch] text-muted lg:mt-4">{j.gameLead}</p>
              <p className="mt-3 flex items-baseline gap-3 lg:mt-5" aria-live="off"><span className="text-[2.1rem] font-semibold leading-none tracking-[-0.05em] tabular-nums lg:text-[4rem]"><Ltr>{formatNumber(grafts.count)}</Ltr></span><span className="site-label text-muted">{j.grafts}</span></p>
              <span aria-hidden className="mt-3 lg:mt-4 block h-1 max-w-sm bg-ink/15"><span className="block h-full origin-left bg-bronze transition-transform duration-500 rtl:origin-right" style={{ transform: `scaleX(${Math.min(1, grafts.share)})` }} /></span>
              <div className="pointer-events-auto relative z-20 mt-2 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-3 lg:mt-5">
                <button type="button" onClick={() => scene.current?.turnBy(0.9)} className="site-link">{j.turn} <RotateCw aria-hidden size={14} strokeWidth={1.8} /></button>
                <button type="button" onClick={() => scene.current?.clear()} className="site-link">{j.again} <RotateCcw aria-hidden size={14} strokeWidth={1.8} /></button>
                {grafts.share > 0.55 ? <PlanLink stage="NW6" technique="FUE Micro">{j.done}</PlanLink> : null}
              </div>
              <p className="mt-2 lg:mt-4 max-w-[48ch] text-[13px] leading-relaxed text-muted">{j.gameNote}</p>
            </article>
          </div>

          <nav aria-label={j.jump} className="relative z-20 mt-6">
            <ol className="flex gap-1.5 lg:gap-4">
              {[...STAGES.map((type) => t.types[type].name), j.gameTitle].map((name, index) => (
                <li key={name} className="flex-1">
                  <button type="button" aria-current={index === active ? "true" : undefined} aria-label={name} onClick={() => go(index)} className={cn("block w-full pt-3 text-start transition-colors duration-500", index === active ? "text-ink" : "text-muted hover:text-ink")}>
                    <span aria-hidden className={cn("block h-0.5 transition-colors duration-500", index <= active ? "bg-ink" : "bg-ink/20")} />
                    <span aria-hidden className="mt-2.5 hidden text-[13px] leading-snug lg:block">{name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div className="relative z-20 mt-4 flex items-center justify-between gap-4 text-[13px] text-muted">
            <p className={cn("transition-opacity duration-500", active === STOPS - 1 && "opacity-0")}>{j.scroll} ↓</p>
            <a href="#types" className="shrink-0 py-1 underline underline-offset-4 hover:text-ink">{j.skip}</a>
          </div>
        </div>

        {/* Above the words, so falling hair drifts across them. Only the planting takes the pointer. */}
        {failed ? null : <canvas ref={canvas} aria-hidden className={cn("journey-canvas pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-1000", live ? "opacity-100" : "opacity-0")} />}
        <div aria-hidden className="journey-floor" />
        <div onPointerDown={plant} onPointerMove={plant} className={cn("absolute inset-0 z-[11]", playing ? "journey-play" : "pointer-events-none")} />
      </div>
    </section>
  );
}
