-- ============================================================================
-- NUV Hair Restoration — PostgreSQL schema (Neon)
-- Apply with: npm run db:setup  (runs schema.sql then seed.sql)
-- The file is idempotent and does NOT drop existing data.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. doctors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctors (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name        TEXT NOT NULL,
  specialty        TEXT NOT NULL,
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0 AND years_experience <= 70),
  license_number   TEXT NOT NULL UNIQUE,
  certifications   JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(certifications) = 'array'),
  bio              TEXT,
  avatar_url       TEXT,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doctors_active ON doctors (is_active);

-- ----------------------------------------------------------------------------
-- 2. patients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name          TEXT NOT NULL,
  phone              TEXT NOT NULL,
  email              TEXT,
  age                INTEGER CHECK (age IS NULL OR (age >= 16 AND age <= 100)),
  norwood_stage      TEXT NOT NULL DEFAULT 'NW3'
                     CHECK (norwood_stage IN ('NW1', 'NW2', 'NW3', 'NW4', 'NW5', 'NW6', 'NW7')),
  donor_density      TEXT,
  allergies          TEXT,
  chronic_conditions TEXT,
  surgeon_notes      TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients (phone);
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON patients (created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. hair_packages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hair_packages (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  technique      TEXT NOT NULL CHECK (technique IN ('DHI Sapphire', 'FUE Micro', 'PRP Boost')),
  min_grafts     INTEGER NOT NULL DEFAULT 0 CHECK (min_grafts >= 0),
  max_grafts     INTEGER NOT NULL DEFAULT 0 CHECK (max_grafts >= min_grafts),
  duration_label TEXT NOT NULL,
  price_usd      NUMERIC(10, 2) NOT NULL CHECK (price_usd >= 0),
  description    TEXT NOT NULL DEFAULT '',
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT hair_packages_graft_range_chk CHECK (max_grafts > 0 OR technique = 'PRP Boost')
);

-- ----------------------------------------------------------------------------
-- 4. appointments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           UUID NOT NULL REFERENCES patients (id) ON DELETE RESTRICT,
  doctor_id            UUID NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  package_id           UUID NOT NULL REFERENCES hair_packages (id) ON DELETE RESTRICT,
  selected_zones       JSONB NOT NULL DEFAULT '[]'::jsonb
                       CHECK (jsonb_typeof(selected_zones) = 'array'),
  estimated_min_grafts INTEGER NOT NULL DEFAULT 0 CHECK (estimated_min_grafts >= 0),
  estimated_max_grafts INTEGER NOT NULL DEFAULT 0 CHECK (estimated_max_grafts >= estimated_min_grafts),
  appointment_date     DATE NOT NULL,
  time_slot            TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  booking_source       TEXT NOT NULL DEFAULT 'website'
                       CHECK (booking_source IN ('website', 'ai_assistant', 'whatsapp')),
  notes                TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Double-booking guard: one active (pending/confirmed) booking per doctor, date and slot.
-- Cancelled and completed appointments do not hold the slot.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_doctor_active_slot
  ON appointments (doctor_id, appointment_date, time_slot)
  WHERE status IN ('pending', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments (appointment_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments (status);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments (patient_id);

-- ----------------------------------------------------------------------------
-- 5. consent_documents
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consent_documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id     UUID NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments (id) ON DELETE SET NULL,
  doc_type       TEXT NOT NULL
                 CHECK (doc_type IN ('consent_form', 'pre_op_instructions', 'post_op_plan', 'doctor_report')),
  file_url       TEXT,
  signed_at      TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consents_patient ON consent_documents (patient_id);
CREATE INDEX IF NOT EXISTS idx_consents_appointment ON consent_documents (appointment_id);

-- ----------------------------------------------------------------------------
-- 6. workspace_records: graft counter, donor plans, follow-up, courses, stock,
--    leads, payment accounts, photo consent
--    The app also creates this table on first use (lib/clinicSetup.ts).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workspace_records (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       TEXT NOT NULL 
             CONSTRAINT workspace_records_kind_check
             CHECK (kind IN ('meta', 'operation', 'plan', 'followup', 'course', 'stock', 'lead', 'account', 'photos')),
  patient_id UUID REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id  UUID REFERENCES doctors (id) ON DELETE SET NULL,
  data       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. clinic_photos: photos sent for a first opinion and the patient timeline.
--    Filled only when ADMIN_PASSWORD is set. Also created on first use.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clinic_photos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id  UUID REFERENCES workspace_records (id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients (id) ON DELETE CASCADE,
  angle      TEXT NOT NULL CHECK (angle IN ('front', 'top', 'left', 'right', 'donor')),
  point      TEXT NOT NULL DEFAULT 'before' CHECK (point IN ('before', 'day', 'm1', 'm3', 'm6', 'm12')),
  image      BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (record_id IS NOT NULL OR patient_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_clinic_photos_patient ON clinic_photos (patient_id);
CREATE INDEX IF NOT EXISTS idx_clinic_photos_record ON clinic_photos (record_id);

-- ----------------------------------------------------------------------------
-- 8. demo_sandboxes: one row per visitor copy while the demo has no password.
--    Each copy is a schema named demo_<id>. See lib/sandbox.ts.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS demo_sandboxes (
  id      TEXT PRIMARY KEY,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
