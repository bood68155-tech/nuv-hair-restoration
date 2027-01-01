"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBooking } from "@/components/BookingProvider";
import { Go } from "@/components/landing/Pieces";
import { defaultZonesForStage } from "@/lib/estimate";
import type { NorwoodStage, Technique } from "@/types/clinic";

/** Opens the calculator with this stage, its usual zones and technique already chosen. */
export function PlanLink({ stage, technique, children }: { stage: NorwoodStage; technique: Technique; children: ReactNode }) {
  const { setNorwoodStage, setZones, setTechnique } = useBooking();
  return (
    <Link
      href="/calculator"
      className="site-link"
      onClick={() => {
        setNorwoodStage(stage);
        setZones(defaultZonesForStage(stage));
        setTechnique(technique);
      }}
    >
      {children} <Go />
    </Link>
  );
}
