import { clinicNow } from "@/lib/clinic";
import type { RecordData, RecordKind } from "@/lib/clinicRecords";
import { getOwnerSql } from "@/lib/db";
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

/** Raise this when the tables below change; the change then runs once on the next request. */
const VERSION = 3;
const KINDS = "'meta', 'operation', 'plan', 'followup', 'course', 'stock', 'lead', 'account', 'photos'";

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

async function lastRefresh(): Promise<{ date: string; version: number } | null> {
  try {
    const rows = await getOwnerSql()`SELECT data->>'date' AS date, COALESCE((data->>'version')::int, 1) AS version FROM workspace_records WHERE id = ${META_ID}::uuid`;
    return rows[0] ? { date: String(rows[0].date), version: Number(rows[0].version) } : null;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return null;
    throw error;
  }
}

async function createTable(): Promise<void> {
  const sql = getOwnerSql();
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS workspace_records (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kind       TEXT NOT NULL,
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

/** Allows the newer record kinds and adds the photo table. Safe to run more than once. */
async function upgradeTables(): Promise<void> {
  const sql = getOwnerSql();
  await sql.query(`
    ALTER TABLE workspace_records
      DROP CONSTRAINT IF EXISTS workspace_records_kind_check,
      ADD CONSTRAINT workspace_records_kind_check CHECK (kind IN (${KINDS}))`);
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS clinic_photos (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        record_id  UUID REFERENCES workspace_records (id) ON DELETE CASCADE,
        patient_id UUID REFERENCES patients (id) ON DELETE CASCADE,
        angle      TEXT NOT NULL CHECK (angle IN ('front', 'top', 'left', 'right', 'donor')),
        point      TEXT NOT NULL DEFAULT 'before' CHECK (point IN ('before', 'day', 'm1', 'm3', 'm6', 'm12')),
        image      BYTEA NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CHECK (record_id IS NOT NULL OR patient_id IS NOT NULL)
      )`;
  } catch (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
  }
  // One row per visitor copy of the open demo (lib/sandbox.ts).
  await sql`CREATE TABLE IF NOT EXISTS demo_sandboxes (id TEXT PRIMARY KEY, seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`CREATE INDEX IF NOT EXISTS idx_clinic_photos_patient ON clinic_photos (patient_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_clinic_photos_record ON clinic_photos (record_id)`;
}

async function upgradeDemoDoctors(): Promise<void> {
  const sql = getOwnerSql();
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
  if (last?.date === today && last.version >= VERSION && !force) return;
  const sql = getOwnerSql();
  if (last === null) {
    await createTable();
    await upgradeDemoDoctors();
  }
  if (!last || last.version < VERSION) await upgradeTables();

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
    INSERT INTO workspace_records (id, kind, data) VALUES (${META_ID}::uuid, 'meta', ${JSON.stringify({ date: today, version: VERSION })}::jsonb)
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
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const lead = (index: number, data: RecordData["lead"]) => row(demoId(7, index), "lead", null, null, data);
  const item = (index: number, name_ar: string, name_en: string, category: RecordData["stock"]["category"], quantity: number, reorder_at: number, expires: number | null) =>
    row(demoId(6, index), "stock", null, null, { name_ar, name_en, category, quantity, reorder_at, expires: expires === null ? null : at(expires) });
  return [
    row(demoId(2, 1), "operation", P.abdullah, EMMA, {
      date: today, technique: "DHI Sapphire", target: 1800, stage: "placement", singles: 420, doubles: 760, triples: 310, quads: 40, transected: 46,
      placed: { hairline: 640, "mid-scalp": 210, crown: 0 }, started_at: null, ended_at: null, out_since: null, notes: "شعرات مفردة في الصفين الأماميين.",
    }),
    row(demoId(2, 2), "operation", P.mohammed, LUCAS, {
      date: at(-10), technique: "FUE Micro", target: 900, stage: "done", singles: 260, doubles: 430, triples: 190, quads: 30, transected: 21,
      placed: { hairline: 910, "mid-scalp": 0, crown: 0 }, started_at: null, ended_at: null, out_since: null, notes: "",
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
    lead(1, { name: "ريان الحربي", phone: "+966501112201", source: "instagram", stage: "new", case_type: "first", norwood: "NW3", hair_type: "temples", value: 6900, received_at: ago(2), contacted_at: null, next_date: null, photos: 5, notes: "أرسل خمس صور ويسأل عن أقرب موعد." }),
    lead(2, { name: "مازن العتيبي", phone: "+966501112202", source: "website", stage: "new", case_type: "repair", norwood: "NW4", hair_type: "crown", value: 12900, received_at: ago(26), contacted_at: null, next_date: null, photos: 3, notes: "زراعة سابقة في عيادة أخرى ويريد إصلاح الخط." }),
    lead(3, { name: "سارة الغامدي", phone: "+966501112203", source: "website", stage: "contacted", case_type: "thinning", norwood: null, hair_type: "women", value: 2700, received_at: ago(50), contacted_at: ago(47), next_date: today, photos: 4, notes: "ترقق عند الفرق. تفضّل طبيبة." }),
    lead(4, { name: "تركي السبيعي", phone: "+966501112204", source: "ads", stage: "consultation", case_type: "first", norwood: "NW5", hair_type: "bald", value: 12900, received_at: ago(120), contacted_at: ago(119), next_date: at(2), photos: 5, notes: "" }),
    lead(5, { name: "بندر الشمري", phone: "+966501112205", source: "referral", stage: "quoted", case_type: "first", norwood: "NW4", hair_type: "crown", value: 12900, received_at: ago(200), contacted_at: ago(199), next_date: at(-1), photos: 0, notes: "ينتظر توزيع المبلغ على دفعات." }),
    lead(6, { name: "ماجد القرني", phone: "+966501112206", source: "whatsapp", stage: "won", case_type: "first", norwood: "NW3", hair_type: "temples", value: 6900, received_at: ago(300), contacted_at: ago(299), next_date: null, photos: 5, notes: "" }),
    lead(7, { name: "وليد الزيد", phone: "+966501112207", source: "ads", stage: "lost", case_type: "first", norwood: "NW6", hair_type: "bald", value: 12900, received_at: ago(420), contacted_at: ago(380), next_date: null, photos: 0, notes: "اختار عيادة أقرب." }),
    row(demoId(8, 1), "account", P.abdullah, EMMA, { title: "DHI Sapphire", total: 12900, rows: [
      { id: "a", kind: "deposit", amount: 2000, due: at(-14), paid_on: at(-14), method: "transfer" },
      { id: "b", kind: "instalment", amount: 6900, due: today, paid_on: today, method: "card" },
      { id: "c", kind: "instalment", amount: 4000, due: at(30), paid_on: null, method: null },
    ] }),
    row(demoId(8, 2), "account", P.mohammed, LUCAS, { title: "FUE Micro", total: 6900, rows: [
      { id: "a", kind: "deposit", amount: 1000, due: at(-30), paid_on: at(-30), method: "cash" },
      { id: "b", kind: "instalment", amount: 3900, due: at(-10), paid_on: at(-10), method: "card" },
      { id: "c", kind: "instalment", amount: 2000, due: at(-3), paid_on: null, method: null },
    ] }),
    row(demoId(8, 3), "account", P.sultan, LUCAS, { title: "FUE Micro", total: 6900, rows: [
      { id: "a", kind: "deposit", amount: 1000, due: at(1), paid_on: null, method: null },
    ] }),
    row(demoId(9, 1), "photos", P.faisal, EMMA, { clinical_ok: true, marketing_ok: true, consent_date: at(-95), sample: { stage: "NW5", points: ["before", "day", "m1", "m3"] }, notes: "" }),
    row(demoId(9, 2), "photos", P.sultan, LUCAS, { clinical_ok: true, marketing_ok: false, consent_date: at(-180), sample: { stage: "NW4", points: ["before", "day", "m1", "m3", "m6"] }, notes: "" }),
    row(demoId(9, 3), "photos", P.mohammed, LUCAS, { clinical_ok: false, marketing_ok: false, consent_date: null, sample: { stage: "NW3", points: ["before", "day"] }, notes: "" }),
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
