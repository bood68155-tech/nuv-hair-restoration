import type { CSSProperties } from "react";
import { Ltr } from "@/components/Ltr";
import { SectionLabel } from "@/components/SectionLabel";
import type { Dictionary, Lang } from "@/lib/i18n";

/** Lightweight SVG technical study of the scalp zones — no 3D libraries. */
function HairlineStudy({ lang }: { lang: Lang }) {
  return (
    <svg
      viewBox="0 0 420 520"
      role="img"
      aria-label={lang === "ar" ? "دراسة فنية لمناطق فروة الرأس وخط الشعر" : "Technical study of scalp zones and hairline"}
      className="h-full w-full text-ink"
      fill="none"
    >
      <defs>
        <pattern id="donorHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
        </pattern>
      </defs>

      {/* Registration marks & axes */}
      <g opacity="0.5" stroke="currentColor" strokeWidth="0.7">
        <line x1="210" y1="28" x2="210" y2="492" strokeDasharray="2 6" />
        <line x1="40" y1="262" x2="380" y2="262" strokeDasharray="2 6" />
        <path d="M210 22v12M204 28h12M40 262h-8M40 256v12" />
      </g>

      {/* Scalp silhouette (front view) */}
      <path
        d="M100 470 C100 470 96 352 98 268 C100 162 142 86 210 86 C278 86 320 162 322 268 C324 352 320 470 320 470"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.75"
      />
      <path d="M148 470 C150 436 168 418 210 418 C252 418 270 436 272 470" stroke="currentColor" strokeWidth="1" opacity="0.4" />

      {/* Donor zones (hatched) */}
      <path
        d="M100 236 C94 262 92 322 98 356 L130 348 C124 314 124 268 130 244 Z"
        fill="url(#donorHatch)"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.8"
      />
      <path
        d="M320 236 C326 262 328 322 322 356 L290 348 C296 314 296 268 290 244 Z"
        fill="url(#donorHatch)"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.8"
      />

      {/* Zone boundaries */}
      <path d="M112 318 C148 296 176 286 210 286 C244 286 272 296 308 318" stroke="currentColor" strokeWidth="1" strokeDasharray="5 5" opacity="0.6" />
      <path d="M150 138 C168 102 252 102 270 138" stroke="currentColor" strokeWidth="1" strokeDasharray="5 5" opacity="0.6" />

      {/* Engineered hairline (bold) */}
      <path
        d="M102 258 C108 198 128 162 158 152 C178 146 194 140 210 140 C226 140 242 146 262 152 C292 162 312 198 318 258"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="square"
      />
      {/* Graft direction arrows along the hairline */}
      <g stroke="currentColor" strokeWidth="1.1" opacity="0.85">
        <path d="M134 188l-5 7M154 166l-4 8M180 152l-2 9M210 146v9M240 152l2 9M266 166l4 8M286 188l5 7" />
      </g>

      {/* Leader lines + technical labels */}
      <g stroke="currentColor" strokeWidth="0.7" opacity="0.55">
        <path d="M146 168 L72 128 H46" />
        <path d="M214 300 L296 338 H338" />
        <path d="M210 122 L266 72 H316" />
        <path d="M112 300 L64 360 H40" />
      </g>
      <g fill="currentColor" className="font-en" fontSize="9" letterSpacing="1.6">
        <text x="46" y="121">HAIRLINE</text>
        <text x="300" y="331">MID-SCALP</text>
        <text x="276" y="64">CROWN</text>
        <text x="40" y="374">DONOR</text>
      </g>
      <g fill="currentColor" fontSize="8" opacity="0.55" className="font-en" letterSpacing="1.2">
        <text x="40" y="386">SAFE ZONE</text>
        <text x="30" y="42">SCALE 1:1</text>
        <text x="300" y="42">NUV / STUDY 02</text>
      </g>
    </svg>
  );
}

