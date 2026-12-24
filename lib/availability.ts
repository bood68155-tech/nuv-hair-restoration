import { toISODate } from "@/lib/appointments";
import { isWorkingDay, type ClinicNow } from "@/lib/clinic";
import { getSql, isDbConfigured } from "@/lib/db";
import { addDaysISO } from "@/lib/format";
import { TIME_SLOTS, type Doctor } from "@/types/clinic";

export interface NextSlot {
  doctorId: string;
  doctorName: string;
  date: string;
  slot: string;
}

const HORIZON_DAYS = 14;

/** First free slot across all active doctors. Null when the database is unavailable. */
export async function getNextSlot(doctors: Doctor[], now: ClinicNow): Promise<NextSlot | null> {
  if (!isDbConfigured() || doctors.length === 0) return null;
  try {
    const end = addDaysISO(now.date, HORIZON_DAYS);
    const rows = await getSql()`
      SELECT doctor_id, appointment_date, time_slot
      FROM appointments
      WHERE status IN ('pending', 'confirmed')
        AND appointment_date BETWEEN ${now.date}::date AND ${end}::date
    `;
    const taken = new Set(rows.map((r) => `${r.doctor_id}|${toISODate(r.appointment_date)}|${r.time_slot}`));

    for (let offset = 0; offset <= HORIZON_DAYS; offset += 1) {
      const date = addDaysISO(now.date, offset);
      if (!isWorkingDay(date)) continue;
      for (const slot of TIME_SLOTS) {
        const [h, m] = slot.split(":").map(Number);
        if (offset === 0 && h * 60 + m <= now.minutes) continue;
        const doctor = doctors.find((doc) => !taken.has(`${doc.id}|${date}|${slot}`));
        if (doctor) return { doctorId: doctor.id, doctorName: doctor.full_name, date, slot };
      }
    }
    return null;
  } catch (error) {
    console.error("[availability] getNextSlot failed:", error);
    return null;
  }
}
