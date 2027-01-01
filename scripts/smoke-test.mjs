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

/** Keeps the demo cookie like a browser does, so all calls share one visitor copy. */
let demoCookie = "";
async function call(path, init) {
  const headers = new Headers(init?.headers);
  if (demoCookie && !init?.stranger) headers.set("Cookie", [headers.get("Cookie"), demoCookie].filter(Boolean).join("; "));
  const res = await fetch(BASE + path, { ...init, headers });
  const set = res.headers.getSetCookie().find((value) => value.startsWith("nuv_demo="));
  if (set && !init?.stranger) demoCookie = set.split(";")[0];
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
  check(
    "Home default (no cookie): LTR + English hero",
    home.text.includes('dir="ltr"') && home.text.includes("NUV Hair Restoration, a hair transplant clinic concept"),
  );
  const homeAr = await call("/", { headers: { Cookie: "nuv_lang=ar" } });
  check(
    "Home (ar cookie): RTL + Arabic brand",
    homeAr.text.includes('dir="rtl"') && homeAr.text.includes("نوف لزراعة الشعر"),
  );
  check("Home: language switch in both languages", home.text.includes("عربي") && homeAr.text.includes(">EN<"));
  check("Home: hair journey and page index present", home.text.includes('id="top"') && home.text.includes("clinic-night") && ["/hair-types", "/techniques", "/results", "/calculator", "/about", "/assessment", "/faq"].every((href) => home.text.includes(`href="${href}"`)));
  const pages = {};
  for (const [name, mark] of [["hair-types", 'id="hair-types"'], ["techniques", 'id="techniques"'], ["results", 'id="results"'], ["calculator", 'id="calculator"'], ["about", 'id="team"'], ["faq", 'id="faq"']]) {
    pages[name] = await call(`/${name}`);
    check(`GET /${name} → 200 with its section`, pages[name].res.status === 200 && pages[name].text.includes(mark), pages[name].res.status);
  }
  const types = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare", "women"];
  const typePages = await Promise.all(types.map((type) => call(`/hair-types/${type}`)));
  check("GET /hair-types/[type] → 200 for all eight", typePages.every((page) => page.res.status === 200));
  check("GET /hair-types/unknown → designed 404", (await call("/hair-types/unknown")).text.includes("This page is not here."));
  const models = await Promise.all(["bald", "hair", "woman"].map((name) => fetch(`${BASE}/models/head-${name}.glb`)));
  check("3D head models → 200", models.every((file) => file.status === 200));
  const care = await call("/care");
  const form = await call("/assessment?case=repair");
  check("GET /care and /assessment → 200", care.res.status === 200 && care.text.includes('id="track"') && form.res.status === 200 && form.text.includes('name="phone"'));
  const lost = await call("/no-such-page");
  check("Unknown page → designed 404", lost.res.status === 404 && lost.text.includes("This page is not here."));
  check("Home: real photos in place", home.text.includes("pexels-photo-") && ["21810006", "27138343", "38068749"].every((id) => pages.techniques.text.includes(`pexels-photo-${id}`)));
  check("Results: before/after photo credited", pages.results.text.includes("Akaciamedical") && pages.results.text.includes("CC BY-SA 4.0"));
  check("Techniques: package data from DB", pages.techniques.text.includes("DHI Sapphire") && pages.techniques.text.includes("FUE Micro") && pages.techniques.text.includes("PRP Boost"));
  const img = await fetch(`${BASE}/images/hero-portrait.png`);
  check("GET /images/hero-portrait.png → 200 image", img.status === 200 && (img.headers.get("content-type") ?? "").startsWith("image/"));

  /* ------------------------------ Admin entry (no password) ------------------------------ */
  const admin = await call("/admin");
  check("GET /admin without a password → 200 workspace", admin.res.status === 200, admin.res.status);
  check(
    "Admin default (no cookie): LTR English dashboard",
    admin.text.includes('lang="en"') && admin.text.includes('dir="ltr"') && admin.text.includes("Workspace"),
  );
  const adminArText = await (await fetch(`${BASE}/admin`, { headers: { Cookie: "nuv_lang=ar" } })).text();
  check(
    "Admin (ar cookie): RTL Arabic dashboard",
    adminArText.includes('dir="rtl"') && adminArText.includes("لوحة العيادة"),
  );
  const loginRedirect = await call("/admin/login", { redirect: "manual" });
  check(
    "GET /admin/login → redirects to /admin",
    loginRedirect.res.status >= 300 && loginRedirect.res.status < 400 && (loginRedirect.res.headers.get("location") ?? "").includes("/admin"),
    `${loginRedirect.res.status} ${loginRedirect.res.headers.get("location")}`,
  );

  // Admin data APIs are open by design in this build (no session cookie needed).
  const openPatients = await call("/api/patients");
  check("GET /api/patients without a session → 200", openPatients.res.status === 200, openPatients.res.status);
  const tools = await call("/api/workspace");
  check("GET /api/workspace → doctor tools with demo rows", tools.res.status === 200 && tools.body?.operation?.length > 0 && tools.body?.stock?.length > 0, tools.res.status);
  const item = tools.body?.stock?.[0];
  const moved = await call("/api/workspace", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item?.id, delta: 1 }) });
  check("PATCH /api/workspace delta → quantity + 1", moved.body?.data?.quantity === item?.data.quantity + 1, moved.res.status);
  await call("/api/workspace", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item?.id, delta: -1 }) });
  const badOp = await call("/api/workspace", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: tools.body?.operation?.[0]?.id, data: { singles: -5 } }) });
  check("PATCH /api/workspace rejects a negative count → 422", badOp.res.status === 422, badOp.res.status);
  check("GET /api/workspace → leads, payments and photo records", ["lead", "account", "photos"].every((kind) => tools.body?.[kind]?.length > 0));

  /* ------------------------- Photo assessment + leads ----------------------- */
  const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const pixel = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
  const request = { name: "اختبار التقييم", phone: "+966500009999", case_type: "repair", norwood: "NW4", hair_type: "crown", consent: true, angles: ["front", "top"], photos: [{ angle: "front", image: pixel }] };
  const noConsent = await call("/api/assessments", json("POST", { ...request, consent: false }));
  check("POST /api/assessments without consent → 422", noConsent.res.status === 422, noConsent.res.status);
  const notJpeg = await call("/api/assessments", json("POST", { ...request, photos: [{ angle: "front", image: "PHNjcmlwdD4=" }] }));
  check("POST /api/assessments with a non-JPEG → 422", notJpeg.res.status === 422, notJpeg.res.status);
  const sent = await call("/api/assessments", json("POST", request));
  check("POST /api/assessments → 201, the open demo keeps no photo", sent.res.status === 201 && sent.body?.photos_saved === 0, `${sent.res.status} ${JSON.stringify(sent.body)}`);
  const newLead = (await call("/api/workspace")).body?.lead?.find((row) => row.data.name === request.name);
  check("The request is a new lead with two angles", newLead?.data.stage === "new" && newLead?.data.source === "website" && newLead?.data.photos === 2 && newLead?.data.hair_type === "crown", JSON.stringify(newLead?.data));
  if (newLead) {
    const badStage = await call("/api/workspace", json("PATCH", { id: newLead.id, data: { stage: "maybe" } }));
    check("PATCH lead with an unknown stage → 422", badStage.res.status === 422, badStage.res.status);
    const removed = await call(`/api/workspace?id=${newLead.id}`, { method: "DELETE" });
    check("DELETE lead → 200", removed.res.status === 200, removed.res.status);
  }
  const patientForPhoto = openPatients.body?.[0]?.id;
  const photo = await call("/api/photos", json("POST", { patient_id: patientForPhoto, angle: "front", point: "before", image: pixel }));
  check("POST /api/photos without a password → 403", photo.res.status === 403, photo.res.status);
  const record = await call(`/admin/graft-record/${tools.body?.operation?.[0]?.id}`);
  check("GET /admin/graft-record/:id → 200", record.res.status === 200, record.res.status);

  const team = await call("/api/doctors");
  check("Demo doctors have portraits", Array.isArray(team.body) && team.body.filter((doc) => doc.avatar_url).length >= 4);
  const openInactive = await call("/api/packages?includeInactive=true");
  check("GET /api/packages?includeInactive without a session → 200", openInactive.res.status === 200 && Array.isArray(openInactive.body));
  const openPkgs = await call("/api/packages");
  check("GET /api/packages stays public", openPkgs.res.status === 200 && Array.isArray(openPkgs.body));
  const openAppts = await call("/api/appointments");
  check("GET /api/appointments without a session → 200", openAppts.res.status === 200, openAppts.res.status);

  /* ------------------------------ Diagnostics ------------------------------ */
  const health = await call("/api/health");
  check(
    "GET /api/health → staged report (ok/empty)",
    (health.res.status === 200 && ["ok", "empty"].includes(health.body?.status)) ||
      (health.res.status === 503 && ["not_configured", "unreachable", "schema_missing"].includes(health.body?.status)),
    `${health.res.status} ${health.body?.code}`,
  );
  check(
    "Health: four stages in order",
    Array.isArray(health.body?.stages) &&
      health.body.stages.length === 4 &&
      health.body.stages.map((stage) => stage.key).join(",") === "env,connect,schema,data",
    JSON.stringify(health.body?.stages),
  );
  check(
    "Health: names the env var and five tables",
    typeof health.body?.envVar === "string" && health.body.envVar.length > 0 && health.body?.tables?.length === 5,
    JSON.stringify({ envVar: health.body?.envVar, tables: health.body?.tables?.length }),
  );
  check(
    "Health: never exposes the connection string",
    !health.text.includes("postgresql://") && !health.text.includes("sslmode") && !health.text.includes("password@"),
  );

  const seedNoConfirm = await post("/api/admin/seed", {});
  check("POST /api/admin/seed without confirm → 400", seedNoConfirm.res.status === 400 && seedNoConfirm.body?.code === "SEED_NOT_CONFIRMED", seedNoConfirm.res.status);
  const seedTwice = await post("/api/admin/seed", { confirm: "SEED" });
  check(
    "POST /api/admin/seed is guarded when rows exist → 409",
    seedTwice.res.status === 409 && seedTwice.body?.code === "SEED_NOT_EMPTY",
    `${seedTwice.res.status} ${seedTwice.body?.code}`,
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
  check("GET /api/doctors → 4", docs.res.status === 200 && docs.body?.length === 4);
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
  check("POST booking (new patient) → 201 pending", createA.res.status === 201 && createA.body?.status === "pending" && !("patient_id" in createA.body) && !("patient_created" in createA.body), JSON.stringify(createA.body).slice(0, 200));
  const apptA = createA.body;
  if (apptA?.id) created.appointmentIds.push(apptA.id);
  const tamper = await post("/api/bookings", {
    patient: { full_name: "اسم منتحل", phone: PHONE_A, norwood_stage: "NW1", allergies: "حساسية مزيفة" },
    doctor_id: primaryDoctor.id, package_id: dhiPkg.id, selected_zones: ["hairline"], estimated_min_grafts: 600, estimated_max_grafts: 900,
    appointment_date: testDate, time_slot: "13:30", booking_source: "website",
  });
  if (tamper.body?.id) created.appointmentIds.push(tamper.body.id);
  const fileA = (await call(`/api/patients?q=${encodeURIComponent(PHONE_A)}`)).body?.[0];
  check("Public booking with a known phone cannot change the medical file", tamper.res.status === 201 && fileA?.full_name === "اختبار آلي أ" && fileA?.allergies === "لا يوجد" && fileA?.norwood_stage === "NW4", JSON.stringify(fileA));
  const byId = await post("/api/bookings", {
    patient_id: fileA?.id, doctor_id: primaryDoctor.id, package_id: dhiPkg.id, selected_zones: ["hairline"], estimated_min_grafts: 600, estimated_max_grafts: 900,
    appointment_date: testDate, time_slot: "16:30",
  });
  check("Public booking by patient_id → 422", byId.res.status === 422, byId.res.status);
  const headers = (await call("/")).res.headers;
  check("Security headers present", (headers.get("content-security-policy") ?? "").includes("frame-ancestors") && headers.get("x-content-type-options") === "nosniff");
  check("Health hides the database host", (await call("/api/health")).body?.target === null);
  const track = await post("/api/track", { reference: apptA?.id, phone: PHONE_A });
  check(
    "Track: reference + phone → status without personal data",
    track.res.status === 200 && track.body?.status === "pending" && !("phone" in track.body) && !("patient_name" in track.body),
    JSON.stringify(track.body),
  );
  const trackWrong = await post("/api/track", { reference: apptA?.id, phone: PHONE_B });
  check("Track: wrong phone → 404", trackWrong.res.status === 404, trackWrong.res.status);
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
    await (await fetch(`${BASE}/api/export/appointments?month=${testMonth}`, { headers: { Cookie: demoCookie } })).arrayBuffer(),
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
  const patientId = fileA?.id;
  const consent = await post("/api/consents", { patient_id: patientId, appointment_id: null, doc_type: "pre_op_instructions" });
  check("POST /api/consents → 201", consent.res.status === 201 && consent.body?.doc_type === "pre_op_instructions", JSON.stringify(consent.body).slice(0, 200));
  const consentId = consent.body?.id;
  if (consentId) created.consentIds.push(consentId);

  const printPage = await call(`/admin/documents/${consentId}`);
  check("GET /admin/documents/[id] → 200 printable", printPage.res.status === 200 && printPage.text.includes("Pre-operative Instructions") && printPage.text.includes("اختبار آلي أ") && printPage.text.includes("print-sheet"));
  const sign = await post("/api/consents", { id: consentId, patient_id: patientId, appointment_id: null, doc_type: "pre_op_instructions", file_url: "/files/signed.pdf", signed_at: new Date().toISOString() });
  check("POST /api/consents (update) signs document", sign.res.status === 200 && !!sign.body?.signed_at && sign.body?.file_url === "/files/signed.pdf");
  const signedPage = await call(`/admin/documents/${consentId}`);
  check("Signed document shows signature status", signedPage.text.includes("Signed"));
  const missing = await call("/admin/documents/00000000-0000-0000-0000-000000000000");
  check("Unknown document → not-found view", missing.res.status === 200 && missing.text.includes("Document not found"));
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

  const prpAppt = await post("/api/appointments", {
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
  /* ------------------------- Demo sandbox: nothing real changes ------------------------- */
  const mine = await call("/api/patients?limit=500");
  const theirs = await call("/api/patients?limit=500", { stranger: true });
  check("Visitor sees their own test patients", mine.body?.some((row) => row.phone === PHONE_A));
  check("Another visitor sees the original data", theirs.body?.length > 0 && !theirs.body.some((row) => [PHONE_A, PHONE_B].includes(row.phone)));
  const real = await pool.query("SELECT (SELECT COUNT(*) FROM public.patients WHERE phone = ANY($1::text[]))::int AS p, (SELECT COUNT(*) FROM public.doctors WHERE license_number = 'SMOKE-TEST-0001')::int AS d", [[PHONE_A, PHONE_B]]).catch(() => null);
  if (real) check("The real tables were not touched", real.rows[0].p === 0 && real.rows[0].d === 0);
  const originalDoctors = JSON.stringify((await call("/api/doctors", { stranger: true })).body);
  for (const doc of JSON.parse(originalDoctors)) await patch("/api/doctors", { id: doc.id, full_name: "تخريب", is_active: false });
  check("Renaming every doctor changes only this visitor's copy", JSON.stringify((await call("/api/doctors", { stranger: true })).body) === originalDoctors && !(await call("/api/doctors")).body?.some((doc) => JSON.parse(originalDoctors).some((item) => item.id === doc.id)));
  await post("/api/workspace", { reset: true });
  const restored = await call("/api/patients?limit=500");
  check("Ending the demo brings the original data back", JSON.stringify(restored.body) === JSON.stringify(theirs.body) && JSON.stringify((await call("/api/doctors")).body) === originalDoctors);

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
