"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useCanvas, type CanvasScene } from "@/components/landing/useCanvas";
import { clamp01, seeded } from "@/lib/strands";

interface Hair { x: number; lean: number; bend: number; full: number; sheds: number; starts: number; tone: number }
const TONES = ["#17201c", "#3d5146", "#96592f"];

/** Usual course: short stubble, shedding in the first weeks, new growth from about month three. */
function lengthAt(month: number, item: Hair): number {
  const stubble = 0.13 * (1 - clamp01((month - item.sheds) / 0.4));
  const growth = clamp01((month - item.starts) / (12 - item.starts));
  return Math.max(stubble, 0.025, Math.pow(growth, 0.85)) * item.full;
}

function createScene(target: { current: number }): CanvasScene {
  let list: Hair[] = [];
  let width = 0;
  let height = 0;
  let shown = 0;
  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      const random = seeded(12);
      list = Array.from({ length: Math.round(Math.min(560, width * 0.62)) }, () => {
        const x = random() * width;
        return {
          x,
          lean: 0.16 + Math.sin(x * 0.012) * 0.16 + (random() - 0.5) * 0.24,
          bend: 0.35 + random() * 0.5,
          full: height * (0.62 + random() * 0.3),
          sheds: 0.4 + random() * 0.7,
          starts: 2.4 + random() * 2.2,
          tone: random() < 0.08 ? 2 : random() < 0.4 ? 1 : 0,
        };
      });
    },
    draw(ctx, _time, still) {
      const gap = target.current - shown;
      shown = still || Math.abs(gap) < 0.01 ? target.current : shown + gap * 0.12;
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      const paths = TONES.map(() => new Path2D());
      for (const item of list) {
        const length = lengthAt(shown, item);
        const mx = item.x + Math.sin(item.lean) * length * 0.5;
        const my = height - Math.cos(item.lean) * length * 0.5;
        const end = item.lean + item.bend * (length / height);
        paths[item.tone].moveTo(item.x, height);
        paths[item.tone].quadraticCurveTo(mx, my, mx + Math.sin(end) * length * 0.5, my - Math.cos(end) * length * 0.5);
      }
      paths.forEach((path, index) => {
        ctx.strokeStyle = TONES[index];
        ctx.lineWidth = 1.5;
        ctx.stroke(path);
      });
      return shown !== target.current;
    },
  };
}

/** Drag through the first year and watch the same patch of hair change. */
export function GrowthSlider({ month, onChange, label, value, note, ticks }: {
  month: number;
  onChange: (month: number) => void;
  label: string;
  value: string;
  note: string;
  ticks: string[];
}) {
  const target = useRef(month);
  const { canvasRef, wake } = useCanvas(() => createScene(target));
  useEffect(() => {
    target.current = month;
    wake.current();
  }, [month, wake]);

  return (
    <div>
      <div className="flex flex-col justify-between gap-x-6 gap-y-3 sm:flex-row sm:items-end">
        <p className="display-card tabular-nums" aria-hidden>{value}</p>
        <p className="max-w-[17rem] text-xs sm:text-end leading-[1.6] text-muted">{note}</p>
      </div>
      <div aria-hidden className="relative mt-6 h-36 border-b border-ink sm:h-48">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>
      <input
        type="range"
        min={0}
        max={12}
        step={0.5}
        value={month}
        aria-label={label}
        aria-valuetext={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="range mt-4"
        style={{ "--fill": `${(month / 12) * 100}%` } as CSSProperties}
      />
      <div aria-hidden className="mt-1 flex justify-between text-xs text-muted">
        {ticks.map((tick) => <span key={tick}>{tick}</span>)}
      </div>
    </div>
  );
}
