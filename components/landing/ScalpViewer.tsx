"use client";

import { useEffect, useRef, useState } from "react";
import type { ScalpScene, ScalpView } from "@/lib/scalpScene";
import type { NorwoodStage, SelectableZone } from "@/types/clinic";

/** Mounts the three.js scalp only when the visitor gets near it, so it never slows the first load. */
export function ScalpViewer({
  stage,
  zones,
  month,
  view,
  label,
  loadingText,
  failedText,
  onZone,
}: {
  stage: NorwoodStage;
  zones: SelectableZone[];
  month: number;
  view: ScalpView;
  label: string;
  loadingText: string;
  failedText: string;
  onZone: (zone: SelectableZone) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ScalpScene | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  const latest = useRef({ stage, zones, month, view, onZone });
  useEffect(() => {
    latest.current = { stage, zones, month, view, onZone };
  });

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let cancelled = false;

    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          const { createScalpScene } = await import("@/lib/scalpScene");
          const created = await createScalpScene(node, (zone) => latest.current.onZone(zone));
          if (cancelled) {
            created.dispose();
            return;
          }
          scene.current = created;
          created.setPattern(latest.current.stage, latest.current.zones);
          created.setMonth(latest.current.month);
          created.setView(latest.current.view, false);
          setStatus("ready");
        } catch (error) {
          console.error("[scalp] 3D view failed:", error);
          if (!cancelled) setStatus("failed");
        }
      },
      { rootMargin: "500px" },
    );
    observer.observe(node);

    return () => {
      cancelled = true;
      observer.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.setPattern(stage, zones), [stage, zones]);
  useEffect(() => scene.current?.setMonth(month), [month]);
  useEffect(() => scene.current?.setView(view, true), [view]);

  return (
    <div className="absolute inset-0">
      <div
        ref={host}
        id="hair-clinic-scene-slot"
        data-ready-for="three-glb"
        role="img"
        aria-label={label}
        className={`h-full w-full cursor-grab transition-opacity duration-700 active:cursor-grabbing ${status === "ready" ? "" : "opacity-0"}`}
      />
      {status !== "ready" ? (
        <p className="absolute inset-0 grid place-items-center p-10 text-center text-sm text-muted">
          {status === "failed" ? failedText : loadingText}
        </p>
      ) : null}
    </div>
  );
}
