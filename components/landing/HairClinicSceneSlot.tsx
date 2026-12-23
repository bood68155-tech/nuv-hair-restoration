import { ArrowDownRight, ArrowLeft, ArrowRight } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { SectionLabel } from "@/components/SectionLabel";
import type { Dictionary, Lang } from "@/lib/i18n";

/**
 * HairClinicSceneSlot — architectural placeholder for the Phase 2 3D scalp mapper.
 *
 * The mount point is the <div id="hair-clinic-scene-slot" data-scene-slot="hair-clinic">
 * element below. It is already sized (aspect ratio + responsive grid) so a
 * React Three Fiber <Canvas> with a .glb scalp model can be dropped inside later
 * without changing the page layout. No 3D libraries are imported yet.
 */

function ScalpWireframe({ lang }: { lang: Lang }) {
  return (
    <svg
      viewBox="0 0 520 400"
      role="img"
      aria-label={lang === "ar" ? "هيكل مبدئي لخريطة الفروة ثلاثية الأبعاد" : "Wireframe preview of the 3D scalp map"}
      className="h-full w-full"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      {/* Ground plane in perspective */}
      <g opacity="0.28">
        <path d="M60 330 L260 248 L460 330 L260 372 Z" />
        <path d="M110 330 L260 270 L410 330 L260 350 Z" strokeDasharray="4 6" />
        <path d="M260 248 V372" strokeDasharray="3 5" />
      </g>

      {/* Head shell — stacked contour rings suggest a 3D form */}
      <g>
        <ellipse cx="260" cy="190" rx="92" ry="108" strokeWidth="1.6" />
        <ellipse cx="260" cy="190" rx="78" ry="94" opacity="0.65" />
        <ellipse cx="260" cy="190" rx="60" ry="74" opacity="0.45" strokeDasharray="5 5" />
        <ellipse cx="260" cy="190" rx="38" ry="48" opacity="0.3" />
        {/* Meridian arcs */}
        <path d="M260 82 C206 116 206 264 260 298" opacity="0.55" />
        <path d="M260 82 C314 116 314 264 260 298" opacity="0.55" />
        <path d="M168 190 H352" opacity="0.35" strokeDasharray="3 5" />
        <path d="M260 82 V298" opacity="0.35" strokeDasharray="3 5" />
      </g>

      {/* Hairline band (highlighted) */}
      <path d="M188 238 C192 186 222 152 260 152 C298 152 328 186 332 238" strokeWidth="2.8" />
      <path d="M196 246 C202 198 228 168 260 168 C292 168 318 198 324 246" strokeWidth="1" strokeDasharray="4 5" opacity="0.7" />

      {/* Graft direction vectors */}
      <g strokeWidth="1.2" opacity="0.9">
        <path d="M214 206 l-8 10 M234 182 l-5 11 M260 172 v12 M286 182 l5 11 M306 206 l8 10" />
      </g>

      {/* Zone highlights */}
      <g opacity="0.5" strokeDasharray="3 4">
        <path d="M226 214 C236 198 284 198 294 214" />
        <path d="M232 150 C244 128 276 128 288 150" />
      </g>

      {/* Node markers with callouts */}
      <g fill="currentColor" stroke="none">
        <circle cx="188" cy="238" r="3" />
        <circle cx="332" cy="238" r="3" />
        <circle cx="260" cy="152" r="3" />
        <circle cx="260" cy="140" r="2" opacity="0.6" />
      </g>
      <g strokeWidth="0.8" opacity="0.5">
        <path d="M182 248 L128 300 H78" />
        <path d="M338 248 L392 300 H446" />
        <path d="M266 146 L318 96 H368" />
      </g>
      <g fill="currentColor" stroke="none" className="font-en" fontSize="9" letterSpacing="1.6">
        <text x="78" y="294">NODE A / HAIRLINE</text>
        <text x="374" y="294">NODE B / TEMPLE</text>
        <text x="376" y="90">NODE C / CROWN</text>
      </g>

      {/* Dimension line */}
      <g opacity="0.55">
        <path d="M188 318 H332" />
        <path d="M188 312 V324 M332 312 V324" />
      </g>
      <text x="260" y="334" textAnchor="middle" fill="currentColor" stroke="none" className="font-en" fontSize="8" letterSpacing="1.4" opacity="0.7">
        68.4 MM — HAIRLINE WIDTH
      </text>
    </svg>
  );
}

