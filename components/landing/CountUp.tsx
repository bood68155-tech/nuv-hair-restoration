"use client";

import { useEffect, useRef } from "react";
import { formatNumber } from "@/lib/format";

/** Counts up to the number inside strings such as "3,000+" once visible. Renders the final value without JS. */
export function CountUp({ value }: { value: string }) {
  const node = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = node.current;
    const match = value.match(/^(\D*)([\d,]+)(\D*)$/);
    if (!el || !match || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target = Number(match[2].replace(/,/g, ""));
    let raf = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (time: number) => {
        const p = Math.min(1, (time - start) / 1300);
        el.textContent = `${match[1]}${formatNumber(Math.round(target * (1 - (1 - p) ** 4)))}${match[3]}`;
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      el.textContent = value;
    };
  }, [value]);

  return <span ref={node}>{value}</span>;
}
