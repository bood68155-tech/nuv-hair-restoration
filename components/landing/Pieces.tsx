"use client";

import type { CSSProperties, ReactNode } from "react";
import { useInView, useScrollProgress } from "@/components/landing/Motion";
import { Photo } from "@/components/landing/Photo";
import { cn } from "@/lib/cn";
import type { PhotoName } from "@/lib/photos";

export const WRAP = "mx-auto w-full max-w-[1760px] px-5 sm:px-8 lg:px-[2.9vw]";

/** Heading whose words rise out of their own line, one after another. Wraps like normal text. */
export function RiseText({ as: Tag = "h2", text, className, id }: { as?: "h1" | "h2" | "h3" | "p"; text: string; className?: string; id?: string }) {
  const { ref, visible } = useInView<HTMLElement>(0.2);
  return (
    <Tag ref={ref as never} id={id} className={cn("rise", visible && "is-visible", className)}>
      {text.split(" ").map((word, index) => (
        <span key={`${word}-${index}`}>
          <span className="rise-word"><span style={{ "--i": index } as CSSProperties}>{word}</span></span>{" "}
        </span>
      ))}
    </Tag>
  );
}

/** Photo uncovered by five columns that step away, then drifts slightly with the scroll. */
export function StepPhoto({ name, alt, sizes, className, at, cover = "cream", children }: {
  name: PhotoName;
  alt: string;
  sizes: string;
  className?: string;
  at?: string;
  /** Colour behind the photo, so the columns read as the page itself. */
  cover?: "cream" | "ink";
  children?: ReactNode;
}) {
  const drift = useScrollProgress<HTMLDivElement>("through");
  const { ref, visible } = useInView<HTMLDivElement>(0.18);
  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      <div ref={drift} className="absolute inset-0" style={{ "--progress": 0 } as CSSProperties}>
        <Photo name={name} alt={alt} fill sizes={sizes} className="photo-grade object-cover" style={{ objectPosition: at, transform: "translateY(calc((0.5 - var(--progress)) * 7%)) scale(1.09)" }} />
      </div>
      <div aria-hidden className={cn("steps", visible && "is-open", cover === "ink" ? "text-ink" : "text-cream")}>
        {[0, 1, 2, 3, 4].map((index) => <span key={index} style={{ "--i": index } as CSSProperties} />)}
      </div>
      {children}
    </div>
  );
}

/** Label and value rows between hairlines. */
export function Facts({ rows, className }: { rows: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("border-t border-current/15", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[1fr_1.35fr] gap-4 border-b border-current/15 py-3">
          <dt className="site-label flex items-center gap-2.5"><span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />{label}</dt>
          <dd className="site-label">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Direction-aware text arrow used in every link. */
export function Go({ down = false }: { down?: boolean }) {
  return <span aria-hidden className={cn("go", down && "go-down")}>{down ? "↓" : "→"}</span>;
}
