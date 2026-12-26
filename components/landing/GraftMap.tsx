"use client";

import { useEffect, useRef } from "react";
import { useCanvas, type CanvasScene } from "@/components/landing/useCanvas";
import { cn } from "@/lib/cn";
import { GRAFTS_PER_STRAND, HEAD, ZONE_PATHS, easeOut, growthAngle, insideHead, isBald, seeded } from "@/lib/strands";
import { SELECTABLE_ZONES, type NorwoodStage, type SelectableZone } from "@/types/clinic";

interface Plan { stage: NorwoodStage; zones: SelectableZone[]; grafts: number }
interface Hair { x: number; y: number; angle: number; length: number; order: number }

function strand(path: Path2D, item: Hair, grown: number) {
  const length = item.length * grown;
  const mx = item.x + Math.cos(item.angle) * length * 0.55;
  const my = item.y + Math.sin(item.angle) * length * 0.55;
  path.moveTo(item.x, item.y);
  path.quadraticCurveTo(mx, my, mx + Math.cos(item.angle + 0.35) * length * 0.5, my + Math.sin(item.angle + 0.35) * length * 0.5);
}

function createScene(plan: { current: Plan }): CanvasScene {
  let scale = 1;
  let left = 0;
  let top = 0;
  let width = 0;
  let height = 0;
  let key = "";
  let changed = 0;
  let own: Hair[] = [];
  let planted: Hair[] = [];

  function build(ctx: CanvasRenderingContext2D) {
    const { stage, zones, grafts } = plan.current;
    const random = seeded(21);
    const paths = zones.map((zone) => new Path2D(ZONE_PATHS[zone]));
    own = [];
    for (let index = 0; index < 5200; index += 1) {
      const x = HEAD.cx + (random() * 2 - 1) * HEAD.rx;
      const y = HEAD.cy + (random() * 2 - 1) * HEAD.ry;
      const length = 11 + random() * 12;
      const wild = (random() - 0.5) * 0.4;
      if (insideHead(x, y, 3) && !isBald(x, y, stage)) own.push({ x, y, angle: growthAngle(x, y) + wild, length, order: 0 });
    }
    planted = [];
    const wanted = Math.round(grafts / GRAFTS_PER_STRAND);
    // Hit tests ignore the drawing scale.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let tries = 0; planted.length < wanted && tries < 60000 && paths.length > 0; tries += 1) {
      const x = 78 + random() * 164;
      const y = 40 + random() * 264;
      if (!paths.some((path) => ctx.isPointInPath(path, x, y))) continue;
      // Bare skin first; what is left thickens the hair around it.
      if (tries < 30000 && !isBald(x, y, stage)) continue;
      planted.push({ x, y, angle: growthAngle(x, y) + (random() - 0.5) * 0.3, length: 12 + random() * 9, order: (y - 40) / 264 + random() * 0.2 });
    }
    ctx.restore();
  }

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      scale = Math.min(width / HEAD.width, height / HEAD.height);
      left = (width - HEAD.width * scale) / 2;
      top = (height - HEAD.height * scale) / 2;
    },
    draw(ctx, time, still) {
      const next = JSON.stringify(plan.current);
      if (next !== key) {
        key = next;
        changed = time;
        build(ctx);
      }
      const age = still ? 9 : (time - changed) / 1500;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      ctx.lineCap = "round";
      ctx.fillStyle = "#2a3731";
      ctx.beginPath();
      ctx.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      const base = new Path2D();
      for (const item of own) strand(base, item, 1);
      ctx.strokeStyle = "rgba(174, 191, 177, 0.62)";
      ctx.lineWidth = 0.55;
      ctx.stroke(base);

      const roots = new Path2D();
      const fresh = new Path2D();
      for (const item of planted) {
        const grown = easeOut((age - item.order * 0.6) / 0.5);
        if (grown <= 0) continue;
        roots.moveTo(item.x + 0.8, item.y);
        roots.arc(item.x, item.y, 0.8, 0, Math.PI * 2);
        strand(fresh, item, grown);
      }
      ctx.fillStyle = "#f3d3b5";
      ctx.fill(roots);
      ctx.strokeStyle = "#e2a878";
      ctx.lineWidth = 0.85;
      ctx.stroke(fresh);
      ctx.restore();
      return age < 1.4;
    },
  };
}

/**
 * Head from above. Pale strands are the hair that stays at this Norwood stage, copper strands
 * are the planned grafts. The zones are buttons and share their state with the calculator.
 */
export function GraftMap({ stage, zones, grafts, labels, onToggle, front }: {
  stage: NorwoodStage;
  zones: SelectableZone[];
  grafts: number;
  labels: Record<SelectableZone, string>;
  onToggle: (zone: SelectableZone) => void;
  front: string;
}) {
  const plan = useRef<Plan>({ stage, zones, grafts });
  const { canvasRef, wake } = useCanvas(() => createScene(plan));
  useEffect(() => {
    plan.current = { stage, zones, grafts };
    wake.current();
  }, [stage, zones, grafts, wake]);

  return (
    <div className="relative mx-auto aspect-[320/372] h-full max-h-full max-w-full">
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
      <svg viewBox={`0 0 ${HEAD.width} ${HEAD.height}`} className="absolute inset-0 h-full w-full overflow-visible">
        <path aria-hidden d="M160 8 v16 M154 14 l6 -6 6 6" fill="none" stroke="var(--color-gold-light)" strokeWidth="1.2" />
        <text aria-hidden x="172" y="19" fontSize="10" fill="var(--color-gold-light)" style={{ direction: "ltr" }}>{front}</text>
        {SELECTABLE_ZONES.map((zone) => {
          const on = zones.includes(zone);
          return (
            <path
              key={zone}
              d={ZONE_PATHS[zone]}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={labels[zone]}
              onClick={() => onToggle(zone)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onToggle(zone);
              }}
              className={cn("zone-hit", on && "is-on")}
            />
          );
        })}
      </svg>
    </div>
  );
}

/** Dot picture of one Norwood stage: filled dots keep their hair, faint dots have lost it. */
export function NorwoodGlyph({ stage, className }: { stage: NorwoodStage; className?: string }) {
  const kept: string[] = [];
  const lost: string[] = [];
  for (let row = 0; row * 11 < HEAD.height; row += 1) {
    for (let x = 44 + (row % 2) * 6; x < 280; x += 12) {
      const y = 26 + row * 11;
      if (!insideHead(x, y, 2)) continue;
      (isBald(x, y, stage) ? lost : kept).push(`M${x} ${y}h0`);
    }
  }
  return (
    <svg viewBox="40 24 240 328" aria-hidden className={className} strokeLinecap="round" fill="none">
      <path d={lost.join("")} stroke="var(--color-line-dark)" strokeWidth="3" />
      <path d={kept.join("")} stroke="var(--color-ink)" strokeWidth="7.4" />
    </svg>
  );
}
