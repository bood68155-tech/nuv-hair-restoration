/**
 * End-to-end smoke test against a running server (default http://localhost:3100).
 * Start the server first (npm run start or npm run dev), then run: npm run smoke
 * Creates test data under phone +966500000999 / +966500000998 and removes it in a finally block.
 */
import { createPool, loadEnv } from "./env.mjs";

loadEnv();

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const PHONE_A = "+966500000999";
const PHONE_B = "+966500000998";

let failed = 0;
const lines = [];
function check(name, cond, info = "") {
  if (cond) lines.push(`PASS  ${name}`);
  else {
    failed += 1;
    lines.push(`FAIL  ${name}${info ? " — " + String(info).slice(0, 300) : ""}`);
  }
}

/** Admin session cookie, captured after a successful login. */
let authCookie = "";

async function call(path, init) {
  const headers = new Headers(init?.headers);
  if (authCookie) headers.set("Cookie", authCookie);
  const res = await fetch(BASE + path, { ...init, headers });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { res, text, body };
}
const post = (path, data, raw = false) =>
  call(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? data : JSON.stringify(data),
  });
const patch = (path, data) =>
  call(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
const del = (path) => call(path, { method: "DELETE" });

const pad = (n) => String(n).padStart(2, "0");
function addDays(base, days) {
  const d = new Date(`${base}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const now = new Date();
const todayISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const testDate = addDays(todayISO, 20);
const testMonth = testDate.slice(0, 7);

const pool = await createPool();
let created = { appointmentIds: [], consentIds: [] };

try {
  /* ------------------------------ Pages ------------------------------ */
  const home = await call("/");
  check("GET / → 200", home.res.status === 200, home.res.status);
  check("Home (ar): RTL + Arabic brand", home.text.includes('dir="rtl"') && home.text.includes("NUV لزراعة الشعر والترميم"));
  check("Home (ar): sections present", ["about", "techniques", "calculator", "scene", "results", "book"].every((id) => home.text.includes(`id="${id}"`)));
  check("Home: 3D scene slot mount point", home.text.includes('id="hair-clinic-scene-slot"') && home.text.includes("data-ready-for"));
  check("Home: package data from DB", home.text.includes("DHI Sapphire") && home.text.includes("FUE Micro") && home.text.includes("PRP Boost"));
  check("Home: no hero image generation error", home.text.includes("/images/hero-portrait.png") || home.text.includes("hero-portrait"));

  const homeEn = await call("/", { headers: { Cookie: "nuv_lang=en" } });
  check("GET / (en cookie) → LTR + English hero", homeEn.text.includes('dir="ltr"') && homeEn.text.includes("Hairline engineering"));
  const img = await fetch(`${BASE}/images/hero-portrait.png`);
  check("GET /images/hero-portrait.png → 200 image", img.status === 200 && (img.headers.get("content-type") ?? "").startsWith("image/"));

  const adminAnon = await call("/admin", { redirect: "manual" });
  check(
    "GET /admin without session → redirect to /admin/login",
    adminAnon.res.status >= 300 && adminAnon.res.status < 400 && (adminAnon.res.headers.get("location") ?? "").includes("/admin/login"),
    `${adminAnon.res.status} ${adminAnon.res.headers.get("location")}`,
  );
  const loginPage = await call("/admin/login");
  check("GET /admin/login → 200 sign-in form", loginPage.res.status === 200 && loginPage.text.includes("كلمة مرور العيادة"));
  const loginPageEn = await call("/admin/login", { headers: { Cookie: "nuv_lang=en" } });
  check(
    "GET /admin/login (en cookie) → LTR English form",
    loginPageEn.text.includes('lang="en"') && loginPageEn.text.includes('dir="ltr"') && loginPageEn.text.includes("Clinic password"),
  );
  check(
    "Language switch: both options on / and /admin/login",
    home.text.includes('aria-label="اللغة"') && home.text.includes(">EN<") && home.text.includes(">ع<") && loginPage.text.includes(">EN<"),
  );

  /* ------------------------------ Admin auth ------------------------------ */
  const anonPatients = await call("/api/patients");
  check("GET /api/patients without session → 401", anonPatients.res.status === 401, anonPatients.res.status);
  const anonAppts = await call("/api/appointments");
  check("GET /api/appointments without session → 401", anonAppts.res.status === 401);
  const anonInactive = await call("/api/packages?includeInactive=true");
  check("GET /api/packages?includeInactive without session → 401", anonInactive.res.status === 401);
  const anonPkgs = await call("/api/packages");
  check("GET /api/packages stays public", anonPkgs.res.status === 200 && Array.isArray(anonPkgs.body));
  const anonBooking = await post("/api/appointments", {});
  check("POST /api/appointments without session → 401", anonBooking.res.status === 401);

  const badLogin = await post("/api/admin/login", { password: "definitely-wrong-password" });
  check("POST /api/admin/login wrong password → 401", badLogin.res.status === 401, badLogin.res.status);
  const login = await post("/api/admin/login", { password: process.env.ADMIN_PASSWORD ?? "" });
  const setCookie = login.res.headers.get("set-cookie") ?? "";
  authCookie = setCookie.split(";")[0] ?? "";
  check(
    "POST /api/admin/login → 200 + HttpOnly session cookie",
    login.res.status === 200 && /^nuv_admin_session=/.test(authCookie) && /HttpOnly/i.test(setCookie),
    `${login.res.status} ${setCookie.slice(0, 40)}`,
  );
  const forged = await fetch(`${BASE}/api/patients`, {
    headers: { Cookie: "nuv_admin_session=9999999999.deadbeef" },
  });
  check("Forged session cookie → 401", forged.status === 401, forged.status);

  const admin = await call("/admin");
  check("GET /admin with session → 200", admin.res.status === 200, admin.res.status);
  check("Admin (ar): title renders", admin.text.includes("إدارة العيادة") && admin.text.includes("استشارات جديدة"));
  // Raw fetch: call() always sends the admin cookie alone.
  const adminEnText = await (
    await fetch(`${BASE}/admin`, { headers: { Cookie: `nuv_lang=en; ${authCookie}` } })
  ).text();
  check(
    "Admin (en cookie) → LTR English dashboard",
    adminEnText.includes('dir="ltr"') && adminEnText.includes("Clinic management") && adminEnText.includes("New consultations"),
  );

  /* ------------------------------ Lists ------------------------------ */
  const pkgs = await call("/api/packages");
  check("GET /api/packages → 3 active", pkgs.res.status === 200 && Array.isArray(pkgs.body) && pkgs.body.length === 3, JSON.stringify(pkgs.body)?.slice(0, 120));
  check("Packages: numeric price_usd", pkgs.body?.every((p) => typeof p.price_usd === "number"));
  const pkgsDhi = await call("/api/packages?technique=DHI%20Sapphire");
  check("GET /api/packages?technique filter", pkgsDhi.body?.length === 1 && pkgsDhi.body[0].technique === "DHI Sapphire");
  const pkgsAll = await call("/api/packages?includeInactive=true");
  check("GET /api/packages?includeInactive=true", pkgsAll.res.status === 200 && pkgsAll.body?.length >= 3);

  const docs = await call("/api/doctors");
  check("GET /api/doctors → 3", docs.res.status === 200 && docs.body?.length === 3);
  const patients = await call("/api/patients");
  check("GET /api/patients → list", patients.res.status === 200 && patients.body?.length >= 6);
  const search = await call(`/api/patients?q=${encodeURIComponent("عبدالله")}`);
  check("GET /api/patients?q= search", search.body?.length >= 1 && search.body[0].full_name.includes("عبدالله"));
  const appts0 = await call("/api/appointments");
  check("GET /api/appointments → joined rows", appts0.res.status === 200 && appts0.body?.length >= 7 && typeof appts0.body[0].patient_name === "string" && typeof appts0.body[0].doctor_name === "string");
  const apptsFiltered = await call("/api/appointments?status=pending");
  check("GET /api/appointments?status filter", apptsFiltered.body?.every((a) => a.status === "pending") && apptsFiltered.body.length >= 1);
  const consents0 = await call("/api/consents");
  check("GET /api/consents → list with names", consents0.res.status === 200 && consents0.body?.length >= 5 && typeof consents0.body[0].patient_name === "string");

  /* ------------------------------ Validation ------------------------------ */
  const badJson = await post("/api/bookings", "{not json", true);
  check("POST bad JSON → 400", badJson.res.status === 400);
  const emptyAppt = await post("/api/bookings", {});
  check("POST /api/bookings {} → 422 with details", emptyAppt.res.status === 422 && !!emptyAppt.body?.details);
  const badDoctor = await post("/api/doctors", { full_name: "x" });
  check("POST /api/doctors invalid → 422", badDoctor.res.status === 422);
  const badPatient = await post("/api/patients", { full_name: "Test", phone: "abc" });
  check("POST /api/patients invalid phone → 422", badPatient.res.status === 422);

  const primaryDoctor = docs.body[0];
  const dhiPkg = pkgs.body.find((p) => p.technique === "DHI Sapphire");
  const prpPkg = pkgs.body.find((p) => p.technique === "PRP Boost");

  /* ------------------------------ AI assistant ------------------------------ */
  const before = (await call("/api/appointments?limit=500")).body.length;
  const ai = await post("/api/ai-booking", {
    message: "كم بصيلة أحتاج لمرحلة NW4؟",
    locale: "ar",
    norwood_stage: "NW4",
    zones: ["hairline", "mid-scalp"],
    doctor_id: primaryDoctor.id,
    appointment_date: testDate,
    time_slot: "09:00",
  });
  check("POST /api/ai-booking → 200", ai.res.status === 200, JSON.stringify(ai.body).slice(0, 200));
  check("AI: Arabic answer built", typeof ai.body?.answer === "string" && ai.body.answer.length > 80 && ai.body.answer.includes("NW4"));
  check("AI: draft is non-binding", ai.body?.draft?.status === "draft" && ai.body?.draft?.requires_admin_approval === true && ai.body?.draft?.auto_confirmed === false && ai.body?.auto_confirmed === false);
  check("AI: package + estimate + slot availability", ai.body?.draft?.package_id === pkgs.body.find((p) => p.technique === ai.body?.recommendation?.technique)?.id && ai.body?.draft?.estimated_max_grafts > 0 && ai.body?.draft?.slot_available === true, JSON.stringify(ai.body?.draft));
  const aiPain = await post("/api/ai-booking", { message: "هل العملية مؤلمة؟", locale: "ar", norwood_stage: "NW4" });
  check("AI (ar): pain intent answered", aiPain.body?.intent === "pain" && aiPain.body.answer.includes("تخدير موضعي"), aiPain.body?.intent);
  const after = (await call("/api/appointments?limit=500")).body.length;
  check("AI: never creates an appointment", before === after, `${before} → ${after}`);
  const aiEn = await post("/api/ai-booking", { message: "What is the difference between DHI and FUE?", locale: "en", norwood_stage: "NW5" });
  check("AI (en): comparison intent in English", aiEn.res.status === 200 && aiEn.body?.intent === "comparison" && aiEn.body.answer.includes("DHI Sapphire"));
  const aiPrp = await post("/api/ai-booking", { message: "Tell me about PRP Boost", locale: "en", technique: "PRP Boost", norwood_stage: "NW2" });
  check("AI: PRP has 0 grafts and draft doctor", aiPrp.body?.draft?.estimated_max_grafts === 0 && !!aiPrp.body?.draft?.doctor_id);

  /* ------------------------------ Booking + conflict ------------------------------ */
  const createA = await post("/api/bookings", {
    patient: { full_name: "اختبار آلي أ", phone: PHONE_A, email: "smoke-a@example.com", age: 35, norwood_stage: "NW4", allergies: "لا يوجد" },
    doctor_id: primaryDoctor.id,
    package_id: dhiPkg.id,
    selected_zones: ["hairline", "mid-scalp"],
    estimated_min_grafts: 1100,
    estimated_max_grafts: 1800,
    appointment_date: testDate,
    time_slot: "09:00",
    booking_source: "website",
    notes: "smoke test A",
  });
  check("POST booking (new patient) → 201 pending", createA.res.status === 201 && createA.body?.status === "pending" && createA.body?.patient_created === true, JSON.stringify(createA.body).slice(0, 200));
  const apptA = createA.body;
  if (apptA?.id) created.appointmentIds.push(apptA.id);
  check("Booking: date serialised YYYY-MM-DD", apptA?.appointment_date === testDate, apptA?.appointment_date);

  const conflict = await post("/api/bookings", {
    patient: { full_name: "اختبار آلي ب", phone: PHONE_B, norwood_stage: "NW5" },
    doctor_id: primaryDoctor.id,
    package_id: dhiPkg.id,
    selected_zones: ["hairline", "mid-scalp", "crown"],
    estimated_min_grafts: 2000,
    estimated_max_grafts: 3200,
    appointment_date: testDate,
    time_slot: "09:00",
    booking_source: "whatsapp",
  });
  check("Double booking → 409 + SLOT_CONFLICT + alternatives", conflict.res.status === 409 && conflict.body?.code === "SLOT_CONFLICT" && Array.isArray(conflict.body?.alternatives) && conflict.body.alternatives.length >= 1, JSON.stringify(conflict.body).slice(0, 200));
  const alt = conflict.body?.alternatives?.[0];

  let apptB = null;
  if (alt) {
    const createB = await post("/api/bookings", {
      patient: { full_name: "اختبار آلي ب", phone: PHONE_B, norwood_stage: "NW5" },
      doctor_id: primaryDoctor.id,
      package_id: dhiPkg.id,
      selected_zones: ["crown"],
      estimated_min_grafts: 800,
      estimated_max_grafts: 1400,
      appointment_date: alt.appointment_date,
      time_slot: alt.time_slot,
      booking_source: "ai_assistant",
    });
    check("POST booking on alternative slot → 201", createB.res.status === 201, JSON.stringify(createB.body).slice(0, 200));
    apptB = createB.body;
    if (apptB?.id) created.appointmentIds.push(apptB.id);
  }

  const confirmA = await patch("/api/appointments", { id: apptA.id, status: "confirmed" });
  check("PATCH appointment → confirmed", confirmA.res.status === 200 && confirmA.body?.status === "confirmed");

  if (apptB?.id) {
    const moveConflict = await patch("/api/appointments", { id: apptB.id, appointment_date: testDate, time_slot: "09:00" });
    check("PATCH reschedule into booked slot → 409", moveConflict.res.status === 409 && Array.isArray(moveConflict.body?.alternatives), JSON.stringify(moveConflict.body).slice(0, 160));

    const cancelB = await patch("/api/appointments", { id: apptB.id, status: "cancelled" });
    check("PATCH appointment → cancelled", cancelB.res.status === 200 && cancelB.body?.status === "cancelled");

    // Cancelled rows do not hold a slot: A can be cancelled and B can take the 09:00 slot.
    const cancelA = await patch("/api/appointments", { id: apptA.id, status: "cancelled" });
    check("PATCH appointment A → cancelled", cancelA.res.status === 200 && cancelA.body?.status === "cancelled");
    const claim = await patch("/api/appointments", { id: apptB.id, appointment_date: testDate, time_slot: "09:00", status: "confirmed" });
    check("Cancelled slot is freed (B claims 09:00) → 200", claim.res.status === 200 && claim.body?.status === "confirmed" && claim.body?.appointment_date === testDate, JSON.stringify(claim.body).slice(0, 200));
  }

  /* ------------------------------ CSV export ------------------------------ */
  const csv = await call(`/api/export/appointments?month=${testMonth}`);
  check("GET export CSV → 200 text/csv", csv.res.status === 200 && (csv.res.headers.get("content-type") ?? "").includes("text/csv"), csv.res.headers.get("content-type"));
  check("CSV: attachment filename", (csv.res.headers.get("content-disposition") ?? "").includes(`nuv-appointments-${testMonth}.csv`));
  check("CSV: header + test rows present", csv.text.includes("Reference,Date,Time,Patient,Phone") && csv.text.includes(PHONE_B) && !!apptB?.id && csv.text.includes(apptB.id));
  const csvBytes = new Uint8Array(
    await (await fetch(`${BASE}/api/export/appointments?month=${testMonth}`, { headers: { Cookie: authCookie } })).arrayBuffer(),
  );
  check("CSV: UTF-8 BOM bytes present", csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf);
  check("CSV: date column is YYYY-MM-DD", csv.text.includes(`${apptB?.appointment_date ?? "?"},09:00`) || csv.text.includes(`${testDate},09:00`), csv.text.split("\r\n")[1]);
  const csvDefault = await call("/api/export/appointments");
  check("GET export CSV default month → 200", csvDefault.res.status === 200 && (csvDefault.res.headers.get("content-disposition") ?? "").includes("nuv-appointments-"));

  /* ------------------------------ Delete ------------------------------ */
  const delB = await del(`/api/appointments?id=${apptB.id}`);
  check("DELETE appointment B → 200", delB.res.status === 200 && delB.body?.deleted === true);
  const delBAgain = await del(`/api/appointments?id=${apptB.id}`);
  check("DELETE same appointment again → 404", delBAgain.res.status === 404);
  const delA = await del(`/api/appointments?id=${apptA.id}`);
  check("DELETE appointment A → 200", delA.res.status === 200);
  created.appointmentIds = [];

  /* ------------------------------ Consents + printable view ------------------------------ */
  const patientId = apptA?.patient_id;
  const consent = await post("/api/consents", { patient_id: patientId, appointment_id: null, doc_type: "pre_op_instructions" });
  check("POST /api/consents → 201", consent.res.status === 201 && consent.body?.doc_type === "pre_op_instructions", JSON.stringify(consent.body).slice(0, 200));
  const consentId = consent.body?.id;
  if (consentId) created.consentIds.push(consentId);

  const printPage = await call(`/admin/documents/${consentId}`);
  check("GET /admin/documents/[id] → 200 printable", printPage.res.status === 200 && printPage.text.includes("تعليمات ما قبل العملية") && printPage.text.includes("اختبار آلي أ") && printPage.text.includes("print-sheet"));
  const sign = await post("/api/consents", { id: consentId, patient_id: patientId, appointment_id: null, doc_type: "pre_op_instructions", file_url: "/files/signed.pdf", signed_at: new Date().toISOString() });
  check("POST /api/consents (update) signs document", sign.res.status === 200 && !!sign.body?.signed_at && sign.body?.file_url === "/files/signed.pdf");
  const signedPage = await call(`/admin/documents/${consentId}`);
  check("Signed document shows signature status", signedPage.text.includes("موقّعة"));
  const missing = await call("/admin/documents/00000000-0000-0000-0000-000000000000");
  check("Unknown document → not-found view", missing.res.status === 200 && missing.text.includes("الوثيقة غير موجودة"));
  const badConsent = await post("/api/consents", { patient_id: "00000000-0000-0000-0000-000000000000", doc_type: "consent_form" });
  check("POST consent with unknown patient → 409", badConsent.res.status === 409, badConsent.res.status);

  /* ------------------------------ Admin CRUD round-trips ------------------------------ */
  const newPatient = await post("/api/patients", { full_name: "اختبار آلي أ", phone: PHONE_A, age: 36, norwood_stage: "NW5", donor_density: "عالية", surgeon_notes: "updated" });
  // phone A already exists from the booking -> creating a duplicate profile is allowed; patch it back.
  if (newPatient.body?.id) {
    const upd = await patch("/api/patients", { id: newPatient.body.id, surgeon_notes: "ملاحظة محدثة", norwood_stage: "NW5" });
    check("PATCH /api/patients updates medical record", upd.res.status === 200 && upd.body?.surgeon_notes === "ملاحظة محدثة" && upd.body?.norwood_stage === "NW5");
  } else {
    check("POST /api/patients → 201", false, JSON.stringify(newPatient.body).slice(0, 200));
  }

  const tmpDoctor = await post("/api/doctors", {
    full_name: "د. اختبار آلي",
    specialty: "تجربة",
    years_experience: 3,
    license_number: "SMOKE-TEST-0001",
    certifications: ["Cert A", "Cert B"],
    is_active: true,
  });
  check("POST /api/doctors → 201", tmpDoctor.res.status === 201 && Array.isArray(tmpDoctor.body?.certifications) && tmpDoctor.body.certifications.length === 2, JSON.stringify(tmpDoctor.body).slice(0, 160));
  if (tmpDoctor.body?.id) {
    const updDoctor = await post("/api/doctors", {
      id: tmpDoctor.body.id,
      full_name: "د. اختبار آلي",
      specialty: "تجربة محدثة",
      years_experience: 4,
      license_number: "SMOKE-TEST-0001",
      certifications: ["Cert A"],
      bio: "bio",
      avatar_url: null,
      is_active: false,
    });
    check("POST /api/doctors with id updates", updDoctor.res.status === 200 && updDoctor.body?.specialty === "تجربة محدثة" && updDoctor.body?.is_active === false);
    const toggle = await patch("/api/doctors", { id: tmpDoctor.body.id, is_active: true });
    check("PATCH /api/doctors toggles is_active", toggle.res.status === 200 && toggle.body?.is_active === true);
  }

  const tmpPkg = await post("/api/packages", {
    slug: "smoke-test-package",
    name: "Smoke Package",
    technique: "FUE Micro",
    min_grafts: 500,
    max_grafts: 900,
    duration_label: "2 hours",
    price_usd: 1500,
    description: "temporary",
    is_active: false,
  });
  check("POST /api/packages → 201", tmpPkg.res.status === 201 && tmpPkg.body?.slug === "smoke-test-package" && tmpPkg.body?.price_usd === 1500, JSON.stringify(tmpPkg.body).slice(0, 160));
  const badPkg = await post("/api/packages", { slug: "bad", name: "Bad", technique: "PRP Boost", min_grafts: 100, max_grafts: 200, duration_label: "x", price_usd: 10 });
  check("POST /api/packages PRP with grafts → 422", badPkg.res.status === 422);
  if (tmpPkg.body?.id) {
    const updPkg = await post("/api/packages", {
      id: tmpPkg.body.id,
      slug: "smoke-test-package",
      name: "Smoke Package 2",
      technique: "FUE Micro",
      min_grafts: 500,
      max_grafts: 900,
      duration_label: "2 hours",
      price_usd: 1600,
      description: "temporary",
      is_active: false,
    });
    check("POST /api/packages with id updates", updPkg.res.status === 200 && updPkg.body?.name === "Smoke Package 2" && updPkg.body?.price_usd === 1600);
  }

  const prpAppt = await post("/api/bookings", {
    patient_id: patientId,
    doctor_id: primaryDoctor.id,
    package_id: prpPkg.id,
    selected_zones: ["crown"],
    estimated_min_grafts: 500,
    estimated_max_grafts: 900,
    appointment_date: testDate,
    time_slot: "15:00",
    booking_source: "website",
  });
  check("PRP booking forces 0 grafts → 201", prpAppt.res.status === 201 && prpAppt.body?.estimated_min_grafts === 0 && prpAppt.body?.estimated_max_grafts === 0, JSON.stringify(prpAppt.body).slice(0, 160));
  if (prpAppt.body?.id) created.appointmentIds.push(prpAppt.body.id);
  const pastAppt = await post("/api/bookings", {
    patient_id: patientId,
    doctor_id: primaryDoctor.id,
    package_id: dhiPkg.id,
    selected_zones: ["hairline"],
    estimated_min_grafts: 600,
    estimated_max_grafts: 900,
    appointment_date: addDays(todayISO, -1),
    time_slot: "10:30",
    booking_source: "website",
  });
  check("Past-date booking → 422", pastAppt.res.status === 422, pastAppt.res.status);
} catch (error) {
  failed += 1;
  lines.push(`FAIL  unexpected exception — ${error?.stack ?? error}`);
} finally {
  // Clean up everything created by this smoke test (keep seeded data intact).
  try {
    const phones = [PHONE_A, PHONE_B];
    const ids = created.appointmentIds;
    if (ids.length > 0) {
      await pool.query("DELETE FROM appointments WHERE id = ANY($1::uuid[])", [ids]);
    }
    await pool.query(
      "DELETE FROM consent_documents WHERE patient_id IN (SELECT id FROM patients WHERE phone = ANY($1::text[]))",
      [phones],
    );
    await pool.query("DELETE FROM appointments WHERE patient_id IN (SELECT id FROM patients WHERE phone = ANY($1::text[]))", [phones]);
    await pool.query("DELETE FROM patients WHERE phone = ANY($1::text[])", [phones]);
    await pool.query("DELETE FROM doctors WHERE license_number = 'SMOKE-TEST-0001'");
    await pool.query("DELETE FROM hair_packages WHERE slug = 'smoke-test-package'");
    created.appointmentIds = [];
    created.consentIds = [];
  } catch (error) {
    lines.push(`FAIL  cleanup — ${error?.message ?? error}`);
  }
  await pool.end();
  console.log(lines.join("\n"));
  console.log(`\n${failed === 0 ? "ALL PASSED" : `${failed} FAILED`} (${lines.filter((l) => l.startsWith("PASS")).length} passed, ${failed} failed)`);
  process.exitCode = failed === 0 ? 0 : 1;
}
