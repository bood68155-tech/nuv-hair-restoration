import type { ReactNode } from "react";

/**
 * Isolates a left-to-right run (numeric ranges, prices, codes) so its order
 * stays correct inside Arabic RTL text. Renders a <bdi> element.
 */
export function Ltr({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <bdi dir="ltr" className={className}>
      {children}
    </bdi>
  );
}
