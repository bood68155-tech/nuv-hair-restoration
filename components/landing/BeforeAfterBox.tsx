"use client";

import dynamic from "next/dynamic";
import {
  Component,
  type CSSProperties,
  type ReactNode,
  useState,
} from "react";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/cn";

const ReactBeforeAfterSlider = dynamic(
  () => import("react-before-after-slider-component"),
  {
    ssr: false,
    loading: () => <SliderSkeleton />,
  },
);

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="%23F0F2E9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 7-5 5 5 5"/><path d="m15 7 5 5-5 5"/></svg>`;

const DELIMITER_ICON_STYLES: CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 9999,
  backgroundColor: "#17201C",
  backgroundImage: `url("data:image/svg+xml,${ICON_SVG}")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "center",
  backgroundSize: "20px 20px",
  border: "1px solid rgba(247, 245, 240, 0.55)",
  boxShadow: "0 12px 34px rgba(15, 13, 11, 0.38)",
};

export interface BeforeAfterBoxProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt?: string;
  afterAlt?: string;
  className?: string;
  beforeLabel?: string;
  afterLabel?: string;
  dragLabel?: string;
  ariaLabel?: string;
}

function SliderSkeleton() {
  return (
    <div
      className="relative aspect-[5/4] w-full animate-pulse overflow-hidden rounded-[4px] bg-sand-deep max-sm:aspect-[4/5]"
      aria-hidden="true"
    >
      <div className="absolute inset-0 grid place-items-center">
        
      </div>
    </div>
  );
}

/**
 * Dependency-free fallback: a native range input clips the before image.
 * Used only if the slider package fails to load or throws at runtime.
 */
function FallbackComparator({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  ariaLabel,
}: Required<Pick<BeforeAfterBoxProps, "beforeSrc" | "afterSrc">> &
  Pick<BeforeAfterBoxProps, "beforeAlt" | "afterAlt" | "ariaLabel">) {
  const [position, setPosition] = useState(52);

  return (
    <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[4px] bg-sand-deep max-sm:aspect-[4/5]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={afterSrc}
        alt={afterAlt ?? "After treatment"}
        className="absolute inset-0 h-full w-full object-cover object-[center_28%]"
        draggable={false}
      />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeSrc}
          alt={beforeAlt ?? "Before treatment"}
          className="absolute inset-0 h-full w-full object-cover object-[center_28%]"
          draggable={false}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-cream/90 shadow-[0_0_24px_rgba(30,28,26,0.3)]"
        style={{ left: `${position}%` }}
      >
        <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-cream/50 bg-ink text-cream shadow-xl">
          <ChevronsLeftRight size={18} strokeWidth={1.7} />
        </span>
      </div>
      <input
        type="range"
        min={2}
        max={98}
        step={0.5}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label={ariaLabel ?? "Reveal before and after result"}
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

interface SliderBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

class SliderBoundary extends Component<
  SliderBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("Before/after slider failed; using fallback.", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function BeforeAfterBox({
  beforeSrc,
  afterSrc,
  beforeAlt = "Before treatment",
  afterAlt = "After treatment",
  className,
  beforeLabel = "Before",
  afterLabel = "After",
  dragLabel = "Drag to compare",
  ariaLabel = "Interactive before and after treatment comparison",
}: BeforeAfterBoxProps) {
  const fallback = (
    <FallbackComparator
      beforeSrc={beforeSrc}
      afterSrc={afterSrc}
      beforeAlt={beforeAlt}
      afterAlt={afterAlt}
      ariaLabel={ariaLabel}
    />
  );

  return (
    <figure
      // The slider measures from the left edge, so keep it left-to-right in
      // Arabic too: "before" stays on the left, "after" on the right.
      dir="ltr"
      className={cn("nuv-ba-slider relative w-full", className)}
      role="group"
      aria-label={ariaLabel}
    >
      <SliderBoundary key={`${beforeSrc}|${afterSrc}`} fallback={fallback}>
        <ReactBeforeAfterSlider
          key={`${beforeSrc}|${afterSrc}`}
          firstImage={{ imageUrl: beforeSrc, alt: beforeAlt }}
          secondImage={{ imageUrl: afterSrc, alt: afterAlt }}
          currentPercentPosition={52}
          delimiterColor="#F7F5F0"
          delimiterIconStyles={DELIMITER_ICON_STYLES}
          className="before-after-slider"
        />
      </SliderBoundary>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 sm:p-5">
        <span className="rounded-full border border-cream/30 bg-ink/55 px-3.5 py-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-cream backdrop-blur-md">
          {beforeLabel}
        </span>
        <span className="rounded-full border border-cream/40 bg-cream/90 px-3.5 py-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.18em] text-ink backdrop-blur-md">
          {afterLabel}
        </span>
      </div>

      <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-4 sm:p-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-cream/20 bg-ink/55 px-3.5 py-1.5 text-[0.625rem] font-medium uppercase tracking-[0.16em] text-cream backdrop-blur-md">
          <ChevronsLeftRight size={13} strokeWidth={1.8} />
          {dragLabel}
        </span>
      </figcaption>
    </figure>
  );
}
