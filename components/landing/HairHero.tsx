"use client";

import { useCanvas, type CanvasScene } from "@/components/landing/useCanvas";
import { clamp01, easeOut, seeded } from "@/lib/strands";

interface Strand {
  x: number; y: number; angle: number; length: number; bend: number; delay: number; tone: number; push: number;
}

/** Ink to silver-sage: the last tones only appear in the band where light catches the hair. */
const TONES = ["#0c1210", "#141c18", "#1e2a24", "#2f4037", "#4d6356", "#7f9687"];
const GROW_MS = 2600;

function createScene(): CanvasScene {
  let strands: Strand[] = [];
  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let rx = 1;
  let ry = 1;
  let part = 0;
  let born = 0;
  let last = 0;
  const pointer = { x: -9999, y: -9999, vx: 0, live: 0 };

  /** Combed direction: along the curve of the head, away from the parting, falling a little. */
  function flow(x: number, y: number): number {
    const nx = (x - cx) / (rx * rx);
    const ny = (y - cy) / (ry * ry);
    const side = x < part ? -1 : 1;
    const near = Math.exp(-(((x - part) / (width * 0.05)) ** 2));
    const size = Math.hypot(nx, ny) || 1;
    return Math.atan2((side * nx) / size + 0.1 + near * 0.5, (side * -ny) / size);
  }

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      const small = width < 700;
      const random = seeded(7);
      // The head: a wide dome rising from the bottom edge, parted a little off the middle.
      cx = width * 0.5;
      rx = width * (small ? 0.86 : 0.64);
      ry = height * 0.9;
      cy = height * 1.04;
      part = width * (small ? 0.62 : 0.66);
      const count = small ? 2600 : Math.min(7000, Math.round(width * 4.6));
      const reach = small ? 120 : Math.min(260, width * 0.17);
      const list: (Strand & { far: number })[] = [];
      while (list.length < count) {
        const x = random() * (width + 240) - 120;
        const y = random() * (height + 40);
        const rim = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (rim > 1) continue;
        const far = Math.abs(x - part) / width;
        const lock = Math.sin(x * 0.011 + y * 0.034) * 0.6 + Math.sin(x * 0.029 - y * 0.017) * 0.4;
        // Light falls in one soft band that follows the curve of the head.
        const band = Math.exp(-(((rim - 0.76 - lock * 0.05) / 0.1) ** 2)) * clamp01(0.5 + lock * 0.9);
        list.push({
          x, y, far, push: 0,
          angle: lock * 0.1 + (random() - 0.5) * (rim > 0.95 ? 0.2 : 0.1),
          bend: (random() - 0.35) * 0.16,
          tone: Math.min(TONES.length - 1, Math.floor(random() * 2.9 + band * 5.4 * random())),
          length: reach * (0.5 + random() * 0.6) * (rim > 0.95 ? 0.75 : 1),
          delay: clamp01(far * 1.1) * 0.5 + random() * 0.2,
        });
      }
      // Ends first: hair nearer the parting lies over the hair further down.
      strands = list.sort((left, right) => right.far - left.far);
    },
    pointer(x, y) {
      pointer.vx = Math.max(-60, Math.min(60, x - pointer.x));
      if (pointer.x < -999) pointer.vx = 0;
      pointer.x = x;
      pointer.y = y;
      pointer.live = 1;
    },
    draw(ctx, time, still) {
      if (!born) born = time;
      const age = still ? 1.4 : (time - born) / GROW_MS;
      const step = Math.min(2.5, last ? (time - last) / 16.7 : 1);
      last = time;
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      const radius = Math.min(190, width * 0.16);
      let moving = age < 1.35;
      const slices = 18;
      const size = Math.ceil(strands.length / slices);
      for (let slice = 0; slice < slices; slice += 1) {
        const paths = TONES.map(() => new Path2D());
        for (let index = slice * size; index < Math.min(strands.length, (slice + 1) * size); index += 1) {
          const item = strands[index];
          const grown = easeOut((age - item.delay) / 0.5);
          if (grown <= 0) continue;
          if (pointer.live) {
            const dx = item.x - pointer.x;
            const dy = item.y - pointer.y;
            const near = dx * dx + dy * dy;
            if (near < radius * radius) item.push += (pointer.vx / 60) * (1 - Math.sqrt(near) / radius) * 0.16 * step;
          }
          item.push = Math.max(-0.9, Math.min(0.9, item.push * Math.pow(0.95, step)));
          if (Math.abs(item.push) > 0.004) moving = true;
          else item.push = 0;
          const length = item.length * grown;
          const start = flow(item.x, item.y) + item.angle + item.push * 0.5;
          const mx = item.x + Math.cos(start) * length * 0.5;
          const my = item.y + Math.sin(start) * length * 0.5;
          const end = flow(mx, my) + item.angle + item.bend + item.push;
          const path = paths[item.tone];
          path.moveTo(item.x, item.y);
          path.quadraticCurveTo(mx, my, mx + Math.cos(end) * length * 0.5, my + Math.sin(end) * length * 0.5);
        }
        paths.forEach((path, tone) => {
          ctx.strokeStyle = TONES[tone];
          ctx.lineWidth = tone > 3 ? 0.7 : 1.05;
          ctx.stroke(path);
        });
      }
      pointer.live = 0;
      pointer.vx = 0;
      if (!moving) last = 0;
      return moving;
    },
  };
}

/** The top of a head at the foot of the hero. Its hair grows in, then follows the pointer like a comb. */
export function HairHero() {
  const { canvasRef } = useCanvas(createScene);
  return (
    <div aria-hidden className="hair-hero pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[48%]">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
