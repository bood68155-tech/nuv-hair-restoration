"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { HeadScene } from "@/components/three/headScene";
import { cn } from "@/lib/cn";
import { hairTypeImage, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import type { Lang } from "@/lib/i18n";

/**
 * Frame for the 3D head. three.js and the models load only when the frame comes near the
 * screen. Until then, and where WebGL is missing, a still picture of the same type is shown.
 */
export function HeadStage({ lang, type, withPlan, priority = false, dark = false, className }: {
  lang: Lang;
  type: HairType;
  /** Offers the switch between the hair as it is and the graft plan. */
  withPlan: boolean;
  priority?: boolean;
  /** On a night background. */
  dark?: boolean;
  className?: string;
}) {
  const t = hairTypesCopy[lang];
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HeadScene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [wantsPlan, setWantsPlan] = useState(false);
  const planned = wantsPlan && withPlan;
  const wanted = useRef({ type, planned });
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    wanted.current = { type, planned };
    scene.current?.set(type, planned).catch(() => setFailed(true));
  }, [type, planned]);

  useEffect(() => {
    const box = frame.current!;
    let gone = false;
    let started = false;

    async function start() {
      started = true;
      try {
        const { HeadScene } = await import("@/components/three/headScene");
        if (gone || !canvas.current) return;
        const light = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 2;
        const head = new HeadScene(canvas.current, {
          strands: light ? 26000 : 42000,
          dark,
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setReady(true),
          onLost: () => setFailed(true),
        });
        scene.current = head;
        head.resize(box.clientWidth, box.clientHeight);
        await head.start(wanted.current.type, wanted.current.planned);
        // The choice may have changed while the first model was loading.
        if (!gone) await head.set(wanted.current.type, wanted.current.planned);
      } catch {
        if (!gone) setFailed(true);
      }
    }

    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) void start();
      scene.current?.setSeen(entry.isIntersecting);
    }, { rootMargin: "300px 0px" });
    near.observe(box);
    const size = new ResizeObserver(() => scene.current?.resize(box.clientWidth, box.clientHeight));
    size.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      size.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [dark]);

  function move(event: PointerEvent) {
    if (!drag.current) return;
    scene.current?.turn((event.clientX - drag.current.x) * 0.0085, (event.clientY - drag.current.y) * 0.005);
    drag.current = { x: event.clientX, y: event.clientY };
  }

  function press(event: KeyboardEvent) {
    const step = ({ ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] } as Record<string, [number, number]>)[event.key];
    if (!step) return;
    event.preventDefault();
    scene.current?.turn(...step);
  }

  const live = ready && !failed;
  return (
    <div className={cn("relative", className)}>
      <div
        ref={frame}
        role="img"
        tabIndex={live ? 0 : -1}
        aria-label={t.canvas(t.types[type].name)}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={press}
        className={cn("absolute inset-0 touch-pan-y select-none", live && "cursor-grab active:cursor-grabbing")}
      >
        <Image src={hairTypeImage(type)} alt="" fill priority={priority} draggable={false} sizes="(min-width: 1024px) 50vw, 100vw" className={cn("head-fade object-contain object-bottom transition-opacity duration-700", live && "opacity-0")} />
        {failed ? null : <canvas ref={canvas} aria-hidden className={cn("head-fade absolute inset-0 h-full w-full transition-opacity duration-700", live ? "opacity-100" : "opacity-0")} />}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3">
        {withPlan && !failed ? (
          <div className={cn("pointer-events-auto flex border", dark ? "border-cream/40 bg-ink" : "border-ink bg-sand")}>
            {[false, true].map((value) => (
              <button key={String(value)} type="button" aria-pressed={planned === value} onClick={() => setWantsPlan(value)} className={cn("site-label min-h-11 px-4 transition-colors duration-300", planned === value ? (dark ? "bg-cream text-ink" : "bg-ink text-cream") : dark ? "hover:bg-cream/15" : "hover:bg-cream")}>
                {value ? t.plan : t.now}
              </button>
            ))}
          </div>
        ) : <span />}
        {live ? <p className={cn("text-[13px]", dark ? "text-cream/70" : "text-muted", planned && "max-w-[34ch]")}>{planned ? t.planNote : t.drag}</p> : null}
      </div>
    </div>
  );
}
