"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { portraitFace } from "@/lib/demoTeam";

/** Doctor portrait: `card` fills a 4:5 frame, `face` zooms a round avatar on the face. */
export function DoctorPhoto({ url, name, shape = "face", eager = false, className }: { url: string | null; name: string; shape?: "face" | "card"; /** Load even while clipped away, so a hover never shows an empty frame. */ eager?: boolean; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const isPexels = url?.startsWith("https://images.pexels.com/") ?? false;
  const src = isPexels ? `${url}?auto=compress&cs=tinysrgb&fit=crop&w=${shape === "card" ? 800 : 400}&h=${shape === "card" ? 1000 : 500}` : url;
  const initials = name.replace(/^(د\.|Dr\.?)\s*/i, "").split(/\s+/).slice(0, 2).map((word) => word[0] ?? "").join(" ");

  const { x, y, zoom } = portraitFace(url ?? "");
  const width = zoom * 100;
  const height = width * 1.25;
  const clamp = (value: number, size: number) => Math.min(0, Math.max(100 - size, value));
  const frame = shape === "card"
    ? { inset: 0, width: "100%", height: "100%" }
    : { width: `${width}%`, height: `${height}%`, left: `${clamp(50 - x * width, width)}%`, top: `${clamp(48 - y * height, height)}%` };

  return (
    <span className={cn("relative block shrink-0 overflow-hidden bg-sand", shape === "face" && "rounded-full", className)}>
      {src && failed !== src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={shape === "card" ? name : ""} loading={eager ? "eager" : "lazy"} onError={() => setFailed(src)} className="absolute max-w-none object-cover" style={frame} />
      ) : (
        <span aria-hidden className="absolute inset-0 grid place-items-center text-sm">{initials}</span>
      )}
    </span>
  );
}
