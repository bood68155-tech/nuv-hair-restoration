import Image from "next/image";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

const LETTERS = [
  "M0 0H58C130 120 270 236 386 268V0H400V300H372C230 272 90 170 14 40V300H0Z",
  "M460 0H516V150C516 240 580 288 672 288C764 288 846 236 846 130V0H860V130C860 245 770 300 655 300C535 300 460 240 460 140Z",
  "M905 0H970C1010 110 1070 210 1131 268C1200 200 1262 100 1304 0H1320C1270 125 1200 230 1125 300H1118C1030 220 950 110 905 0Z",
];

/** The NUV lettering, drawn for this site: wide, with one heavy and one hairline stroke per letter. */
export function Wordmark({ className, rise = false }: { className?: string; rise?: boolean }) {
  return (
    <svg viewBox="0 0 1320 300" aria-hidden className={cn("block w-full overflow-hidden", rise && "wordmark-rise", className)} fill="currentColor">
      {LETTERS.map((path, index) => (
        <path key={path} d={path} style={{ "--i": index } as CSSProperties} />
      ))}
    </svg>
  );
}

/** Outline of the NUV hat mark, one stroke after another. */
const HAT = [
  "M32 89C31 62 23 38 39 29C53 22 61 34 70 28C83 17 96 2 114 8C130 14 139 32 146 45",
  "M32 89C20 93 9 98 5 105C9 117 58 110 101 95C143 80 179 60 176 48C173 41 159 42 146 45",
  "M30 78C70 77 108 63 140 44",
  "M32 89C73 87 112 73 142 54",
  "M70 28C74 36 82 40 92 40",
  "M33 115A66 66 0 1 0 154 82",
];

export function HatLines({ className }: { className?: string }) {
  return (
    <svg viewBox="-4 -2 188 192" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <g opacity="0.14">{HAT.map((path) => <path key={path} d={path} />)}</g>
      {HAT.map((path, index) => (
        <path key={path} d={path} pathLength={1} className="hat-line" style={{ "--i": index } as CSSProperties} />
      ))}
    </svg>
  );
}

/** Hat mark with the lettering next to it, for headers and the admin. */
export function BrandMark({ sub, light = false, className }: { sub?: string; light?: boolean; className?: string }) {
  return (
    <span dir="ltr" className={cn("flex items-center gap-3", className)}>
      <Image src={light ? "/images/nuv-mark-light.png" : "/images/nuv-mark.png"} alt="" width={180} height={190} priority className="h-[34px] w-auto shrink-0" />
      <span className="block">
        <Wordmark className="!w-[3.9rem]" />
        {sub ? <span className="mt-1.5 block text-[0.625rem] font-semibold uppercase leading-none tracking-[0.02em]">{sub}</span> : null}
      </span>
    </span>
  );
}

/** Runs before paint: the opening plays once per visit, and not when arriving at a section link. */
const SEEN = "try{if(sessionStorage.nuvSeen||location.hash.length>1)document.documentElement.dataset.seen='1';sessionStorage.nuvSeen='1'}catch(e){}";

/** Opening: the hat draws itself, then five columns step away. CSS only, so it can never block the page. */
export function Opening({ left, right }: { left: string; right: string }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SEEN }} />
      <div aria-hidden className="opening">
        {[0, 1, 2, 3, 4].map((index) => <span key={index} className="opening-step" style={{ "--i": index } as CSSProperties} />)}
        <div className="opening-face">
          <p className="site-label max-w-[13rem]">{left}</p>
          <HatLines className="h-44 w-auto" />
          <p className="site-label max-w-[13rem] text-end">{right}</p>
        </div>
      </div>
    </>
  );
}

/** Twelve hairlines over the whole page. */
export function GridLines() {
  return <div aria-hidden className="grid-lines" />;
}
