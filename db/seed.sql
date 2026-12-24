-- ============================================================================
-- NUV Hair Restoration — demo seed data
-- Idempotent: safe to run more than once. Dates are relative to CURRENT_DATE
-- so the booking calendar and monthly CSV export always have fresh examples.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Doctors
-- ----------------------------------------------------------------------------
INSERT INTO doctors (full_name, specialty, years_experience, license_number, certifications, bio, avatar_url, is_active)
VALUES
  (
    'د. ليان الحربي',
    'استشاري جراحة الجلد وزراعة الشعر',
    14,
    'SCFHS-2012-4472',
    '["البورد السعودي في الأمراض الجلدية", "زمالة الجمعية الدولية لجراحة ترميم الشعر (ISHRS)", "اعتماد DHI Sapphire المتقدم"]'::jsonb,
    'تقود د. ليان فريق هندسة خط الشعر في NUV. تركز على تصميم الخطوط الطبيعية وقراءة اتجاه نمو الشعر قبل أي تدخل جراحي.',
    NULL,
    TRUE
  ),
  (
    'د. عمر الشمري',
    'جراح تجميل وترميم الشعر',
    11,
    'SCFHS-2015-2089',
    '["البورد العربي في الجراحة التجميلية", "عضو الجمعية الدولية لجراحة ترميم الشعر (ISHRS)"]'::jsonb,
    'متخصص في تقنية FUE Micro والاستخراج الدقيق للبصيلات مع الحفاظ على كثافة المنطقة المانحة على المدى الطويل.',
    NULL,
    TRUE
  ),
  (
    'د. سارة العتيبي',
    'أخصائية أمراض جلدية وعلاجات الترميم',
    8,
    'SCFHS-2018-6631',
    '["البورد السعودي في الأمراض الجلدية", "دبلوم علاجات البلازما والترميم الخلوي"]'::jsonb,
    'تشرف على برامج PRP Boost وخطط ما بعد العملية، وتتابع مراحل التعافي مع كل مريض حتى الشهر الثاني عشر.',
    NULL,
    TRUE
  )
ON CONFLICT (license_number) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Hair packages
-- ----------------------------------------------------------------------------
INSERT INTO hair_packages (slug, name, technique, min_grafts, max_grafts, duration_label, price_usd, description, is_active)
VALUES
  (
    'dhi-sapphire',
    'DHI Sapphire',
    'DHI Sapphire',
    1200,
    2500,
    'جلسة واحدة · 6–8 ساعات',
    12900.00,
    'زراعة مباشرة بالقلم الياقوتي. نتحكم في العمق والزاوية واتجاه كل بصيلة على حدة، لنحصل على خط شعر كثيف وطبيعي من الجلسة الأولى.',
    TRUE
  ),
  (
    'fue-micro',
    'FUE Micro',
    'FUE Micro',
    800,
    2000,
    'جلسة واحدة · 4–6 ساعات',
    6900.00,
    'استخراج دقيق للبصيلات بفوهات مايكرو، بدون شق جراحي خطي. تعافٍ أسرع وآثار غير ملحوظة في المنطقة المانحة.',
    TRUE
  ),
  (
    'prp-boost',
    'PRP Boost',
    'PRP Boost',
    0,
    0,
    'جلسة واحدة · 45–60 دقيقة',
    450.00,
    'بلازما غنية بالصفائح الدموية لتحفيز البصيلات الضعيفة وتقوية كثافة الشعر. تُستخدم كعلاج مساند قبل الزراعة أو بعدها، بدون جراحة.',
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Patients
-- ----------------------------------------------------------------------------
INSERT INTO patients (full_name, phone, email, age, norwood_stage, donor_density, allergies, chronic_conditions, surgeon_notes)
SELECT v.full_name, v.phone, v.email, v.age, v.norwood_stage, v.donor_density, v.allergies, v.chronic_conditions, v.surgeon_notes
FROM (VALUES
  ('عبدالله المطيري', '+966501234781', 'abdullah.m@example.com', 34, 'NW4', 'عالية · 78 بصيلة/سم²', 'لا يوجد', 'لا يوجد', 'خط الشعر الأمامي متراجع مع فراغ في المنطقة الوسطى. المنطقة المانحة ممتازة واتجاه النمو للأمام.'),
  ('فيصل القحطاني', '+966551234782', 'faisal.q@example.com', 41, 'NW5', 'متوسطة · 64 بصيلة/سم²', 'حساسية من البنسلين', 'ارتفاع ضغط دم مضبوط بالأدوية', 'تراجع واضح في التاج والمنطقة الوسطى. نوصي بـ DHI على جلستين للحفاظ على المنطقة المانحة.'),
  ('محمد الدوسري', '+966531234783', 'mohammed.d@example.com', 29, 'NW3', 'عالية · 82 بصيلة/سم²', 'لا يوجد', 'لا يوجد', 'تراجع بسيط في الزاويتين الأماميتين. مرشح مثالي لـ FUE Micro بجلسة واحدة.'),
  ('سلطان العنزي', '+966591234784', 'sultan.a@example.com', 37, 'NW4', 'متوسطة · 61 بصيلة/سم²', 'حساسية موسمية', 'لا يوجد', 'يرغب في خفض خط الشعر الأمامي مع تعبئة المنطقة الوسطى.'),
  ('خالد الزهراني', '+966541234785', 'khalid.z@example.com', 46, 'NW6', 'منخفضة إلى متوسطة · 54 بصيلة/سم²', 'لا يوجد', 'سكري من النوع الثاني مضبوط', 'لا يُنصح بزراعة شاملة في جلسة واحدة. خطة مرحلية مع PRP Boost قبل الجراحة.'),
  ('نورة الشهري', '+966561234786', 'noura.sh@example.com', 31, 'NW2', 'عالية · 84 بصيلة/سم²', 'لا يوجد', 'لا يوجد', 'ترقق منتشر في مقدمة الشعر. مرشحة لـ PRP Boost مع متابعة كل 6 أسابيع.')
) AS v(full_name, phone, email, age, norwood_stage, donor_density, allergies, chronic_conditions, surgeon_notes)
WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.phone = v.phone);

