import { ApiException, ok, handleRouteError, parseWith, readJson } from "@/lib/api";
import { getSql } from "@/lib/db";
import { findAlternativeSlots, hasActiveConflict } from "@/lib/appointments";
import {
  buildAssistantAnswer,
  detectIntent,
  estimateGrafts,
  recommendTechnique,
  type SlotContext,
} from "@/lib/assistant";
import { defaultZonesForStage } from "@/lib/estimate";
import { todayISO } from "@/lib/format";
import { aiBookingSchema } from "@/lib/validation";
import type { HairPackage, SelectableZone, Technique } from "@/types/clinic";

export const dynamic = "force-dynamic";

interface DoctorRow {
  id: string;
  full_name: string;
  specialty: string;
  years_experience: number;
  certifications: string[];
  bio: string | null;
}

interface PackageRow {
  id: string;
  slug: string;
  name: string;
  technique: Technique;
  min_grafts: number;
  max_grafts: number;
  duration_label: string;
  price_usd: string | number;
  description: string;
  is_active: boolean;
}

/** Prefer a doctor whose profile mentions the technique; otherwise use the most senior. */
function pickDoctor(doctors: DoctorRow[], technique: Technique, requestedId?: string): DoctorRow | null {
  if (requestedId) {
    const requested = doctors.find((doctor) => doctor.id === requestedId);
    if (requested) return requested;
  }
  if (doctors.length === 0) return null;
  if (technique === "PRP Boost") {
    const prp = doctors.find((doctor) => /prp|بلازما|ترميم/i.test(`${doctor.specialty} ${doctor.bio ?? ""}`));
    if (prp) return prp;
  }
  if (technique === "FUE Micro") {
    const fue = doctors.find((doctor) => /fue/i.test(doctor.bio ?? ""));
    if (fue) return fue;
  }
  return doctors[0];
}

/**
 * POST /api/ai-booking — consultation assistant.
 * Answers patient questions and returns a DRAFT booking recommendation.
 * It never creates or confirms an appointment: the draft is non-binding,
 * the requested slot is checked for conflicts, and clinic approval is required.
 */
export async function POST(request: Request) {
  try {
    const input = parseWith(aiBookingSchema, await readJson(request));
    const sql = getSql();

    const [doctorRows, packageRows] = await Promise.all([
      sql`
        SELECT id, full_name, specialty, years_experience, certifications, bio
        FROM doctors WHERE is_active = TRUE
        ORDER BY years_experience DESC, full_name ASC
      `,
      sql`
        SELECT id, slug, name, technique, min_grafts, max_grafts, duration_label, price_usd, description, is_active
        FROM hair_packages WHERE is_active = TRUE
        ORDER BY CASE technique WHEN 'DHI Sapphire' THEN 1 WHEN 'FUE Micro' THEN 2 ELSE 3 END
      `,
    ]);

    const doctors = doctorRows as unknown as DoctorRow[];
    const packages = packageRows as unknown as PackageRow[];
    if (packages.length === 0) {
      throw new ApiException(503, "No active packages are configured yet.");
    }

    // 1. Pick a technique + package and a doctor.
    const suggestedTechnique = input.technique ?? recommendTechnique(input.norwood_stage, input.message);
    const pkg = packages.find((item) => item.technique === suggestedTechnique) ?? packages[0];
    const doctor = pickDoctor(doctors, pkg.technique, input.doctor_id);

    // 2. Estimate grafts from zones + Norwood stage.
    const zones: SelectableZone[] = input.zones && input.zones.length > 0
      ? Array.from(new Set(input.zones))
      : defaultZonesForStage(input.norwood_stage);
    const norwoodStage = input.norwood_stage ?? null;
    const estimate = estimateGrafts(zones, norwoodStage, pkg.technique);

    // 3. Check the requested slot for conflicts (never book it here).
    let slot: SlotContext | null = null;
    if (input.appointment_date && input.time_slot) {
      const date = input.appointment_date;
      const isFuture = date >= todayISO();
      let available = false;
      let alternative: SlotContext["alternative"] = null;

      if (isFuture && doctor) {
        const conflict = await hasActiveConflict(sql, doctor.id, date, input.time_slot);
        available = !conflict;
        if (conflict) {
          const alternatives = await findAlternativeSlots(sql, doctor.id, date, input.time_slot, { limit: 1 });
          alternative = alternatives[0] ?? null;
        }
      } else if (doctor) {
        const alternatives = await findAlternativeSlots(sql, doctor.id, date, input.time_slot, { limit: 1 });
        alternative = alternatives[0] ?? null;
      }

      slot = { date, slot: input.time_slot, available, alternative };
    }

    // 4. Compose the reply in the requested language.
    const intent = detectIntent(input.message);
    const answer = buildAssistantAnswer({
      locale: input.locale,
      intent,
      norwoodStage,
      zones,
      technique: pkg.technique,
      packageName: pkg.name,
      minGrafts: estimate.min_grafts,
      maxGrafts: estimate.max_grafts,
      minCost: estimate.min_cost_usd,
      maxCost: estimate.max_cost_usd,
      slot,
    });

    const normalizedPackage: HairPackage = {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      technique: pkg.technique,
      min_grafts: pkg.min_grafts,
      max_grafts: pkg.max_grafts,
      duration_label: pkg.duration_label,
      price_usd: Number(pkg.price_usd),
      description: pkg.description,
      is_active: pkg.is_active,
    };

    return ok({
      answer,
      intent,
      language: input.locale,
      requires_admin_approval: true,
      auto_confirmed: false,
      recommendation: {
        technique: pkg.technique,
        package: normalizedPackage,
        doctor: doctor
          ? {
              id: doctor.id,
              full_name: doctor.full_name,
              specialty: doctor.specialty,
              years_experience: doctor.years_experience,
            }
          : null,
        norwood_stage: norwoodStage,
        zones,
        min_grafts: estimate.min_grafts,
        max_grafts: estimate.max_grafts,
        min_cost_usd: estimate.min_cost_usd,
        max_cost_usd: estimate.max_cost_usd,
      },
      draft: {
        status: "draft",
        requires_admin_approval: true,
        auto_confirmed: false,
        doctor_id: doctor?.id ?? null,
        package_id: pkg.id,
        package_slug: pkg.slug,
        package_name: pkg.name,
        technique: pkg.technique,
        norwood_stage: norwoodStage,
        selected_zones: zones,
        estimated_min_grafts: estimate.min_grafts,
        estimated_max_grafts: estimate.max_grafts,
        estimated_min_cost_usd: estimate.min_cost_usd,
        estimated_max_cost_usd: estimate.max_cost_usd,
        appointment_date: input.appointment_date ?? null,
        time_slot: input.time_slot ?? null,
        slot_available: slot ? slot.available : null,
        alternative_slot: slot?.alternative ?? null,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
