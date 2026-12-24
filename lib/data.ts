import { toISODate } from "@/lib/appointments";
import { ensureClinicTools } from "@/lib/clinicSetup";
import { getSql, isDbConfigured } from "@/lib/db";
import type {
  ConsentDocument,
  Doctor,
  DocumentBundle,
  HairPackage,
  Patient,
} from "@/types/clinic";

/**
 * Fallback data used when the database is unreachable or has no active rows.
 * Keeps the landing page useful during setup and DB outages.
 */
export const FALLBACK_PACKAGES: HairPackage[] = [
  {
    id: "fallback-dhi-sapphire",
    slug: "dhi-sapphire",
    name: "DHI Sapphire",
    technique: "DHI Sapphire",
    min_grafts: 1200,
    max_grafts: 2500,
    duration_label: "جلسة واحدة · 6–8 ساعات",
    price_usd: 12900,
    description:
      "زراعة مباشرة بالقلم الياقوتي. نتحكم في العمق والزاوية واتجاه كل بصيلة على حدة، لنحصل على خط شعر كثيف وطبيعي من الجلسة الأولى.",
    is_active: true,
  },
  {
    id: "fallback-fue-micro",
    slug: "fue-micro",
    name: "FUE Micro",
    technique: "FUE Micro",
    min_grafts: 800,
    max_grafts: 2000,
    duration_label: "جلسة واحدة · 4–6 ساعات",
    price_usd: 6900,
    description:
      "استخراج دقيق للبصيلات بفوهات مايكرو، بدون شق جراحي خطي. تعافٍ أسرع وآثار غير ملحوظة في المنطقة المانحة.",
    is_active: true,
  },
  {
    id: "fallback-prp-boost",
    slug: "prp-boost",
    name: "PRP Boost",
    technique: "PRP Boost",
    min_grafts: 0,
    max_grafts: 0,
    duration_label: "جلسة واحدة · 45–60 دقيقة",
    price_usd: 450,
    description:
      "بلازما غنية بالصفائح الدموية لتحفيز البصيلات الضعيفة وتقوية كثافة الشعر. علاج مساند قبل الزراعة أو بعدها، بدون جراحة.",
    is_active: true,
  },
];

interface PackageRecord extends Omit<HairPackage, "price_usd"> {
  price_usd: number | string;
}

function normalizePackage(row: PackageRecord): HairPackage {
  return { ...row, price_usd: Number(row.price_usd) };
}

/** Active packages for the landing page. Falls back to demo data if DB is empty or down. */
export async function getActivePackages(): Promise<{ packages: HairPackage[]; fallback: boolean }> {
  if (!isDbConfigured()) return { packages: FALLBACK_PACKAGES, fallback: true };
  try {
    const sql = getSql();
    const rows = (await sql`
      SELECT *
      FROM hair_packages
      WHERE is_active = TRUE
      ORDER BY
        CASE technique WHEN 'DHI Sapphire' THEN 1 WHEN 'FUE Micro' THEN 2 ELSE 3 END,
        price_usd ASC
    `) as unknown as PackageRecord[];
    if (rows.length === 0) return { packages: FALLBACK_PACKAGES, fallback: true };
    return { packages: rows.map(normalizePackage), fallback: false };
  } catch (error) {
    console.error("[data] getActivePackages failed, using fallback:", error);
    return { packages: FALLBACK_PACKAGES, fallback: true };
  }
}

/** Active doctors for the booking form. Returns an empty list if the DB is unavailable. */
export async function getActiveDoctors(): Promise<Doctor[]> {
  if (!isDbConfigured()) return [];
  await ensureClinicTools().catch((error) => console.error("[data] demo refresh failed:", error));
  try {
    const sql = getSql();
    const rows = (await sql`
      SELECT id, full_name, specialty, years_experience, license_number, certifications,
             bio, avatar_url, is_active, created_at
      FROM doctors
      WHERE is_active = TRUE
      ORDER BY years_experience DESC, full_name ASC
    `) as unknown as Doctor[];
    return rows;
  } catch (error) {
    console.error("[data] getActiveDoctors failed:", error);
    return [];
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Load everything needed to print a medical document: the document itself,
 * the patient, the linked appointment (doctor + package names) and the doctor.
 * Returns null for unknown or malformed ids and when the DB is unavailable.
 */
export async function getDocumentBundle(id: string): Promise<DocumentBundle | null> {
  if (!isDbConfigured() || !UUID_RE.test(id)) return null;
  try {
    const sql = getSql();

    const docRows = (await sql`SELECT * FROM consent_documents WHERE id = ${id}`) as unknown as ConsentDocument[];
    if (docRows.length === 0) return null;
    const document = docRows[0];

    const patientRows = (await sql`SELECT * FROM patients WHERE id = ${document.patient_id}`) as unknown as Patient[];
    if (patientRows.length === 0) return null;
    const patient = patientRows[0];

    type AppointmentBundle = NonNullable<DocumentBundle["appointment"]>;
    let appointment: DocumentBundle["appointment"] = null;
    if (document.appointment_id) {
      const apptRows = (await sql`
        SELECT a.*, d.full_name AS doctor_name, k.name AS package_name, k.technique AS package_technique
        FROM appointments a
        JOIN doctors d ON d.id = a.doctor_id
        JOIN hair_packages k ON k.id = a.package_id
        WHERE a.id = ${document.appointment_id}
      `) as unknown as AppointmentBundle[];
      if (apptRows.length > 0) {
        const row = apptRows[0];
        appointment = {
          ...row,
          appointment_date: toISODate(row.appointment_date),
          selected_zones: Array.isArray(row.selected_zones) ? row.selected_zones : [],
        };
      }
    }

    let doctor: Doctor | null = null;
    if (appointment) {
      const doctorRows = (await sql`SELECT * FROM doctors WHERE id = ${appointment.doctor_id}`) as unknown as Doctor[];
      doctor = doctorRows[0] ?? null;
    }

    return { document, patient, appointment, doctor };
  } catch (error) {
    console.error("[data] getDocumentBundle failed:", error);
    return null;
  }
}
