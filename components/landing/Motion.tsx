"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import Lenis from "lenis";
import { cn } from "@/lib/cn";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

let lenisInstance: Lenis | null = null;

/** Stop or resume smooth scrolling (e.g. while a modal or menu is open). */
export function setSmoothScrollPaused(paused: boolean) {
  if (!lenisInstance) return;
  if (paused) lenisInstance.stop();
  else lenisInstance.start();
}

/**
 * Inertial smooth scrolling for the page (Lenis). Skipped for users who
 * prefer reduced motion. Dialogs and elements marked `data-lenis-prevent`
 * keep their native scrolling.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      anchors: { offset: -72 },
      prevent: (node) =>
        Boolean(node.closest?.('[data-lenis-prevent], [role="dialog"]')),
    });
    lenisInstance = lenis;
    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
      lenisInstance = null;
    };
  }, []);
  return null;
}

/** Adds `is-visible` once the element scrolls into view. */
export function useInView<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return { ref, visible };
}

/**
 * Scroll progress (0 → 1) of an element through the viewport, written to a
 * CSS custom property (`--progress`) on the element so styles can follow the
 * scroll without React re-renders.
 */
export function useScrollProgress<T extends HTMLElement>(
  mode: "through" | "sticky" = "through",
  onProgress?: (value: number) => void,
) {
  const ref = useRef<T>(null);
  const callback = useRef(onProgress);
  useEffect(() => {
    callback.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersReducedMotion()) {
      node.style.setProperty("--progress", "1");
      callback.current?.(1);
      return;
    }
    let frame = 0;
    let last = -1;
    const update = () => {
      frame = 0;
      const rect = node.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      let value: number;
      if (mode === "sticky") {
        // 0 when the section top hits the viewport top, 1 when its bottom
        // reaches the viewport bottom (for tall sections with sticky inners).
        const span = Math.max(rect.height - vh, 1);
        value = -rect.top / span;
      } else {
        // 0 as the element enters from the bottom, 1 once it reaches ~35% from the top.
        value = (vh - rect.top) / (vh * 0.65 + rect.height * 0.35);
      }
      value = Math.min(1, Math.max(0, value));
      if (Math.abs(value - last) < 0.001) return;
      last = value;
      node.style.setProperty("--progress", value.toFixed(4));
      callback.current?.(value);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mode]);
  return ref;
}

/**
 * Headline whose lines slide up out of a mask, staggered, when it enters the
 * viewport. Pass each line as a node; use `className` on a line to indent or
 * justify it for the staggered editorial layout.
 */
export function RevealLines({
  as: Tag = "h2",
  lines,
  className,
  lineClassName,
  delay = 0,
  stagger = 90,
  immediate = false,
}: {
  as?: "h1" | "h2" | "h3" | "p" | "div";
  lines: Array<ReactNode | { content: ReactNode; className?: string }>;
  className?: string;
  lineClassName?: string;
  delay?: number;
  stagger?: number;
  immediate?: boolean;
}) {
  const { ref, visible } = useInView<HTMLElement>(0.15);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!immediate) return;
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, [immediate]);
  const shown = immediate ? mounted : visible;

  return (
    <Tag
      ref={ref as never}
      className={cn(className, shown && "is-visible")}
    >
      {lines.map((line, index) => {
        const item =
          line && typeof line === "object" && "content" in line
            ? line
            : { content: line as ReactNode, className: undefined };
        return (
          <span
            key={index}
            className={cn("line-mask", lineClassName, item.className)}
          >
            <span
              style={{ "--delay": `${delay + index * stagger}ms` } as CSSProperties}
            >
              {item.content}
            </span>
          </span>
        );
      })}
    </Tag>
  );
}

/**
 * Paragraph whose words fill in from faded to full ink as it scrolls through
 * the viewport — a reading guide that follows the visitor.
 */
export function ScrollWords({
  text,
  className,
  highlight = [],
}: {
  text: string;
  className?: string;
  /** Words (lower-case, no punctuation) rendered in a medium weight. */
  highlight?: string[];
}) {
  const words = text.split(/\s+/).filter(Boolean);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const ref = useScrollProgress<HTMLParagraphElement>("through", (value) => {
    const lit = value * (words.length + 4) - 2;
    wordRefs.current.forEach((node, index) => {
      if (!node) return;
      const amount = Math.min(1, Math.max(0, lit - index));
      node.style.opacity = String(0.22 + amount * 0.78);
    });
  });

  return (
    <p ref={ref} className={className}>
      {words.map((word, index) => {
        const key = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        return (
          <span
            key={`${word}-${index}`}
            ref={(node) => {
              wordRefs.current[index] = node;
            }}
            className={cn(
              "transition-opacity duration-300",
              highlight.includes(key) && "font-medium",
            )}
            style={{ opacity: 0.22 }}
          >
            {word}
            {index < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </p>
  );
}

/** Fades/slides a block in once visible (lighter than RevealLines). */
export function Reveal({
  children,
  className,
  delay = 0,
  immediate = false,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** For the first screen: do not wait for a scroll into view. */
  immediate?: boolean;
  as?: "div" | "section" | "li" | "article" | "figure";
}) {
  const { ref, visible: seen } = useInView<HTMLElement>(0.12);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!immediate) return;
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, [immediate]);
  const visible = immediate ? mounted : seen;
  return (
    <Tag
      ref={ref as never}
      className={cn(
        "transition-[opacity,transform] duration-[1100ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
        visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0",
        "motion-reduce:translate-y-0 motion-reduce:opacity-100",
        className,
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
