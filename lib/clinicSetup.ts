import { clinicNow } from "@/lib/clinic";
import type { RecordData, RecordKind } from "@/lib/clinicRecords";
import { getSql } from "@/lib/db";
import { DEMO_TEAM, pexelsPortrait } from "@/lib/demoTeam";
import { addDaysISO } from "@/lib/format";

/**
 * Creates the doctor-tools table on first use and keeps the demo rows dated around
 * today. Demo rows have fixed ids, so the daily refresh never touches rows people add.
 */
const META_ID = "0d000000-0000-4000-8000-000000000000";
const demoId = (group: number, index: number) => `0d00000${group}-0000-4000-8000-${String(index).padStart(12, "0")}`;

const P = { abdullah: "+966501234781", faisal: "+966551234782", mohammed: "+966531234783", sultan: "+966591234784", khalid: "+966541234785", noura: "+966561234786" };
const [EMMA, LUCAS, SOPHIE, ANNA] = DEMO_TEAM.map((item) => item.license);

let ready: { date: string; run: Promise<void> } | null = null;

export function ensureClinicTools(force = false): Promise<void> {
  const { date } = clinicNow();
  if (!force && ready?.date === date) return ready.run;
  const run = setup(date, force);
  ready = { date, run };
  run.catch(() => {
    if (ready?.run === run) ready = null;
  });
  return run;
}

async function lastRefresh(): Promise<string | null> {
  try {
    const rows = await getSql()`SELECT data->>'date' AS date FROM workspace_records WHERE id = ${META_ID}::uuid`;
    return (rows[0]?.date as string | undefined) ?? null;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return null;
    throw error;
  }
}

