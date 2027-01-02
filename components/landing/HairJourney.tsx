"use client";

import Image from "next/image";
import Link from "next/link";
import { RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import { Wordmark } from "@/components/landing/Brand";
import { Go } from "@/components/landing/Pieces";
import { PlanLink } from "@/components/landing/PlanLink";
import type { StoryScene } from "@/components/three/story";
import type { NextSlot } from "@/lib/availability";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { HAIR_TYPE_STAGE, hairTypeImage, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { WRAP } from "@/lib/wrap";
import { modelFile } from "@/components/three/files";

type Who = "man" | "woman";
const STAGES: readonly HairType[] = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare"];
/** Grafts that stand for a fully planted top, from the middle of the range the calculator gives for NW6. */
const FULL_GRAFTS = 3900;
/** Scroll length of one stop, in percent of the screen height. */
const STEP = 115;

/** Each stop rests for a while, then the hair moves on to the next one. */
function placeAt(progress: number, stops: number) {
  const scroll = Math.min(stops - 0.0001, progress * stops);
  const stop = Math.floor(scroll);
  const moving = Math.max(0, (scroll - stop - 0.26) / 0.74);
  return stop === stops - 1 ? stop : stop + moving;
}

/**
 * The home page opens on this. A head in the clinic at night changes as the page scrolls,
 * and at the end the visitor puts the hair back. He loses it; her parting widens.
 */
export function HairJourney({ lang, open, next }: { lang: Lang; open: boolean; next: NextSlot | null }) {
  const t = hairTypesCopy[lang];
  const j = t.journey;
  const site = landing[lang];
  const { requestSlot, openBooking } = useBooking();
  const track = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<StoryScene | null>(null);
  const [who, setWho] = useState<Who>("man");
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState<Who | null>(null);
  const [failed, setFailed] = useState(false);
  const [share, setShare] = useState(0);

  const woman = who === "woman";
  const stages = woman
    ? j.women.map((stage) => ({ ...stage, type: "women" as HairType }))
    : STAGES.map((type) => ({ name: t.types[type].name, short: t.types[type].short, mark: HAIR_TYPE_STAGE[type], type }));
  const stops = stages.length + 2;
  /** The planting, and after it the hair growing back by itself. */
  const end = active === stops - 2;
  const last = active === stops - 1;
  const live = ready === who && !failed;
  const playing = live && end;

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
      let place = placeAt(Math.max(0, Math.min(1, -top / Math.max(1, height - box.clientHeight))), stops);
      if (still) place = Math.round(place);
      // The last words come as soon as the hair starts to grow.
      setActive(place > stops - 1.85 ? stops - 1 : Math.min(stops - 2, Math.floor(place + 0.4)));
      box.style.setProperty("--place", String(place / (stops - 1)));
      box.style.setProperty("--left", String(Math.min(1, place * 1.4)));
      scene.current?.setPlace(place, box.clientWidth < 1024 ? 0 : lang === "ar" ? -1 : 1);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };

    async function start() {
      started = true;
      try {
        const Scene = who === "man" ? (await import("@/components/three/manScene")).ManScene : (await import("@/components/three/womanScene")).WomanScene;
        if (gone || !canvas.current) return;
        const light = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 2;
        const head = new Scene(canvas.current, {
          strands: light ? 26000 : 52000,
          fine: !light && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData,
          still,
          onReady: () => setReady(who),
          onLost: () => setFailed(true),
          onPlant: setShare,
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
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "mouse") scene.current?.look((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
    };
    window.addEventListener("pointermove", follow, { passive: true });
    window.addEventListener("scroll", request, { passive: true });
    return () => {
      gone = true;
      near.disconnect();
      size.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("pointermove", follow);
      cancelAnimationFrame(frame);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [lang, who, stops]);

  // Once one head is standing the other is fetched quietly, so the switch does not have to wait.
  useEffect(() => {
    if (!ready) return;
    const slow = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (slow?.saveData || /2g|3g/.test(slow?.effectiveType ?? "")) return;
    const files = ready === "man" ? ["/images/story-woman.webp", modelFile("head-woman.glb")] : ["/images/story-man.webp", modelFile("head-bald.glb"), modelFile("head-hair.glb")];
    const wait = setTimeout(() => files.forEach((file) => void fetch(file, { priority: "low" }).catch(() => undefined)), 2500);
    return () => clearTimeout(wait);
  }, [ready]);

  /** The other story starts from its first picture. */
  function change(to: Who) {
    if (to === who) return;
    setShare(0);
    setWho(to);
    if (active > 0) window.scrollTo({ top: track.current!.offsetTop, behavior: "instant" });
  }

  function go(stop: number) {
    const section = track.current!;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((stop + 0.15) / stops) * (section.offsetHeight - room.current!.clientHeight), behavior: "instant" });
  }

  function plant(event: PointerEvent<HTMLDivElement>) {
    if (!playing) return;
    const box = event.currentTarget.getBoundingClientRect();
    scene.current?.plant((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  }

  const words = (on: boolean) => ({ inert: !on, "data-on": on, className: cn("journey-words absolute inset-x-0 bottom-0 max-lg:z-20 lg:bottom-auto lg:top-0", end && "pointer-events-none") });
  const names = [...stages.map((stage) => stage.name), woman ? j.womanTitle : j.gameTitle, woman ? j.womanStrong : j.strong];

  return (
    <section id="top" ref={track} aria-label={j.label} className="journey relative bg-ink text-cream" style={{ height: `${stops * STEP + 100}svh` }}>
      <div ref={room} className="sticky top-0 h-svh overflow-hidden">
        {/* A consultation room at night, rendered for this page. It drifts as the head turns. */}
        <div aria-hidden className="journey-room">
          <Image src="/images/clinic-night.webp" alt="" fill priority sizes="115vw" className="object-cover" />
        </div>
        <div className={cn(WRAP, "journey-mark absolute inset-x-0 top-0 pt-[4.9rem]")}><Wordmark rise /></div>
        {/* Until the 3D scene is there, its own first picture stands on the same spot at the same size. */}
        <div aria-hidden={active === 0 ? true : undefined} className={cn("transition-opacity duration-700", active === 0 ? "journey-still" : "absolute inset-x-5 bottom-[42svh] top-20 lg:bottom-32 lg:end-[6vw] lg:start-auto lg:top-24 lg:w-[42vw]", live && "opacity-0")}>
          {active === 0
            ? <Image key={who} src={`/images/story-${who}.webp`} alt="" fill priority sizes="(min-width: 1024px) 100vh, 150vw" />
            : <Image src={hairTypeImage(stages[Math.min(active, stages.length - 1)].type)} alt="" fill sizes="(min-width: 1024px) 42vw, 90vw" className="head-fade object-contain object-bottom" />}
        </div>

        <div className={cn(WRAP, "relative flex h-full flex-col justify-end pb-6 pt-24 lg:pb-8")}>
          <div className="relative min-h-[16rem] lg:my-auto lg:min-h-[24rem] lg:w-[44%]">
            <div inert={active !== 0} data-on={active === 0} className="journey-words absolute inset-x-0 bottom-0 max-lg:z-20 lg:[@media(min-height:780px)]:-bottom-20">
              <h1 className="journey-name journey-opening"><span><span className="sr-only">{site.hero.title}. </span>{j.opening}</span></h1>
              <p className="site-body mt-3 max-w-[40ch] text-cream/80 lg:mt-5">{site.hero.one}</p>
              <div className="site-label relative z-20 mt-5 lg:mt-8">
                <p className="flex items-center gap-2.5">
                  <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-glow" : "border border-cream")} />
                  {open ? site.open : site.closed}
                </p>
                {next ? (
                  <p className="mt-1 text-cream/80">
                    {site.nextSlot}:{" "}
                    <button type="button" title={site.takeSlot} onClick={() => requestSlot({ doctorId: next.doctorId, date: next.date, slot: next.slot })} className="border-b border-current/50 text-cream transition-colors hover:border-current">
                      {formatDate(next.date, lang)} · <Ltr>{next.slot}</Ltr>
                    </button>
                  </p>
                ) : null}
              </div>
            </div>
            {stages.slice(1).map((stage, index) => (
              <article key={stage.name} {...words(index + 1 === active)}>
                {stage.mark ? <p className="site-label text-glow tabular-nums"><Ltr>{stage.mark}</Ltr></p> : null}
                <h2 className="journey-name mt-2"><span>{stage.name}</span></h2>
                <p className="site-body mt-3 max-w-[44ch] text-cream/80 lg:mt-5">{stage.short}</p>
                <Link href={`/hair-types/${stage.type}`} className="site-link relative z-20 mt-6">{t.details} <Go /></Link>
              </article>
            ))}
            <article {...words(end)}>
              <h2 className="journey-name"><span>{share >= 1 ? (woman ? j.womanBack : j.gameBack) : woman ? j.womanTitle : j.gameTitle}</span></h2>
              <p className="site-body mt-1 max-w-[44ch] text-cream/80 lg:mt-4">{share >= 1 ? j.backLead : woman ? j.womanLead : j.gameLead}</p>
              <p className="mt-3 flex items-baseline gap-3 lg:mt-5" aria-live="off"><span className="text-[2.1rem] font-semibold leading-none tracking-[-0.05em] tabular-nums lg:text-[4rem]"><Ltr>{woman ? `${Math.round(Math.min(1, share) * 100)}%` : formatNumber(Math.round((share * FULL_GRAFTS) / 10) * 10)}</Ltr></span><span className="site-label text-cream/70">{woman ? j.density : j.grafts}</span></p>
              <span aria-hidden className="mt-3 block h-1 max-w-sm bg-cream/20 lg:mt-4"><span className="block h-full origin-left bg-copper transition-transform duration-500 rtl:origin-right" style={{ transform: `scaleX(${Math.min(1, share)})` }} /></span>
              <div className="pointer-events-auto relative z-20 mt-2 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-3 lg:mt-5">
                <button type="button" onClick={() => scene.current?.turnBy(0.9)} className="site-link">{j.turn} <RotateCw aria-hidden size={14} strokeWidth={1.8} /></button>
                <button type="button" onClick={() => scene.current?.clear()} className="site-link">{j.again} <RotateCcw aria-hidden size={14} strokeWidth={1.8} /></button>
                {share <= 0.55 ? null : woman ? <Link href="/assessment?type=women" className="site-link">{j.womanDone} <Go /></Link> : <PlanLink stage="NW6" technique="FUE Micro">{j.done}</PlanLink>}
              </div>
              <p className="mt-2 max-w-[48ch] text-[13px] leading-relaxed text-cream/70 lg:mt-4">{woman ? j.womanNote : j.gameNote}</p>
            </article>
            <article {...words(last)}>
              <h2 className="journey-name"><span>{woman ? j.womanStrong : j.strong}</span></h2>
              <p className="site-body mt-3 max-w-[44ch] text-cream/80 lg:mt-5">{j.backLead}</p>
              <div className="relative z-20 mt-5 flex flex-wrap gap-x-8 gap-y-4">
                <button type="button" onClick={openBooking} className="site-link">{site.book} <Go /></button>
                <Link href={woman ? "/assessment?type=women" : "/assessment"} className="site-link">{t.assess} <Go /></Link>
              </div>
            </article>
          </div>

          <nav aria-label={j.jump} className="relative z-20 mt-5">
            <ol className="flex gap-1.5 lg:gap-4">
              {names.map((name, index) => (
                <li key={name} className="flex-1">
                  <button type="button" aria-current={index === active ? "true" : undefined} aria-label={name} onClick={() => go(index)} className={cn("block w-full pt-3 text-start transition-colors duration-500", index === active ? "text-cream" : "text-cream/60 hover:text-cream")}>
                    <span aria-hidden className={cn("block h-0.5 transition-colors duration-500", index <= active ? "bg-cream" : "bg-cream/25")} />
                    <span aria-hidden className="mt-2.5 hidden text-[13px] leading-snug lg:block">{name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div className="relative z-20 mt-4 flex items-center justify-between gap-4">
            <div role="group" aria-label={j.whose} className="flex border border-cream/40">
              {(["man", "woman"] as const).map((item) => (
                <button key={item} type="button" aria-pressed={who === item} onClick={() => change(item)} className={cn("site-label min-h-11 px-4 transition-colors duration-300", who === item ? "bg-cream text-ink" : "hover:bg-cream/15")}>{j[item]}</button>
              ))}
            </div>
            <a href="#intro" className="site-link shrink-0">{active === 0 ? j.scroll : j.skip} <Go down /></a>
          </div>
        </div>

        {/* Above the words, so falling hair drifts across them. Only the planting takes the pointer. */}
        {failed ? null : <canvas key={who} ref={canvas} aria-hidden className={cn("journey-canvas pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-1000", live ? "opacity-100" : "opacity-0")} />}
        <div aria-hidden className="journey-floor" />
        <div onPointerDown={plant} onPointerMove={plant} className={cn("absolute inset-0 z-[11]", playing ? "journey-play" : "pointer-events-none")} />
      </div>
    </section>
  );
}