export function AboutPhilosophy({ d, lang }: { d: Dictionary; lang: Lang }) {
  const p = d.philosophy;

  return (
    <section id="about" className="border-b border-line py-20 lg:py-28">
      <div className="shell">
        <SectionLabel index={p.index} label={p.eyebrow} accent={p.eyebrowAccent} />

        <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12" data-reveal>
          <h2 className="display-lg lg:col-span-8">{p.title}</h2>
          <p className="label-en hidden self-end text-muted lg:col-span-4 lg:block lg:text-end">
            {p.eyebrowAccent} — {p.pillarsTitle}
          </p>
        </div>

        <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-14">
          {/* Narrative */}
          <div className="flex flex-col justify-between gap-10 lg:col-span-6 xl:col-span-5">
            <div className="space-y-7">
              {p.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="text-base leading-[2] text-muted lg:text-[1.0625rem]">
                  {paragraph}
                </p>
              ))}
            </div>

            <blockquote className="border-s-2 border-ink ps-6">
              <p className="display-md">
                {p.lgTitleBefore} <span className="text-muted">{p.lgTitleAccent}</span>
              </p>
              <footer className="mt-4 text-sm leading-7 text-muted">{p.lgTitleAfter}</footer>
            </blockquote>
          </div>

          {/* Technical study */}
          <figure className="relative lg:col-span-6 xl:col-span-7">
            <div className="relative border border-line bg-surface">
              <div className="blueprint-fine relative aspect-[4/5] overflow-hidden sm:aspect-[5/4] xl:aspect-[4/3]">
                <div className="absolute inset-0 p-6 sm:p-10">
                  <HairlineStudy lang={lang} />
                </div>
                <span className="label-en absolute end-4 top-4 bg-canvas px-2 py-1 text-muted">FIG. 02</span>
              </div>
              <figcaption className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-xs text-muted">
                <span>{p.imageCaption}</span>
                <span className="label-en shrink-0">NUV / 02</span>
              </figcaption>
            </div>
          </figure>
        </div>

        {/* Numbered pillars */}
        <div className="mt-16 grid gap-px border border-line bg-line md:grid-cols-3">
          {p.pillars.map((pillar, index) => (
            <article
              key={pillar.no}
              data-reveal
              style={{ "--reveal-delay": `${index * 90}ms` } as CSSProperties}
              className="group flex flex-col bg-surface p-7 transition-colors duration-500 hover:bg-band lg:p-10"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="font-en text-5xl font-light leading-none tracking-[-0.04em] lg:text-6xl">{pillar.no}</span>
                {lang === "ar" ? <span className="label-en pt-1 text-end text-muted">{pillar.en}</span> : null}
              </div>
              <h3 className="mt-10 text-xl font-medium lg:mt-14 lg:text-2xl">{pillar.title}</h3>
              <p className="mt-4 text-sm leading-[1.95] text-muted">{pillar.body}</p>
              <span className="mt-8 h-px w-10 bg-ink transition-all duration-500 group-hover:w-20" aria-hidden />
            </article>
          ))}
        </div>

        {/* Clinic metrics */}
        <dl className="mt-16 grid grid-cols-2 border-y border-line lg:grid-cols-4">
          {p.metrics.map((metric, index) => (
            <div
              key={metric.label}
              className={`border-line px-4 py-7 sm:px-6 lg:py-9 ${
                index % 2 === 1 ? "border-s" : ""
              } ${index > 1 ? "border-t lg:border-t-0" : ""} ${
                index > 0 ? "lg:border-s lg:ps-8" : "lg:ps-0"
              }`}
            >
              <dt className="sr-only">{metric.label}</dt>
              <dd>
                <span className="font-en block text-2xl font-medium tracking-tight sm:text-3xl lg:text-[2.5rem]">
                  <Ltr>{metric.value}</Ltr>
                </span>
                <span className="mt-2 block text-xs leading-5 text-muted sm:text-sm">{metric.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
