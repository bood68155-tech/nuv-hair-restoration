"use client";

import { useEffect, useRef } from "react";
import type { PhotoPoint } from "@/lib/clinicRecords";
import { HEAD, growthAngle, insideHead, isBald, seeded } from "@/lib/strands";
import type { NorwoodStage } from "@/types/clinic";

/** Share of the planted hair showing at each review, and its length. */
const GROWN: Record<PhotoPoint, [share: number, length: number]> = {
  before: [0, 0], day: [1, 0], m1: [0.15, 0.25], m3: [0.35, 0.4], m6: [0.75, 0.75], m12: [1, 1],
};

/** Scalp from above for the demo patients. Real patients get real photos in the same frame. */
export function ScalpSample({ stage, point, label }: { stage: NorwoodStage; point: PhotoPoint; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = HEAD.width * 2;
    canvas.height = HEAD.height * 2;
    ctx.scale(2, 2);
    ctx.fillStyle = "#2b2a35";
    ctx.fillRect(0, 0, HEAD.width, HEAD.height);
    ctx.fillStyle = "#c79a78";
    ctx.beginPath();
    ctx.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const random = seeded(7);
    const [share, length] = GROWN[point];
    const hair = new Path2D();
    const dots = new Path2D();
    for (let index = 0; index < 9000; index += 1) {
      const x = HEAD.cx + (random() * 2 - 1) * HEAD.rx;
      const y = HEAD.cy + (random() * 2 - 1) * HEAD.ry;
      const size = 9 + random() * 10;
      const angle = growthAngle(x, y) + (random() - 0.5) * 0.4;
      const pick = random();
      if (!insideHead(x, y, 3)) continue;
      const bald = isBald(x, y, stage);
      if (bald && (y < 66 || pick > 0.62)) continue;
      if (bald && point === "day") {
        dots.moveTo(x + 0.8, y);
        dots.arc(x, y, 0.8, 0, Math.PI * 2);
        continue;
      }
      if (bald && pick > 0.62 * share) continue;
      const long = bald ? size * length : size;
      hair.moveTo(x, y);
      hair.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2a201c";
    ctx.lineWidth = 1;
    ctx.stroke(hair);
    ctx.fillStyle = "#8c3d2c";
    ctx.fill(dots);
  }, [stage, point]);
  return <canvas ref={ref} role="img" aria-label={label} className="h-full w-full object-cover" />;
}
