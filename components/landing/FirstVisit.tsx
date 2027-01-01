"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/** Sections of the old one-page site that now have a page of their own. */
const MOVED: Record<string, string> = {
  "#techniques": "/techniques", "#results": "/results", "#journey": "/results", "#calculator": "/calculator",
  "#about": "/about", "#team": "/about", "#who": "/about", "#assessment": "/assessment", "#faq": "/faq",
};

/** Plays the opening only when the visit starts on the home page, not on every return to it. */
export function FirstVisit({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [start] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (!moved && pathname !== start) setMoved(true);

  useEffect(() => {
    if (pathname !== "/") document.documentElement.dataset.seen = "1";
    else if (MOVED[window.location.hash]) router.replace(MOVED[window.location.hash]);
  }, [pathname, router]);

  return start === "/" && !moved ? children : null;
}
