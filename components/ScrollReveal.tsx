"use client";

import { useEffect } from "react";

/**
 * Reveals editorial blocks marked with `data-reveal` once they scroll into view.
 *
 * The hidden state is gated by the `reveal-ready` class on <html>, so without
 * JavaScript (or before hydration) every block is simply visible. Only opacity
 * and transform animate, so the pass does not trigger layout work.
 */
export function ScrollReveal() {
  useEffect(() => {
    const root = document.documentElement;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (nodes.length === 0) return;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced || !("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return;
    }

    // Blocks already on screen render immediately, with no entrance jump.
    const limit = window.innerHeight * 0.92;
    nodes.forEach((node) => {
      if (node.getBoundingClientRect().top < limit) node.classList.add("is-visible");
    });
    root.classList.add("reveal-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    nodes.forEach((node) => {
      if (!node.classList.contains("is-visible")) observer.observe(node);
    });

    return () => {
      observer.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);

  return null;
}
