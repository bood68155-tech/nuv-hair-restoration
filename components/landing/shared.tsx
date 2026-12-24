"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { Photo } from "@/components/landing/Photo";
import { useScrollProgress } from "@/components/landing/Motion";
import { cn } from "@/lib/cn";
import type { HeadLine } from "@/lib/landing";
import type { PhotoName } from "@/lib/photos";

const PLACE: Record<string, string> = { indent: "ps-[18%]", end: "text-end" };

/** Turns copy lines into RevealLines items; "a|b" spreads two words apart. */
export function toLines(lines: HeadLine[]) {
  return lines.map(({ text, at }) => {
    const [first, second] = text.split("|");
    return {
      className: at ? PLACE[at] : undefined,
      content: second ? (
        <span className="flex flex-wrap items-baseline justify-between gap-x-6">
          <span>{first}</span>
          <span>{second}</span>
        </span>
      ) : (
        first
      ),
    };
  });
}

/** NUV hat mark with the wordmark, recoloured to this site's palette. */
export function BrandMark({ sub, light = false, className }: { sub: string; light?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Image
        src={light ? "/images/nuv-mark-light.png" : "/images/nuv-mark.png"}
        alt=""
        width={180}
        height={190}
        priority
        className="h-[34px] w-auto shrink-0"
      />
      <span dir="ltr" className="font-[family-name:var(--font-sans)] text-[0.72rem] font-medium uppercase leading-[0.95] tracking-[-0.01em]">
        NUV
        <br />
        {sub}
      </span>
    </span>
  );
}

/** Picture that drifts slower than the page. */
export function ParallaxImage({ name, alt, className, sizes }: { name: PhotoName; alt: string; className?: string; sizes: string }) {
  const ref = useScrollProgress<HTMLDivElement>("through");
  return (
    <div
      ref={ref}
      className={cn("relative overflow-hidden rounded-[4px] bg-sand", className)}
      style={{ "--progress": 0 } as CSSProperties}
    >
      <Photo
        name={name}
        alt={alt}
        fill
        sizes={sizes}
        className="object-cover will-change-transform"
        style={{ transform: "translateY(calc((0.5 - var(--progress)) * 12%)) scale(1.16)" }}
      />
    </div>
  );
}
