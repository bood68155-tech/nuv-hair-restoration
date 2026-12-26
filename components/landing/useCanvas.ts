"use client";

import { useEffect, useRef } from "react";

export interface CanvasScene {
  /** Rebuild for a new size (CSS pixels). */
  resize: (width: number, height: number) => void;
  /** Draw at `time` ms. Return true to ask for another frame. */
  draw: (ctx: CanvasRenderingContext2D, time: number, still: boolean) => boolean;
  pointer?: (x: number, y: number) => void;
}

/**
 * Runs a 2D scene only while it is on screen and only while something changes.
 * Reduced motion gets the finished picture, drawn once.
 */
export function useCanvas(create: () => CanvasScene) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wake = useRef<() => void>(() => undefined);
  const factory = useRef(create);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const host = canvas?.parentElement;
    if (!canvas || !ctx || !host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = factory.current();
    let frame = 0;
    let visible = false;
    let sized = "";

    const tick = (time: number) => {
      frame = 0;
      if (!visible) return;
      if (scene.draw(ctx, time, reduced.matches) && !reduced.matches) frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    };
    wake.current = start;

    const measure = () => {
      const { width, height } = host.getBoundingClientRect();
      const next = `${Math.round(width)}x${Math.round(height)}`;
      if (next === sized || width === 0) return;
      sized = next;
      const ratio = Math.min(window.devicePixelRatio || 1, width < 700 ? 2 : 1.75);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      scene.resize(width, height);
      start();
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(host);
    const seen = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      start();
    });
    seen.observe(canvas);
    const move = (event: PointerEvent) => {
      if (!visible || event.pointerType === "touch") return;
      const box = canvas.getBoundingClientRect();
      scene.pointer?.(event.clientX - box.left, event.clientY - box.top);
      start();
    };
    if (scene.pointer && !reduced.matches) window.addEventListener("pointermove", move, { passive: true });
    return () => {
      sizes.disconnect();
      seen.disconnect();
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
      wake.current = () => undefined;
    };
  }, []);

  return { canvasRef, wake };
}
