"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Ltr } from "@/components/Ltr";
import { Go } from "@/components/landing/Pieces";
import { PlanLink } from "@/components/landing/PlanLink";
import type { GalleryMoment, HeadScene } from "@/components/three/headScene";
import { cn } from "@/lib/cn";
import { HAIR_TYPE_STAGE, HAIR_TYPES, hairTypeImage, hasPlan } from "@/lib/hairTypes";
import { hairTypesCopy, TYPE_TECHNIQUE } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";
import { WRAP } from "@/lib/wrap";

const COUNT = HAIR_TYPES.length;
const smooth = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Each type gets an equal stretch of scroll: the light arrives, stays, and goes out before the next one. */
function momentAt(progress: number): { index: number; lit: number; pass: number } {
  const place = Math.min(COUNT - 0.0001, progress * COUNT);
  const index = Math.floor(place);
  const part = place - index;
  const arriving = index === 0 ? smooth(-0.3, 0.16, part) : smooth(0.04, 0.34, part);
  const leaving = index === COUNT - 1 ? 0 : smooth(0.78, 0.97, part);
  return { index, lit: arriving * (1 - leaving), pass: arriving - 1 + leaving };
}

/**
 * A dark room where every hair type is lit in turn as the page scrolls. The hair changes while
 * the light is out. All the words are in the page from the start; only the current ones show.
 */
