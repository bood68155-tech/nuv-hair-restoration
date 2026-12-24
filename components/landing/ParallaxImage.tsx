"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/** Full-width picture that drifts slightly inside its frame while scrolling. */
export function ParallaxImage({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = frame.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const box = node.getBoundingClientRect();
      const progress = (box.top + box.height / 2 - window.innerHeight / 2) / window.innerHeight;
      node.style.setProperty("--drift", `${Math.max(-1, Math.min(1, progress)) * -5}%`);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div ref={frame} className={`relative overflow-hidden bg-band ${className}`}>
      <Image src={src} alt={alt} fill priority sizes="100vw" className="parallax object-cover" />
    </div>
  );
}
