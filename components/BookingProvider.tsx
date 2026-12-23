"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { estimateGrafts } from "@/lib/estimate";
import type {
  GraftEstimate,
  NorwoodStage,
  SelectableZone,
  Technique,
} from "@/types/clinic";

/**
 * Shared booking state for the landing page.
 * The calculator, the package cards and the booking engine all read/write
 * the same selection, so estimates flow straight into the booking form.
 */
interface BookingContextValue {
  zones: SelectableZone[];
  norwoodStage: NorwoodStage | null;
  technique: Technique;
  packageSlug: string | null;
  estimate: GraftEstimate | null;
  toggleZone: (zone: SelectableZone) => void;
  setZones: (zones: SelectableZone[]) => void;
  setNorwoodStage: (stage: NorwoodStage | null) => void;
  setTechnique: (technique: Technique) => void;
  selectPackage: (slug: string, technique: Technique) => void;
  applyDraft: (draft: { zones?: SelectableZone[]; norwoodStage?: NorwoodStage | null }) => void;
  reset: () => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [zones, setZonesState] = useState<SelectableZone[]>([]);
  const [norwoodStage, setNorwoodStage] = useState<NorwoodStage | null>(null);
  const [technique, setTechnique] = useState<Technique>("DHI Sapphire");
  const [packageSlug, setPackageSlug] = useState<string | null>(null);

  const toggleZone = useCallback((zone: SelectableZone) => {
    setZonesState((current) =>
      current.includes(zone) ? current.filter((item) => item !== zone) : [...current, zone],
    );
  }, []);

  const selectPackage = useCallback((slug: string, nextTechnique: Technique) => {
    setPackageSlug(slug);
    setTechnique(nextTechnique);
  }, []);

  const applyDraft = useCallback(
    (draft: { zones?: SelectableZone[]; norwoodStage?: NorwoodStage | null }) => {
      if (draft.zones && draft.zones.length > 0) setZonesState(Array.from(new Set(draft.zones)));
      if (draft.norwoodStage !== undefined) setNorwoodStage(draft.norwoodStage);
    },
    [],
  );

  const reset = useCallback(() => {
    setZonesState([]);
    setNorwoodStage(null);
    setPackageSlug(null);
  }, []);

  const estimate = useMemo(
    () => (zones.length > 0 ? estimateGrafts(zones, norwoodStage, technique) : null),
    [zones, norwoodStage, technique],
  );

  const value = useMemo<BookingContextValue>(
    () => ({
      zones,
      norwoodStage,
      technique,
      packageSlug,
      estimate,
      toggleZone,
      setZones: setZonesState,
      setNorwoodStage,
      setTechnique,
      selectPackage,
      applyDraft,
      reset,
    }),
    [zones, norwoodStage, technique, packageSlug, estimate, toggleZone, selectPackage, applyDraft, reset],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const context = useContext(BookingContext);
  if (!context) throw new Error("useBooking must be used inside <BookingProvider>.");
  return context;
}