-- ----------------------------------------------------------------------------
-- Appointments (skip a row when that doctor/date/slot is already actively booked)
-- ----------------------------------------------------------------------------
INSERT INTO appointments (
  patient_id, doctor_id, package_id, selected_zones,
  estimated_min_grafts, estimated_max_grafts,
  appointment_date, time_slot, status, booking_source, notes
)
SELECT p.id, d.id, k.id, v.selected_zones::jsonb,
       v.estimated_min_grafts, v.estimated_max_grafts,
       v.appointment_date, v.time_slot, v.status, v.booking_source, v.notes
FROM (VALUES
  ('+966501234781', 'SCFHS-2012-4472', 'dhi-sapphire', '["hairline","mid-scalp","crown"]', 2000, 3200,
    (CURRENT_DATE + 2)::date, '10:30', 'pending', 'website',
    'يفضل جلسة صباحية. يحتاج تقييماً للمنطقة المانحة قبل التأكيد.'),
  ('+966551234782', 'SCFHS-2012-4472', 'dhi-sapphire', '["hairline","mid-scalp","crown"]', 2000, 3200,
    (CURRENT_DATE + 5)::date, '09:00', 'confirmed', 'ai_assistant',
    'المرحلة الأولى من خطة جلستين. تم تأكيد الموعد هاتفياً.'),
  ('+966531234783', 'SCFHS-2015-2089', 'fue-micro', '["hairline"]', 600, 1000,
    (CURRENT_DATE + 3)::date, '13:30', 'pending', 'website',
    NULL),
  ('+966591234784', 'SCFHS-2015-2089', 'fue-micro', '["hairline","mid-scalp"]', 1100, 1800,
    (CURRENT_DATE + 7)::date, '16:30', 'confirmed', 'whatsapp',
    'تم إرسال تعليمات ما قبل العملية عبر واتساب.'),
  ('+966541234785', 'SCFHS-2018-6631', 'prp-boost', '["crown"]', 0, 0,
    (CURRENT_DATE - 4)::date, '12:00', 'completed', 'website',
    'الجلسة الأولى من برنامج تحفيز البصيلات.'),
  ('+966561234786', 'SCFHS-2018-6631', 'prp-boost', '["hairline"]', 0, 0,
    (CURRENT_DATE + 1)::date, '15:00', 'confirmed', 'ai_assistant',
    'متابعة بعد 6 أسابيع.'),
  ('+966501234781', 'SCFHS-2015-2089', 'dhi-sapphire', '["mid-scalp"]', 700, 1100,
    (CURRENT_DATE - 9)::date, '10:30', 'cancelled', 'website',
    'ألغى المريض لتغيير الخطة إلى جلسة واحدة شاملة.')
) AS v(phone, license_number, package_slug, selected_zones, estimated_min_grafts, estimated_max_grafts,
       appointment_date, time_slot, status, booking_source, notes)
JOIN patients p ON p.phone = v.phone
JOIN doctors d ON d.license_number = v.license_number
JOIN hair_packages k ON k.slug = v.package_slug
WHERE NOT EXISTS (
  SELECT 1 FROM appointments a
  WHERE a.patient_id = p.id
    AND a.time_slot = v.time_slot
    AND a.booking_source = v.booking_source
    AND a.notes IS NOT DISTINCT FROM v.notes
);

-- ----------------------------------------------------------------------------
-- Consent documents (one per patient/document type/appointment)
-- ----------------------------------------------------------------------------
INSERT INTO consent_documents (patient_id, appointment_id, doc_type, file_url, signed_at)
SELECT p.id, a.id, v.doc_type, NULL, v.signed_at
FROM (VALUES
  ('+966551234782', 'SCFHS-2012-4472', 'consent_form', (CURRENT_TIMESTAMP - INTERVAL '3 days')),
  ('+966551234782', 'SCFHS-2012-4472', 'pre_op_instructions', NULL),
  ('+966551234782', 'SCFHS-2012-4472', 'post_op_plan', NULL),
  ('+966591234784', 'SCFHS-2015-2089', 'consent_form', (CURRENT_TIMESTAMP - INTERVAL '2 days')),
  ('+966541234785', 'SCFHS-2018-6631', 'doctor_report', (CURRENT_TIMESTAMP - INTERVAL '4 days'))
) AS v(phone, license_number, doc_type, signed_at)
JOIN patients p ON p.phone = v.phone
JOIN doctors d ON d.license_number = v.license_number
JOIN LATERAL (
  SELECT a.id
  FROM appointments a
  WHERE a.patient_id = p.id AND a.doctor_id = d.id
  ORDER BY a.appointment_date ASC
  LIMIT 1
) a ON TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM consent_documents c
  WHERE c.patient_id = p.id AND c.doc_type = v.doc_type
    AND c.appointment_id = a.id
);
