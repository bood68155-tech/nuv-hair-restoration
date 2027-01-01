"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { seeded } from "@/lib/strands";

const WIDTH = 1700;
const HEIGHT = 34;
/** Hairs are drawn in a few groups, so a whole line costs six moving elements and not two hundred. */
const GROUPS = 6;

function draw(seed: number, density: number) {
  const random = seeded(seed);
  const groups = Array.from({ length: GROUPS }, () => "");
  const count = Math.round(70 + density * 330);
  for (let at = 0; at < count; at += 1) {
    const x = ((at + random() * 0.9) / count) * WIDTH;
    // Hair grows in clumps: some places stay thin.
    const clump = 0.5 + 0.5 * Math.sin(x * 0.011 + seed) * Math.sin(x * 0.0047 + seed * 2.3);
    if (random() > 0.35 + density * 0.45 + clump * 0.4) continue;
    const tall = (7 + random() * 17) * (0.55 + clump * 0.6);
    const lean = 3 + random() * 9 + clump * 4;
    groups[at % GROUPS] += `M${x.toFixed(1)} ${HEIGHT}q${(lean * 0.15).toFixed(1)} ${(-tall * 0.65).toFixed(1)} ${lean.toFixed(1)} ${(-tall).toFixed(1)}`;
  }
  return groups;
}

/** The site's dividing line: a hairline. It grows when it comes into view and bends under the pointer. */
export function HairRule({ seed = 1, density = 0.6, className }: { seed?: number; density?: number; className?: string }) {
  const line = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const item = line.current!;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      item.dataset.grown = "";
      seen.disconnect();
    }, { rootMargin: "0px 0px -8% 0px" });
    seen.observe(item);
    return () => seen.disconnect();
  }, []);
  return (
    <svg ref={line} aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" className={cn("hair-rule", className)}>
      {draw(seed, density).map((path, index) => <path key={index} d={path} style={{ "--i": index } as CSSProperties} />)}
    </svg>
  );
}