async function createTable(): Promise<void> {
  const sql = getSql();
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS workspace_records (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kind       TEXT NOT NULL CHECK (kind IN ('meta', 'operation', 'plan', 'followup', 'course', 'stock')),
        patient_id UUID REFERENCES patients (id) ON DELETE CASCADE,
        doctor_id  UUID REFERENCES doctors (id) ON DELETE SET NULL,
        data       JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`;
  } catch (error) {
    // Two first requests can race on CREATE TABLE; the other one has made it.
    if ((error as { code?: string }).code !== "23505") throw error;
  }
}

async function upgradeDemoDoctors(): Promise<void> {
  const sql = getSql();
  for (const item of DEMO_TEAM) {
    const skills = JSON.stringify(item.skills);
    if (item.replaces) {
      // Only the untouched seed rows change; an edited doctor stays as it is.
      await sql`
        UPDATE doctors SET full_name = ${item.ar.name}, specialty = ${item.ar.specialty}, years_experience = ${item.years},
          license_number = ${item.license}, certifications = ${skills}::jsonb, bio = ${item.bio}, avatar_url = ${pexelsPortrait(item.photo)}
        WHERE license_number = ${item.replaces} AND full_name = ${item.oldName} AND avatar_url IS NULL`;
    } else {
      await sql`
        INSERT INTO doctors (full_name, specialty, years_experience, license_number, certifications, bio, avatar_url)
        SELECT ${item.ar.name}, ${item.ar.specialty}, ${item.years}::int, ${item.license}, ${skills}::jsonb, ${item.bio}, ${pexelsPortrait(item.photo)}
        WHERE EXISTS (SELECT 1 FROM doctors WHERE license_number = ${EMMA})
        ON CONFLICT (license_number) DO NOTHING`;
    }
  }
}

async function setup(today: string, force: boolean): Promise<void> {
  const last = await lastRefresh();
  if (last === today && !force) return;
  const sql = getSql();
  if (last === null) {
    await createTable();
    await upgradeDemoDoctors();
  }

  await sql`
    INSERT INTO appointments (id, patient_id, doctor_id, package_id, selected_zones, estimated_min_grafts, estimated_max_grafts,
                              appointment_date, time_slot, status, booking_source, notes)
    SELECT r.id, p.id, d.id, k.id, r.zones, r.min, r.max, r.date, r.slot, r.status, r.source, r.notes
    FROM jsonb_to_recordset(${JSON.stringify(demoAppointments(today))}::jsonb)
      AS r(id uuid, phone text, license text, slug text, zones jsonb, min int, max int, date date, slot text, status text, source text, notes text)
    JOIN LATERAL (SELECT id FROM patients WHERE phone = r.phone ORDER BY created_at LIMIT 1) p ON TRUE
    JOIN doctors d ON d.license_number = r.license
    JOIN hair_packages k ON k.slug = r.slug
    WHERE r.status NOT IN ('pending', 'confirmed') OR NOT EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id <> r.id AND a.doctor_id = d.id AND a.appointment_date = r.date AND a.time_slot = r.slot AND a.status IN ('pending', 'confirmed')
    )
    ON CONFLICT (id) DO UPDATE SET appointment_date = EXCLUDED.appointment_date, time_slot = EXCLUDED.time_slot,
      status = EXCLUDED.status, notes = EXCLUDED.notes, doctor_id = EXCLUDED.doctor_id`;

  await sql`
    INSERT INTO workspace_records (id, kind, patient_id, doctor_id, data)
    SELECT r.id, r.kind, p.id, d.id, r.data
    FROM jsonb_to_recordset(${JSON.stringify(demoRecords(today))}::jsonb) AS r(id uuid, kind text, phone text, license text, data jsonb)
    LEFT JOIN LATERAL (SELECT id FROM patients WHERE phone = r.phone ORDER BY created_at LIMIT 1) p ON TRUE
    LEFT JOIN doctors d ON d.license_number = r.license
    WHERE r.phone IS NULL OR p.id IS NOT NULL
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, patient_id = EXCLUDED.patient_id, doctor_id = EXCLUDED.doctor_id, updated_at = NOW()`;

  await sql`
    INSERT INTO workspace_records (id, kind, data) VALUES (${META_ID}::uuid, 'meta', ${JSON.stringify({ date: today })}::jsonb)
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`;
}

function demoAppointments(today: string) {
  const row = (index: number, phone: string, license: string, slug: string, zones: string[], min: number, max: number, days: number, slot: string, status: string, source: string, notes: string) =>
    ({ id: demoId(1, index), phone, license, slug, zones, min, max, date: addDaysISO(today, days), slot, status, source, notes });
  return [
    row(1, P.mohammed, LUCAS, "fue-micro", ["hairline"], 600, 1000, 0, "09:00", "completed", "website", "فحص اليوم العاشر. القشور انتهت والمنطقة هادئة."),
    row(2, P.abdullah, EMMA, "dhi-sapphire", ["hairline", "mid-scalp"], 1300, 2100, 0, "10:30", "confirmed", "website", "جلسة زراعة. الخط معتمد مع المريض."),
    row(3, P.noura, SOPHIE, "prp-boost", ["hairline"], 0, 0, 0, "13:30", "confirmed", "whatsapp", "الجلسة الثالثة من برنامج البلازما."),
    row(4, P.khalid, ANNA, "prp-boost", ["crown"], 0, 0, 0, "16:30", "pending", "ai_assistant", "استشارة قبل الخطة المرحلية."),
    row(5, P.sultan, LUCAS, "fue-micro", ["hairline", "mid-scalp"], 1100, 1800, 1, "10:30", "confirmed", "website", "تقييم المنطقة المانحة ثم رسم الخط."),
    row(6, P.faisal, EMMA, "dhi-sapphire", ["crown"], 950, 1700, 2, "12:00", "pending", "website", "المرحلة الثانية من الخطة."),
  ];
}

function demoRecords(today: string) {
  const at = (days: number) => addDaysISO(today, days);
  const row = <K extends RecordKind>(id: string, kind: K, phone: string | null, license: string | null, data: RecordData[K]) => ({ id, kind, phone, license, data });
  const item = (index: number, name_ar: string, name_en: string, category: RecordData["stock"]["category"], quantity: number, reorder_at: number, expires: number | null) =>
    row(demoId(6, index), "stock", null, null, { name_ar, name_en, category, quantity, reorder_at, expires: expires === null ? null : at(expires) });
  return [
    row(demoId(2, 1), "operation", P.abdullah, EMMA, {
      date: today, technique: "DHI Sapphire", target: 1800, stage: "placement", singles: 420, doubles: 760, triples: 310, quads: 40, transected: 46,
      placed: { hairline: 640, "mid-scalp": 210, crown: 0 }, started_at: null, ended_at: null, notes: "شعرات مفردة في الصفين الأماميين.",
    }),
    row(demoId(2, 2), "operation", P.mohammed, LUCAS, {
      date: at(-10), technique: "FUE Micro", target: 900, stage: "done", singles: 260, doubles: 430, triples: 190, quads: 30, transected: 21,
      placed: { hairline: 910, "mid-scalp": 0, crown: 0 }, started_at: null, ended_at: null, notes: "",
    }),
    row(demoId(3, 1), "plan", P.abdullah, EMMA, {
      donor_area: 160, donor_density: 78, safe_percent: 25, used: 0,
      zones: { hairline: { area: 28, density: 38 }, "mid-scalp": { area: 32, density: 26 }, crown: { area: 0, density: 25 } },
    }),
    row(demoId(3, 2), "plan", P.khalid, ANNA, {
      donor_area: 150, donor_density: 54, safe_percent: 25, used: 0,
      zones: { hairline: { area: 40, density: 32 }, "mid-scalp": { area: 45, density: 25 }, crown: { area: 45, density: 20 } },
    }),
    row(demoId(4, 1), "followup", P.mohammed, LUCAS, { operation_date: at(-10), done: { d1: at(-9) }, notes: "" }),
    row(demoId(4, 2), "followup", P.faisal, EMMA, { operation_date: at(-93), done: { d1: at(-92), d10: at(-83), m1: at(-62) }, notes: "بداية نمو في المقدمة." }),
    row(demoId(4, 3), "followup", P.sultan, LUCAS, { operation_date: at(-178), done: { d1: at(-177), d10: at(-168), m1: at(-147), m3: at(-86) }, notes: "" }),
    row(demoId(5, 1), "course", P.noura, SOPHIE, { title: "PRP Boost", total: 6, used: 2, next_date: today }),
    row(demoId(5, 2), "course", P.khalid, ANNA, { title: "PRP Boost", total: 4, used: 1, next_date: at(12) }),
    row(demoId(5, 3), "course", P.faisal, SOPHIE, { title: "PRP Boost", total: 3, used: 3, next_date: null }),
    item(1, "رؤوس استخراج 0.8 مم", "0.8 mm punches", "tools", 34, 20, null),
    item(2, "رؤوس استخراج 0.9 مم", "0.9 mm punches", "tools", 12, 20, null),
    item(3, "شفرات ياقوتية", "Sapphire blades", "tools", 26, 10, null),
    item(4, "أقلام زراعة DHI", "DHI implanter pens", "implanters", 18, 12, null),
    item(5, "إبر أقلام الزراعة", "Implanter needles", "implanters", 140, 100, 240),
    item(6, "أنابيب PRP", "PRP tubes", "plasma", 9, 15, 45),
    item(7, "محلول حفظ البصيلات", "Graft holding solution", "consumables", 7, 6, 28),
    item(8, "قفازات معقمة (علبة)", "Sterile gloves (box)", "consumables", 22, 10, 400),
    item(9, "بخاخ عناية بعد الزراعة", "Aftercare spray", "aftercare", 15, 10, 300),
    item(10, "شامبو العناية", "Aftercare shampoo", "aftercare", 6, 8, 320),
  ];
}
