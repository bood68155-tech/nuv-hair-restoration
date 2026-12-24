"use client";

import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  Clock,
  LoaderCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { useBooking } from "@/components/BookingProvider";
import { Ltr } from "@/components/Ltr";
import { DateInput } from "@/components/DateInput";
import { formatDate, formatDuration, formatNumber, formatUsd } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import {
  NORWOOD_STAGES,
  SELECTABLE_ZONES,
  TIME_SLOTS,
  type BookingSource,
  type Doctor,
  type HairPackage,
  type HairPackage as HairPackageType,
  type NorwoodStage,
  type SelectableZone,
  type Technique,
} from "@/types/clinic";

interface SlotAlternative {
  appointment_date: string;
  time_slot: string;
}

interface AiDraft {
  status: "draft";
  requires_admin_approval: boolean;
  auto_confirmed: boolean;
  doctor_id: string | null;
  package_id: string;
  package_slug: string;
  package_name: string;
  technique: Technique;
  norwood_stage: NorwoodStage | null;
  selected_zones: SelectableZone[];
  estimated_min_grafts: number;
  estimated_max_grafts: number;
  estimated_min_cost_usd: number | null;
  estimated_max_cost_usd: number | null;
  appointment_date: string | null;
  time_slot: string | null;
  slot_available: boolean | null;
  alternative_slot: SlotAlternative | null;
}

interface AiResponse {
  answer: string;
  intent: string;
  language: Lang;
  requires_admin_approval: boolean;
  auto_confirmed: boolean;
  recommendation: {
    technique: Technique;
    package: HairPackage;
    doctor: { id: string; full_name: string; specialty: string; years_experience: number } | null;
  };
  draft: AiDraft;
}

interface PatientForm {
  full_name: string;
  phone: string;
  email: string;
  age: string;
  norwood_stage: string;
  allergies: string;
  conditions: string;
}

const EMPTY_FORM: PatientForm = {
  full_name: "",
  phone: "",
  email: "",
  age: "",
  norwood_stage: "",
  allergies: "",
  conditions: "",
};

const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const labelCls = "block text-sm font-medium";
const errorCls = "mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-danger";

function costRangeText(min: number | null, max: number | null): string {
  if (min === null) return "—";
  if (max === null || min === max) return formatUsd(min);
  return `${formatUsd(min)} – ${formatUsd(max)}`;
}

function SummaryRow({ label, value, ltr = false }: { label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className={`text-end font-medium ${ltr ? "font-en" : ""}`}>{ltr ? <Ltr>{value}</Ltr> : value}</dd>
    </div>
  );
}

