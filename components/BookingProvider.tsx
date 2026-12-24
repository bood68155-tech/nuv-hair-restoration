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
/** A slot picked outside the form (the "next free consultation" card). */
export interface SlotRequest {
  doctorId: string;
  date: string;
  slot: string;
}

interface BookingContextValue {
  zones: SelectableZone[];
  norwoodStage: NorwoodStage | null;
  technique: Technique;
  packageSlug: string | null;
  estimate: GraftEstimate | null;
  slotRequest: SlotRequest | null;
  bookingOpen: boolean;
  openBooking: () => void;
  closeBooking: () => void;
  requestSlot: (request: SlotRequest) => void;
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

  const [slotRequest, setSlotRequest] = useState<SlotRequest | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);

  const openBooking = useCallback(() => setBookingOpen(true), []);
  const closeBooking = useCallback(() => setBookingOpen(false), []);
  const requestSlot = useCallback((request: SlotRequest) => {
    setSlotRequest({ ...request });
    setBookingOpen(true);
  }, []);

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
      slotRequest,
      bookingOpen,
      openBooking,
      closeBooking,
      requestSlot,
      toggleZone,
      setZones: setZonesState,
      setNorwoodStage,
      setTechnique,
      selectPackage,
      applyDraft,
      reset,
    }),
    [zones, norwoodStage, technique, packageSlug, estimate, slotRequest, bookingOpen, openBooking, closeBooking, requestSlot, toggleZone, selectPackage, applyDraft, reset],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const context = useContext(BookingContext);
  if (!context) throw new Error("useBooking must be used inside <BookingProvider>.");
  return context;
}
