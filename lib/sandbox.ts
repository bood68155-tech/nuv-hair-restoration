import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isAdminLocked } from "@/lib/adminAuth";
import { getOwnerSql } from "@/lib/db";

/**
 * Demo sandboxes.
 *
 * While the workspace has no password, nobody may change the real clinic data.
 * The first change a visitor makes copies the clinic into a Postgres schema of
 * their own (demo_<id>), and from then on they read and write only that copy.
 * The id lives in a session cookie, so nobody else sees the changes. The copy is
 * dropped when the visitor ends the demo or stays idle for IDLE_HOURS.
 * With ADMIN_PASSWORD set none of this runs and the clinic uses the real tables.
 */
const COOKIE = "nuv_demo";
const ID = /^[a-f0-9]{32}$/;
const IDLE_HOURS = 2;
/** Copies kept at once. Past this the one idle for longest goes first. */
const MAX_SANDBOXES = 40;

export const schemaOf = (id: string) => `demo_${id}`;
export const isDemo = () => !isAdminLocked();

export async function readSandboxId(): Promise<string | null> {
  try {
    const value = (await cookies()).get(COOKIE)?.value ?? "";
    return ID.test(value) ? value : null;
  } catch {
    // Outside a request there is no visitor.
    return null;
  }
}

/** Copies the clinic for this visitor. Only route handlers can call it: it sets a cookie. */
export async function openSandbox(): Promise<string> {
  const id = randomBytes(16).toString("hex");
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), path: "/" });
  const s = schemaOf(id);
  // `id` is hex made two lines up, so it is safe inside the statement.
  await getOwnerSql().query(`
    DO $sandbox$
    DECLARE old TEXT;
    BEGIN
      FOR old IN
        SELECT id FROM public.demo_sandboxes
        WHERE seen_at < NOW() - INTERVAL '${IDLE_HOURS} hours'
           OR id IN (SELECT id FROM public.demo_sandboxes ORDER BY seen_at DESC OFFSET ${MAX_SANDBOXES - 1})
        ORDER BY seen_at LIMIT 10 FOR UPDATE SKIP LOCKED
      LOOP
        EXECUTE format('DROP SCHEMA IF EXISTS %I CASCADE', 'demo_' || old);
        DELETE FROM public.demo_sandboxes WHERE id = old;
      END LOOP;

      INSERT INTO public.demo_sandboxes (id) VALUES ('${id}');
      CREATE SCHEMA ${s};
      CREATE TABLE ${s}.doctors (LIKE public.doctors INCLUDING ALL);
      CREATE TABLE ${s}.patients (LIKE public.patients INCLUDING ALL);
      CREATE TABLE ${s}.hair_packages (LIKE public.hair_packages INCLUDING ALL);
      CREATE TABLE ${s}.appointments (LIKE public.appointments INCLUDING ALL EXCLUDING INDEXES);
      CREATE TABLE ${s}.consent_documents (LIKE public.consent_documents INCLUDING ALL);
      CREATE TABLE ${s}.workspace_records (LIKE public.workspace_records INCLUDING ALL);
      CREATE TABLE ${s}.clinic_photos (LIKE public.clinic_photos INCLUDING ALL);

      INSERT INTO ${s}.doctors SELECT * FROM public.doctors;
      INSERT INTO ${s}.patients SELECT * FROM public.patients;
      INSERT INTO ${s}.hair_packages SELECT * FROM public.hair_packages;
      INSERT INTO ${s}.appointments SELECT * FROM public.appointments;
      INSERT INTO ${s}.consent_documents SELECT * FROM public.consent_documents;
      INSERT INTO ${s}.workspace_records SELECT * FROM public.workspace_records;

      -- LIKE copies neither foreign keys nor index names, and the app relies on both.
      ALTER TABLE ${s}.appointments
        ADD PRIMARY KEY (id),
        ADD FOREIGN KEY (patient_id) REFERENCES ${s}.patients (id) ON DELETE RESTRICT,
        ADD FOREIGN KEY (doctor_id) REFERENCES ${s}.doctors (id) ON DELETE RESTRICT,
        ADD FOREIGN KEY (package_id) REFERENCES ${s}.hair_packages (id) ON DELETE RESTRICT;
      CREATE UNIQUE INDEX uniq_doctor_active_slot ON ${s}.appointments (doctor_id, appointment_date, time_slot) WHERE status IN ('pending', 'confirmed');
      ALTER TABLE ${s}.consent_documents
        ADD FOREIGN KEY (patient_id) REFERENCES ${s}.patients (id) ON DELETE CASCADE,
        ADD FOREIGN KEY (appointment_id) REFERENCES ${s}.appointments (id) ON DELETE SET NULL;
      ALTER TABLE ${s}.workspace_records
        ADD FOREIGN KEY (patient_id) REFERENCES ${s}.patients (id) ON DELETE CASCADE,
        ADD FOREIGN KEY (doctor_id) REFERENCES ${s}.doctors (id) ON DELETE SET NULL;
      ALTER TABLE ${s}.clinic_photos
        ADD FOREIGN KEY (record_id) REFERENCES ${s}.workspace_records (id) ON DELETE CASCADE,
        ADD FOREIGN KEY (patient_id) REFERENCES ${s}.patients (id) ON DELETE CASCADE;
    END
    $sandbox$`);
  return id;
}

/** Entering the workspace: keep this visitor's copy alive, or make one. */
export async function enterSandbox(): Promise<void> {
  const id = await readSandboxId();
  if (id) {
    const alive = await getOwnerSql()`UPDATE public.demo_sandboxes SET seen_at = NOW() WHERE id = ${id} RETURNING id`;
    if (alive.length > 0) return;
  }
  await openSandbox();
}

/** Ending the demo: the copy goes, and the visitor is back on the original data. */
export async function closeSandbox(): Promise<void> {
  const id = await readSandboxId();
  (await cookies()).delete(COOKIE);
  if (!id) return;
  const owner = getOwnerSql();
  const rows = await owner`DELETE FROM public.demo_sandboxes WHERE id = ${id} RETURNING id`;
  if (rows.length > 0) await owner.query(`DROP SCHEMA IF EXISTS ${schemaOf(id)} CASCADE`);
}