export function BookingEngine({
  d,
  lang,
  packages,
  doctors,
  minDate,
}: {
  d: Dictionary;
  lang: Lang;
  packages: HairPackageType[];
  doctors: Doctor[];
  /** Today's date (YYYY-MM-DD) computed on the server so SSR and client agree. */
  minDate: string;
}) {
  const b = d.booking;
  const a = b.assistant;
  const Forward = lang === "ar" ? ArrowLeft : ArrowRight;
  const Backward = lang === "ar" ? ArrowRight : ArrowLeft;

  const {
    zones,
    norwoodStage,
    technique,
    packageSlug,
    estimate,
    slotRequest,
    toggleZone,
    selectPackage,
    setNorwoodStage,
    applyDraft: applyDraftToSelection,
    reset: resetBooking,
  } = useBooking();

  const [step, setStep] = useState<1 | 2>(1);
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [notes, setNotes] = useState("");
  const [form, setForm] = useState<PatientForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alternatives, setAlternatives] = useState<SlotAlternative[]>([]);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{
    id: string;
    date: string;
    slot: string;
    doctorName: string;
    packageName: string;
  } | null>(null);

  const [source, setSource] = useState<BookingSource>("website");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [aiError, setAiError] = useState("");
  const [assistant, setAssistant] = useState<AiResponse | null>(null);

  // Fill the form when the visitor takes the slot offered in the hero.
  const [appliedRequest, setAppliedRequest] = useState(slotRequest);
  if (slotRequest && slotRequest !== appliedRequest) {
    setAppliedRequest(slotRequest);
    setDoctorId(slotRequest.doctorId);
    setDate(slotRequest.date);
    setSlot(slotRequest.slot);
    setErrors({});
    setSuccess(null);
    setStep(1);
  }

  const sectionRef = useRef<HTMLElement>(null);

  // Effective package: explicit selection first, then the technique chosen in the calculator.
  const effectivePackage = useMemo(
    () =>
      packages.find((pkg) => pkg.slug === packageSlug) ??
      packages.find((pkg) => pkg.technique === technique) ??
      null,
    [packages, packageSlug, technique],
  );
  const activeTechnique: Technique = effectivePackage?.technique ?? technique;
  const isPrp = activeTechnique === "PRP Boost";
  const selectedDoctor = doctors.find((doc) => doc.id === doctorId) ?? null;

  // The patient's Norwood stage: an explicit choice first, otherwise the calculator selection.
  const patientNorwood = form.norwood_stage || norwoodStage || "";

  const zoneLabel = (zone: SelectableZone) => d.admin.zones[zone];

  function scrollToTop() {
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function validateStepOne(): boolean {
    const next: Record<string, string> = {};
    if (!doctorId) next.doctor = b.errors.doctor;
    if (!DATE_RE.test(date) || date < minDate) next.date = b.errors.date;
    if (!slot) next.time = b.errors.time;
    if (!effectivePackage) next.package = b.errors.package;
    if (zones.length === 0) next.zones = b.errors.zones;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goToStepTwo() {
    setSubmitError("");
    if (!validateStepOne()) return;
    setStep(2);
    scrollToTop();
  }

  function validateStepTwo(): Record<string, string> {
    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = b.errors.name;
    if (!PHONE_RE.test(form.phone.trim())) next.phone = b.errors.phone;
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) next.email = b.errors.email;
    if (form.age.trim()) {
      const age = Number(form.age);
      if (!Number.isInteger(age) || age < 16 || age > 100) next.age = b.errors.age;
    }
    if (!patientNorwood) next.norwood_stage = b.errors.norwood;
    return next;
  }

  const updateField =
    (key: keyof PatientForm) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setForm((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
      if (key === "norwood_stage" && value) setNorwoodStage(value as NorwoodStage);
    };

  async function submitBooking() {
    const nextErrors = validateStepTwo();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (!effectivePackage) {
      setStep(1);
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient: {
            full_name: form.full_name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim() || undefined,
            age: form.age.trim() ? Number(form.age) : undefined,
            norwood_stage: patientNorwood,
            allergies: form.allergies.trim() || undefined,
            chronic_conditions: form.conditions.trim() || undefined,
          },
          doctor_id: doctorId,
          package_id: effectivePackage.id,
          selected_zones: zones,
          estimated_min_grafts: estimate?.min_grafts ?? 0,
          estimated_max_grafts: estimate?.max_grafts ?? 0,
          appointment_date: date,
          time_slot: slot,
          booking_source: source,
          notes: notes.trim() || undefined,
        }),
      });

      const raw: unknown = await res.json().catch(() => ({}));
      const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

      if (res.status === 201) {
        setSuccess({
          id: String(data.id ?? ""),
          date,
          slot,
          doctorName: selectedDoctor?.full_name ?? "—",
          packageName: effectivePackage.name,
        });
        scrollToTop();
        return;
      }

      if (res.status === 409) {
        setAlternatives(Array.isArray(data.alternatives) ? (data.alternatives as SlotAlternative[]) : []);
        setSubmitError(b.errors.conflict);
        setStep(1);
        scrollToTop();
        return;
      }

      if (res.status === 422 && data.details && typeof data.details === "object") {
        const first = Object.values(data.details as Record<string, string[]>)[0]?.[0];
        setSubmitError(first ?? b.errors.generic);
      } else {
        setSubmitError(b.errors.generic);
      }
      scrollToTop();
    } catch {
      setSubmitError(b.errors.generic);
    } finally {
      setSubmitting(false);
    }
  }

  async function askAssistant() {
    const message = question.trim();
    if (message.length < 2 || asking) return;
    setAsking(true);
    setAiError("");
    try {
      const res = await fetch("/api/ai-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          locale: lang,
          norwood_stage: patientNorwood || undefined,
          zones: zones.length > 0 ? zones : undefined,
          technique: activeTechnique,
          doctor_id: doctorId || undefined,
          appointment_date: date || undefined,
          time_slot: slot || undefined,
        }),
      });
      const raw: unknown = await res.json().catch(() => ({}));
      const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      if (!res.ok) {
        setAiError(typeof data.error === "string" ? data.error : a.error);
        return;
      }
      setAssistant(data as unknown as AiResponse);
    } catch {
      setAiError(a.error);
    } finally {
      setAsking(false);
    }
  }

  /** Copy the AI draft into the booking form. It stays unconfirmed until the patient submits. */
  function applyDraft() {
    if (!assistant) return;
    const draft = assistant.draft;
    if (draft.doctor_id && doctors.some((doc) => doc.id === draft.doctor_id)) setDoctorId(draft.doctor_id);
    selectPackage(draft.package_slug, draft.technique);
    applyDraftToSelection({ zones: draft.selected_zones, norwoodStage: draft.norwood_stage });
    if (draft.norwood_stage) {
      setForm((prev) => ({ ...prev, norwood_stage: draft.norwood_stage as string }));
    }
    if (draft.appointment_date && draft.time_slot) {
      if (draft.slot_available === false) {
        if (draft.alternative_slot) {
          setDate(draft.alternative_slot.appointment_date);
          setSlot(draft.alternative_slot.time_slot);
        }
      } else if (draft.slot_available === true) {
        setDate(draft.appointment_date);
        setSlot(draft.time_slot);
      }
    }
    setSource("ai_assistant");
    setAlternatives([]);
    setErrors({});
    setSubmitError("");
  }

  function bookAnother() {
    setSuccess(null);
    setStep(1);
    setDoctorId("");
    setDate("");
    setSlot("");
    setNotes("");
    setForm(EMPTY_FORM);
    setErrors({});
    setAlternatives([]);
    setSubmitError("");
    setSource("website");
    setQuestion("");
    setAssistant(null);
    setAiError("");
    resetBooking();
    scrollToTop();
  }

  const stepDone = step === 2;
  const totalEstimateText = estimate ? costRangeText(estimate.min_cost_usd, estimate.max_cost_usd) : "—";

  return (
    <section id="book" ref={sectionRef} aria-labelledby="booking-title">
      <div className="p-4 sm:p-7">
        <h2 id="booking-title" className="display-title max-w-2xl">
          {b.title}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted">{b.lead}</p>

        <div className="mt-6 grid gap-px overflow-hidden rounded-[6px] border border-line bg-line lg:grid-cols-12">
          {/* ------------------------------ Main panel ------------------------------ */}
          <div className={`bg-surface p-6 sm:p-9 lg:p-12 ${success ? "lg:col-span-12" : "lg:col-span-7"}`}>
            {success ? (
              <div className="flex min-h-[28rem] flex-col justify-center py-4">
                <span className="flex h-12 w-12 items-center justify-center bg-ink text-canvas">
                  <CircleCheck size={24} strokeWidth={1.5} />
                </span>
                <h3 className="display-md mt-8">{b.successTitle}</h3>
                <p className="mt-5 max-w-lg text-base leading-8 text-muted">{b.successBody}</p>
                <dl className="mt-8 max-w-lg text-sm">
                  <SummaryRow label={b.summaryDoctor} value={success.doctorName} />
                  <SummaryRow label={b.summaryDate} value={formatDate(success.date, lang)} />
                  <SummaryRow label={b.summaryTime} value={success.slot} ltr />
                  <SummaryRow label={b.summaryPackage} value={success.packageName} ltr />
                  <div className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
                    <dt className="text-muted">{b.successRef}</dt>
                    <dd className="font-en text-xs font-medium" dir="ltr">
                      {success.id}
                    </dd>
                  </div>
                </dl>
                <div className="mt-8">
                  <button type="button" className="btn btn-outline" onClick={bookAnother}>
                    {b.successAgain}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Stepper */}
                <ol className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  {b.steps.map((label, index) => {
                    const n = index + 1;
                    const state = step === n ? "current" : stepDone && n < step ? "done" : "todo";
                    return (
                      <li key={label} className="flex items-center gap-3">
                        <span
                          className={`font-en flex h-7 w-7 items-center justify-center border text-xs ${
                            state === "current"
                              ? "border-ink bg-ink text-canvas"
                              : state === "done"
                                ? "border-ink"
                                : "border-line text-muted"
                          }`}
                        >
                          {state === "done" ? <Check size={13} strokeWidth={2} /> : n}
                        </span>
                        <span className={`text-sm ${state === "current" ? "font-medium" : "text-muted"}`}>{label}</span>
                        {index < b.steps.length - 1 ? <span className="mx-1 h-px w-10 bg-line" aria-hidden /> : null}
                      </li>
                    );
                  })}
                  <li className="label-en ms-auto text-muted">
                    {b.stepOf} {step} {b.of} 2
                  </li>
                </ol>

                {submitError ? (
                  <div
                    role="alert"
                    className="mt-7 flex items-start gap-2.5 border border-danger/40 bg-danger/5 p-4 text-sm leading-6 text-danger"
                  >
                    <CircleAlert size={16} strokeWidth={1.6} className="mt-1 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                {step === 1 ? (
                  /* ------------------------------ STEP 1: appointment ------------------------------ */
                  <div className="mt-9 space-y-8">
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <label htmlFor="bk-doctor" className={labelCls}>
                          {b.doctor}
                        </label>
                        <select
                          id="bk-doctor"
                          className={`field mt-2 ${errors.doctor ? "field-error" : ""}`}
                          value={doctorId}
                          onChange={(event) => {
                            setDoctorId(event.target.value);
                            setErrors((prev) => ({ ...prev, doctor: "" }));
                          }}
                        >
                          <option value="">{b.doctorPlaceholder}</option>
                          {doctors.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.full_name} — {doc.specialty}
                            </option>
                          ))}
                        </select>
                        {selectedDoctor ? (
                          <p className="mt-2 text-xs text-muted">
                            {selectedDoctor.specialty} · {selectedDoctor.years_experience} {b.doctorMeta}
                          </p>
                        ) : null}
                        {doctors.length === 0 ? <p className="mt-2 text-xs text-muted">{b.noDoctors}</p> : null}
                        {errors.doctor ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.doctor}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-date" className={labelCls}>
                          {b.date}
                        </label>
                        <DateInput
                          id="bk-date"
                          type="date"
                          className={`field mt-2 ${errors.date ? "field-error" : ""}`}
                          value={date}
                          min={minDate}
                          onChange={(event) => {
                            setDate(event.target.value);
                            setAlternatives([]);
                            setErrors((prev) => ({ ...prev, date: "", time: "" }));
                          }}
                        />
                        {errors.date ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.date}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div>
                      <span className={labelCls}>{b.time}</span>
                      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-7">
                        {TIME_SLOTS.map((item) => {
                          const active = slot === item;
                          return (
                            <button
                              key={item}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setSlot(item);
                                setAlternatives([]);
                                setSubmitError("");
                                setErrors((prev) => ({ ...prev, time: "" }));
                              }}
                              className={`font-en border py-2.5 text-center text-sm transition-colors duration-200 ${
                                active
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line bg-surface hover:border-line-strong"
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                      {errors.time ? (
                        <p className={errorCls}>
                          <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                          {errors.time}
                        </p>
                      ) : null}

                      {alternatives.length > 0 ? (
                        <div className="mt-3 border border-line bg-canvas p-3.5">
                          <p className="text-xs leading-6 text-muted">{b.errors.conflict}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {alternatives.map((alt) => (
                              <button
                                key={`${alt.appointment_date}-${alt.time_slot}`}
                                type="button"
                                className="chip border-line-strong transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
                                onClick={() => {
                                  setDate(alt.appointment_date);
                                  setSlot(alt.time_slot);
                                  setAlternatives([]);
                                  setSubmitError("");
                                  setErrors((prev) => ({ ...prev, date: "", time: "" }));
                                }}
                              >
                                <CalendarDays size={12} strokeWidth={1.6} />
                                <span className="font-en">{alt.appointment_date}</span>
                                <span className="font-en">{alt.time_slot}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="bk-package" className={labelCls}>
                        {b.package}
                      </label>
                      <select
                        id="bk-package"
                        className={`field mt-2 ${errors.package ? "field-error" : ""}`}
                        value={effectivePackage?.slug ?? ""}
                        onChange={(event) => {
                          const pkg = packages.find((item) => item.slug === event.target.value);
                          if (pkg) {
                            selectPackage(pkg.slug, pkg.technique);
                            setErrors((prev) => ({ ...prev, package: "", zones: "" }));
                          }
                        }}
                      >
                        <option value="">{b.package}</option>
                        {packages.map((pkg) => (
                          <option key={pkg.id} value={pkg.slug}>
                            {pkg.name} — {formatUsd(pkg.price_usd)}
                          </option>
                        ))}
                      </select>
                      {effectivePackage ? (
                        <p className="mt-2 text-xs text-muted">
                          {b.packageDuration}: {formatDuration(effectivePackage.duration_label, lang)}
                          {packageSlug === null ? ` · ${b.autoFromEstimate}` : ""}
                        </p>
                      ) : null}
                      {errors.package ? (
                        <p className={errorCls}>
                          <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                          {errors.package}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className={labelCls}>{b.zones}</span>
                        <span className="text-xs text-muted">{b.zonesHint}</span>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        {SELECTABLE_ZONES.map((zone) => {
                          const active = zones.includes(zone);
                          return (
                            <button
                              key={zone}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                toggleZone(zone);
                                setErrors((prev) => ({ ...prev, zones: "" }));
                              }}
                              className={`flex items-center justify-between gap-2 border px-3.5 py-3 text-start text-sm transition-colors duration-200 ${
                                active
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line bg-surface hover:border-line-strong"
                              }`}
                            >
                              <span>{d.calculator.zones[zone]}</span>
                              {active ? (
                                <Check size={14} strokeWidth={2} />
                              ) : (
                                <Plus size={14} strokeWidth={1.5} className="opacity-50" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {errors.zones ? (
                        <p className={errorCls}>
                          <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                          {errors.zones}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="bk-notes" className={labelCls}>
                        {b.notes}
                      </label>
                      <textarea
                        id="bk-notes"
                        className="field mt-2"
                        rows={3}
                        placeholder={b.notesPlaceholder}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7">
                      <p className="max-w-xs text-xs leading-6 text-muted">{b.confirmNote}</p>
                      <button type="button" className="btn btn-primary" onClick={goToStepTwo}>
                        {b.next}
                        <Forward size={16} strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ------------------------------ STEP 2: patient details + AI ------------------------------ */
                  <div className="mt-8">
                    <button
                      type="button"
                      onClick={() => {
                        setStep(1);
                        setSubmitError("");
                      }}
                      className="btn btn-ghost btn-sm -ms-2 text-muted hover:text-ink"
                    >
                      <Backward size={15} strokeWidth={1.6} />
                      {b.back}
                    </button>

                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="bk-name" className={labelCls}>
                          {b.name}
                        </label>
                        <input
                          id="bk-name"
                          className={`field mt-2 ${errors.full_name ? "field-error" : ""}`}
                          value={form.full_name}
                          onChange={updateField("full_name")}
                          placeholder={b.namePlaceholder}
                          autoComplete="name"
                        />
                        {errors.full_name ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.full_name}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-phone" className={labelCls}>
                          {b.phone}
                        </label>
                        <input
                          id="bk-phone"
                          type="tel"
                          dir="ltr"
                          className={`field mt-2 text-start ${errors.phone ? "field-error" : ""}`}
                          value={form.phone}
                          onChange={updateField("phone")}
                          placeholder={b.phonePlaceholder}
                          autoComplete="tel"
                        />
                        {errors.phone ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.phone}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-email" className={labelCls}>
                          {b.email}
                        </label>
                        <input
                          id="bk-email"
                          type="email"
                          dir="ltr"
                          className={`field mt-2 text-start ${errors.email ? "field-error" : ""}`}
                          value={form.email}
                          onChange={updateField("email")}
                          placeholder={b.emailPlaceholder}
                          autoComplete="email"
                        />
                        {errors.email ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.email}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-age" className={labelCls}>
                          {b.age}
                        </label>
                        <input
                          id="bk-age"
                          type="number"
                          inputMode="numeric"
                          min={16}
                          max={100}
                          className={`field mt-2 ${errors.age ? "field-error" : ""}`}
                          value={form.age}
                          onChange={updateField("age")}
                          placeholder={b.agePlaceholder}
                        />
                        {errors.age ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.age}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-norwood" className={labelCls}>
                          {b.norwood}
                        </label>
                        <select
                          id="bk-norwood"
                          className={`field mt-2 ${errors.norwood_stage ? "field-error" : ""}`}
                          value={patientNorwood}
                          onChange={updateField("norwood_stage")}
                        >
                          <option value="">{b.norwood}</option>
                          {NORWOOD_STAGES.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                        </select>
                        {errors.norwood_stage ? (
                          <p className={errorCls}>
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {errors.norwood_stage}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="bk-allergies" className={labelCls}>
                          {b.allergies}
                        </label>
                        <input
                          id="bk-allergies"
                          className="field mt-2"
                          value={form.allergies}
                          onChange={updateField("allergies")}
                          placeholder={b.allergiesPlaceholder}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="bk-conditions" className={labelCls}>
                          {b.conditions}
                        </label>
                        <input
                          id="bk-conditions"
                          className="field mt-2"
                          value={form.conditions}
                          onChange={updateField("conditions")}
                          placeholder={b.conditionsPlaceholder}
                        />
                      </div>
                    </div>

                    {/* Smart assistant */}
                    <div className="mt-9 border border-line bg-canvas">
                      <div className="flex items-start gap-3 border-b border-line p-5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-ink">
                          <Sparkles size={16} strokeWidth={1.5} />
                        </span>
                        <div>
                          <h3 className="text-base font-medium">{a.title}</h3>
                          <p className="mt-1 text-xs leading-6 text-muted">{a.subtitle}</p>
                        </div>
                      </div>

                      <div className="p-5">
                        <label htmlFor="bk-ai" className="sr-only">
                          {a.title}
                        </label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <textarea
                            id="bk-ai"
                            rows={2}
                            className="field min-h-0 flex-1 resize-none"
                            placeholder={a.placeholder}
                            value={question}
                            onChange={(event) => setQuestion(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && !event.shiftKey) {
                                event.preventDefault();
                                void askAssistant();
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-outline sm:self-stretch"
                            onClick={() => void askAssistant()}
                            disabled={asking || question.trim().length < 2}
                          >
                            {asking ? (
                              <LoaderCircle size={16} className="animate-spin" />
                            ) : (
                              <Sparkles size={16} strokeWidth={1.5} />
                            )}
                            {asking ? a.asking : a.ask}
                          </button>
                        </div>

                        {aiError ? (
                          <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-danger">
                            <CircleAlert size={13} strokeWidth={1.6} className="mt-0.5 shrink-0" />
                            {aiError}
                          </p>
                        ) : null}

                        {assistant ? (
                          <div className="mt-5 border-t border-line pt-5">
                            <p className="text-sm leading-[2] text-ink/90">{assistant.answer}</p>

                            <div className="mt-5 border border-line bg-surface p-4 sm:p-5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="label-en text-muted">{a.draftTitle}</span>
                                <span className="chip chip-dot border-line-strong">
                                  <Sparkles size={11} strokeWidth={1.6} />
                                  {a.sourceTag}
                                </span>
                              </div>

                              <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                                <div>
                                  <dt className="text-xs text-muted">{a.suggestedPackage}</dt>
                                  <dd className="font-en mt-1 font-medium">
                                    {assistant.recommendation.package.name}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-muted">{b.doctor}</dt>
                                  <dd className="mt-1 font-medium">
                                    {assistant.recommendation.doctor?.full_name ?? "—"}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-muted">{a.rangeLabel}</dt>
                                  <dd className="mt-1 font-medium">
                                    {assistant.draft.technique === "PRP Boost" ? (
                                      "—"
                                    ) : (
                                      <>
                                        <Ltr className="font-en">
                                          {formatNumber(assistant.draft.estimated_min_grafts)} –{" "}
                                          {formatNumber(assistant.draft.estimated_max_grafts)}
                                        </Ltr>{" "}
                                        {d.calculator.graftsUnit}
                                      </>
                                    )}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-muted">{a.costLabel}</dt>
                                  <dd className="mt-1 font-medium">
                                    <Ltr className="font-en">
                                      {costRangeText(
                                        assistant.draft.estimated_min_cost_usd,
                                        assistant.draft.estimated_max_cost_usd,
                                      )}
                                    </Ltr>
                                  </dd>
                                </div>
                              </dl>

                              {assistant.draft.slot_available !== null ? (
                                <p
                                  className={`mt-4 flex items-start gap-2 border-t border-line pt-4 text-xs leading-6 ${
                                    assistant.draft.slot_available ? "text-success" : "text-warning"
                                  }`}
                                >
                                  {assistant.draft.slot_available ? (
                                    <CircleCheck size={14} strokeWidth={1.6} className="mt-1 shrink-0" />
                                  ) : (
                                    <CircleAlert size={14} strokeWidth={1.6} className="mt-1 shrink-0" />
                                  )}
                                  <span>
                                    {assistant.draft.slot_available ? a.slotAvailable : a.slotConflict}
                                    {!assistant.draft.slot_available && assistant.draft.alternative_slot ? (
                                      <>
                                        {" "}
                                        <button
                                          type="button"
                                          className="underline underline-offset-4"
                                          onClick={() => {
                                            if (!assistant.draft.alternative_slot) return;
                                            setDate(assistant.draft.alternative_slot.appointment_date);
                                            setSlot(assistant.draft.alternative_slot.time_slot);
                                            setAlternatives([]);
                                            setSubmitError("");
                                          }}
                                        >
                                          <span className="font-en">
                                            {assistant.draft.alternative_slot.appointment_date}
                                          </span>{" "}
                                          — <span className="font-en">{assistant.draft.alternative_slot.time_slot}</span>
                                        </button>
                                      </>
                                    ) : null}
                                  </span>
                                </p>
                              ) : null}

                              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                                <button type="button" className="btn btn-primary btn-sm" onClick={applyDraft}>
                                  {a.applyDraft}
                                  <Check size={14} strokeWidth={2} />
                                </button>
                                <p className="max-w-sm text-[11px] leading-5 text-muted">{a.draftNote}</p>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7">
                      <p className="max-w-sm text-xs leading-6 text-muted">{b.confirmNote}</p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void submitBooking()}
                        disabled={submitting}
                      >
                        {submitting ? (
                          <LoaderCircle size={16} className="animate-spin" />
                        ) : (
                          <Check size={16} strokeWidth={2} />
                        )}
                        {submitting ? b.submitting : b.submit}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ------------------------------ Summary aside ------------------------------ */}
          {!success ? (
            <aside className="bg-band p-6 sm:p-9 lg:col-span-5 lg:p-12">
              <div className="lg:sticky lg:top-28">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="label-en text-muted">{b.summaryTitle}</h3>
                  {source === "ai_assistant" ? (
                    <span className="chip chip-dot border-line-strong">
                      <Sparkles size={11} strokeWidth={1.6} />
                      {a.sourceTag}
                    </span>
                  ) : null}
                </div>

                <dl className="mt-5 text-sm">
                  <SummaryRow label={b.summaryDoctor} value={selectedDoctor?.full_name ?? "—"} />
                  <SummaryRow label={b.summaryDate} value={date ? formatDate(date, lang) : "—"} />
                  <SummaryRow label={b.summaryTime} value={slot || "—"} ltr />
                  <SummaryRow label={b.summaryPackage} value={effectivePackage?.name ?? "—"} ltr />
                  <SummaryRow
                    label={b.summaryZones}
                    value={zones.length > 0 ? zones.map(zoneLabel).join(lang === "ar" ? "، " : ", ") : "—"}
                  />
                  <SummaryRow
                    label={b.rangeLabel}
                    value={
                      estimate && !isPrp ? (
                        <>
                          <Ltr className="font-en">
                            {formatNumber(estimate.min_grafts)} – {formatNumber(estimate.max_grafts)}
                          </Ltr>{" "}
                          {d.calculator.graftsUnit}
                        </>
                      ) : (
                        "—"
                      )
                    }
                  />
                  <div className="flex items-baseline justify-between gap-4 border-t border-line py-4">
                    <dt className="shrink-0 text-muted">{b.costLabel}</dt>
                    <dd className="font-en text-end text-2xl font-medium tracking-tight">
                      <Ltr>{totalEstimateText}</Ltr>
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 flex items-start gap-2.5 border border-line bg-surface p-4 text-xs leading-6 text-muted">
                  <Clock size={14} strokeWidth={1.6} className="mt-1 shrink-0" />
                  <span>{b.confirmNote}</span>
                </p>

                {!estimate ? (
                  <p className="mt-4 text-xs leading-6 text-muted">{b.estimateEmpty}</p>
                ) : null}
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}