export function HairClinicSceneSlot({ d, lang }: { d: Dictionary; lang: Lang }) {
  const s = d.scene;
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <section id="scene" className="relative overflow-hidden border-b border-line bg-band py-20 lg:py-28">
      <div className="shell">
        <SectionLabel index={s.index} label={s.eyebrow} accent={s.eyebrowAccent} />

        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-14" data-reveal>
          {/* Copy column */}
          <div className="flex flex-col lg:col-span-5">
            <span className="chip chip-dot w-fit border-line-strong">
              {s.status}
            </span>

            <h2 className="display-lg mt-7">{s.title}</h2>
            <p className="mt-6 max-w-lg text-base leading-[1.95] text-muted">{s.body}</p>

            <ol className="mt-10 border-t border-line">
              {s.phases.map((phase) => {
                const isNext = phase.state === "next";
                const isDone = phase.state === "done";
                return (
                  <li
                    key={phase.k}
                    className={`flex items-center gap-4 border-b border-line py-4 text-sm ${
                      isNext ? "text-ink" : "text-muted"
                    }`}
                  >
                    <span className={`font-en text-xs ${isNext ? "text-ink" : "text-muted"}`}>{phase.k}</span>
                    <span className="font-medium">{phase.v}</span>
                    <span className="ms-auto flex items-center gap-2">
                      {isDone ? (
                        <span className="label-en text-muted">{s.phaseDone}</span>
                      ) : isNext ? (
                        <span className="chip border-ink">
                          {s.phaseNext}
                          <ArrowDownRight size={12} strokeWidth={1.6} />
                        </span>
                      ) : (
                        <span className="h-1.5 w-1.5 bg-line-strong" aria-hidden />
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-8 flex flex-wrap gap-2">
              {s.specs.map((spec) => (
                <span key={spec} className="label-en border border-line px-2.5 py-1.5 text-muted">
                  {spec}
                </span>
              ))}
            </div>

            <a href="#calculator" className="btn btn-outline mt-9 w-fit">
              {s.cta}
              <Forward size={16} strokeWidth={1.6} />
            </a>
          </div>

          {/* 3D scene placeholder */}
          <div className="lg:col-span-7">
            <div className="border border-line bg-surface">
              <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
                <span className="label-en text-muted">
                  <Ltr>{s.hintTop}</Ltr>
                </span>
                <span className="label-en flex items-center gap-2 text-muted">
                  <span className="h-1.5 w-1.5 animate-pulse bg-ink" aria-hidden />
                  <Ltr>{s.hintSide}</Ltr>
                </span>
              </div>

              {/*
                PHASE 2 MOUNT POINT
                Drop <Canvas><ScalpModel url="/models/scalp.glb" /></Canvas> inside this div.
                Keep the wrapper classes so the page layout does not shift.
              */}
              <div
                id="hair-clinic-scene-slot"
                data-scene-slot="hair-clinic"
                data-ready-for="react-three-fiber-glb"
                className="blueprint-fine relative aspect-[4/3] overflow-hidden sm:aspect-[16/10]"
              >
                <span className="pointer-events-none absolute start-3 top-3 h-5 w-5 border-s border-t border-ink/60" aria-hidden />
                <span className="pointer-events-none absolute end-3 top-3 h-5 w-5 border-e border-t border-ink/60" aria-hidden />
                <span className="pointer-events-none absolute bottom-3 start-3 h-5 w-5 border-b border-s border-ink/60" aria-hidden />
                <span className="pointer-events-none absolute bottom-3 end-3 h-5 w-5 border-b border-e border-ink/60" aria-hidden />

                <div className="absolute inset-0 flex items-center justify-center p-6 text-ink sm:p-10">
                  <ScalpWireframe lang={lang} />
                </div>

                <div className="absolute inset-x-4 bottom-4 hidden flex-wrap items-center justify-between gap-2 sm:inset-x-6 sm:flex">
                  <span className="label-en border border-line bg-canvas px-2.5 py-1.5 text-ink">
                    <Ltr>.GLB — SCENE 02</Ltr>
                  </span>
                  <span className="label-en border border-line bg-canvas px-2.5 py-1.5 text-muted">
                    {s.slotLabel}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
                <span>{s.slotLabel}</span>
                <span className="label-en shrink-0">
                  <Ltr>R3F READY · 0 KB</Ltr>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