export function HairTypesGallery({ lang }: { lang: Lang }) {
  const t = hairTypesCopy[lang];
  const track = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HeadScene | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const shown = useRef(0);
  const [active, setActive] = useState(0);
  const [lit, setLit] = useState(true);
  const [planned, setPlanned] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const section = track.current!;
    const box = room.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gone = false;
    let started = false;
    let frame = 0;

    const moment = (): GalleryMoment & { index: number } => {
      const { top, height } = section.getBoundingClientRect();
      const now = momentAt(Math.max(0, Math.min(1, -top / Math.max(1, height - box.clientHeight))));
      const side = box.clientWidth < 1024 ? 0 : lang === "ar" ? -1 : 1;
      return still ? { index: now.index, lit: 1, pass: 0, side } : { ...now, side };
    };

    const update = () => {
      frame = 0;
      const { index, ...now } = moment();
      if (index !== shown.current) {
        shown.current = index;
        setActive(index);
        setPlanned(false);
        scene.current?.cut(HAIR_TYPES[index]);
      }
      setLit(now.lit > 0.3);
      scene.current?.setMoment(now);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    const fit = () => {
      update();
      scene.current?.resize(box.clientWidth, box.clientHeight);
    };

    async function start() {
      started = true;
      try {
        const { HeadScene } = await import("@/components/three/headScene");
        if (gone || !canvas.current) return;
        const light = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 2;
        const head = new HeadScene(canvas.current, { strands: light ? 26000 : 42000, still, onReady: () => setReady(true), onLost: () => setFailed(true) });
        scene.current = head;
        const { index, ...now } = moment();
        shown.current = index;
        setActive(index);
        head.setMoment(now);
        head.resize(box.clientWidth, box.clientHeight);
        await head.start(HAIR_TYPES[index], false);
        if (gone) return;
        // The page may have moved on while the first model was loading.
        if (shown.current !== index) head.cut(HAIR_TYPES[shown.current]);
        fit();
        await head.loadAll();
      } catch {
        if (!gone) setFailed(true);
      }
    }

    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) void start();
      scene.current?.setSeen(entry.isIntersecting);
    }, { rootMargin: "300px 0px" });
    near.observe(section);
    const size = new ResizeObserver(fit);
    size.observe(box);
    window.addEventListener("scroll", request, { passive: true });
    update();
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

  function go(index: number) {
    const section = track.current!;
    const length = section.offsetHeight - room.current!.clientHeight;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((index + (index === 0 ? 0 : 0.5)) / COUNT) * length, behavior: "instant" });
  }

  function plan(value: boolean) {
    setPlanned(value);
    scene.current?.set(HAIR_TYPES[active], value).catch(() => setFailed(true));
  }

  const live = ready && !failed;
  return (
    <section id="gallery" ref={track} aria-label={t.gallery.label} className="relative bg-ink text-cream" style={{ height: `${COUNT * 95 + 100}svh` }}>
      <div ref={room} className="sticky top-0 h-svh overflow-hidden">
        <div
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            scene.current?.turn((event.clientX - drag.current.x) * 0.0085, (event.clientY - drag.current.y) * 0.005);
            drag.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          className={cn("absolute inset-0 touch-pan-y select-none", live && "cursor-grab active:cursor-grabbing")}
        >
          {/* Shown while the 3D head loads, and instead of it where WebGL is missing. */}
          <div className={cn("absolute inset-x-5 bottom-[40svh] top-20 transition-opacity duration-700 lg:bottom-32 lg:end-[6vw] lg:start-auto lg:top-24 lg:w-[42vw]", live && "opacity-0")}>
            <Image src={hairTypeImage(HAIR_TYPES[active])} alt="" fill priority draggable={false} sizes="(min-width: 1024px) 42vw, 90vw" className="head-fade object-contain object-bottom" />
          </div>
          {failed ? null : <canvas ref={canvas} aria-hidden className={cn("gallery-canvas absolute inset-0 h-full w-full transition-opacity duration-1000", live ? "opacity-100" : "opacity-0")} />}
        </div>

        <div className={cn(WRAP, "pointer-events-none relative flex h-full flex-col justify-end pb-6 pt-24 lg:pb-10")}>
          <div className="relative min-h-[17rem] lg:mb-auto lg:mt-auto lg:min-h-[24rem] lg:w-[46%]">
            {HAIR_TYPES.map((type, index) => {
              const on = index === active;
              const stage = HAIR_TYPE_STAGE[type];
              const technique = TYPE_TECHNIQUE[type];
              return (
                <article key={type} inert={!on} data-on={on && lit} className="gallery-words absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-0">
                  <p className="site-label text-cream/70 tabular-nums"><Ltr>{String(index + 1).padStart(2, "0")}/{String(COUNT).padStart(2, "0")}{stage ? ` · ${stage}` : ""}</Ltr></p>
                  <h2 className="gallery-name mt-2 lg:mt-4"><span>{t.types[type].name}</span></h2>
                  <p className="site-body mt-3 max-w-[46ch] text-cream/85 lg:mt-5">{t.types[type].short}</p>
                  <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-x-7 gap-y-4 lg:mt-8">
                    <Link href={`/hair-types/${type}`} className="site-link">{t.details} <Go /></Link>
                    {hasPlan(type) && stage && technique ? <PlanLink stage={stage} technique={technique}>{t.calculate}</PlanLink> : null}
                    {hasPlan(type) && live ? (
                      <span className="flex border border-cream/60">
                        {[false, true].map((value) => (
                          <button key={String(value)} type="button" aria-pressed={planned === value} onClick={() => plan(value)} className={cn("site-label min-h-11 px-4 transition-colors duration-300 focus-visible:outline-cream", planned === value ? "bg-cream text-ink" : "hover:bg-cream/15")}>{value ? t.plan : t.now}</button>
                        ))}
                      </span>
                    ) : null}
                  </div>
                  <p className={cn("mt-4 max-w-[46ch] text-[13px] leading-relaxed text-cream/65", !(planned && on) && "hidden")}>{t.planNote}</p>
                </article>
              );
            })}
          </div>

          <nav aria-label={t.gallery.jump} className="pointer-events-auto mt-6">
            <ol className="flex gap-1.5 lg:gap-5">
              {HAIR_TYPES.map((type, index) => (
                <li key={type} className="flex-1">
                  <button type="button" aria-current={index === active ? "true" : undefined} aria-label={t.types[type].name} onClick={() => go(index)} className={cn("group block w-full pt-3 text-start transition-colors duration-500 focus-visible:outline-cream", index === active ? "text-cream" : "text-cream/55 hover:text-cream")}>
                    <span aria-hidden className="relative block h-0.5 bg-cream/25">
                      <span className="absolute inset-0 origin-left bg-cream transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] rtl:origin-right" style={{ transform: `scaleX(${index <= active ? 1 : 0})` } as CSSProperties} />
                    </span>
                    <span aria-hidden className="mt-2.5 hidden text-[13px] leading-snug lg:block">{t.types[type].name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mt-4 flex items-center justify-between gap-4 text-[13px] text-cream/65">
            <p>{t.gallery.scroll}{live ? <span className="hidden sm:inline"> · {t.drag}</span> : null}</p>
            <a href="#types" className="pointer-events-auto shrink-0 py-1 underline underline-offset-4 hover:text-cream">{t.gallery.skip}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
