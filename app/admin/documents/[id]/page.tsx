import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { PrintButton } from "@/components/admin/PrintButton";
import { requireAdminPage } from "@/lib/auth";
import { getDocumentBundle } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import { DIR, getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "NUV — Medical Document",
  robots: { index: false, follow: false },
};

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-black/10 py-2.5 last:border-b-0">
      <dt className="text-[11px] leading-5 text-[#5c5a55]">{label}</dt>
      <dd className="mt-0.5 text-sm leading-6 text-[#141413]">{children}</dd>
    </div>
  );
}

function SignatureLine({ label, dateLabel }: { label: string; dateLabel: string }) {
  return (
    <div>
      <div className="h-14 border-b border-[#141413]/50" />
      <div className="mt-2 flex items-baseline justify-between gap-4 text-xs text-[#5c5a55]">
        <span>{label}</span>
        <span>
          {dateLabel} / ____ / ____
        </span>
      </div>
    </div>
  );
}

/**
 * Printable A4 view of a consent form, pre-op checklist, post-op plan or
 * doctor report. Uses explicit light colours so printing works in any theme.
 */
export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminPage(`/admin/documents/${id}`);
  const lang = await getLang();
  const d = getDictionary(lang);
  const t = d.admin.docPage;
  const bundle = await getDocumentBundle(decodeURIComponent(id));

  if (!bundle) {
    return (
      <div dir={DIR[lang]} className="flex min-h-dvh items-center justify-center bg-canvas px-6">
        <div className="w-full max-w-md border border-line bg-surface p-8 text-center">
          <CircleAlert size={28} strokeWidth={1.4} className="mx-auto text-muted" />
          <h1 className="mt-5 text-xl font-medium">{t.notFoundTitle}</h1>
          <p className="mt-2 text-sm leading-7 text-muted">{t.notFoundBody}</p>
          <Link href="/admin" className="btn btn-primary mt-6">
            {t.back}
          </Link>
        </div>
      </div>
    );
  }

  const { document: doc, patient, appointment, doctor } = bundle;
  const BackIcon = lang === "ar" ? ArrowRight : ArrowLeft;
  const none = t.none;

  const docTitle =
    doc.doc_type === "consent_form"
      ? t.consent.title
      : doc.doc_type === "pre_op_instructions"
        ? t.preOp.title
        : doc.doc_type === "post_op_plan"
          ? t.postOp.title
          : t.report.title;

  const shortRef = doc.id.slice(0, 8).toUpperCase();
  const zonesText =
    appointment && appointment.selected_zones.length > 0
      ? appointment.selected_zones.map((zone) => d.admin.zones[zone] ?? zone).join(" · ")
      : none;
  const graftsText = appointment
    ? appointment.estimated_max_grafts === 0 && appointment.estimated_min_grafts === 0
      ? none
      : `${formatNumber(appointment.estimated_min_grafts)} – ${formatNumber(appointment.estimated_max_grafts)}`
    : none;
  const doctorLine = doctor ? `${doctor.full_name} — ${doctor.specialty}` : none;

  const signatures = (
    <div className="mt-12 grid gap-10 sm:grid-cols-2">
      <SignatureLine label={t.signaturePatient} dateLabel={t.signatureDate} />
      <SignatureLine label={t.signatureDoctor} dateLabel={t.signatureDate} />
    </div>
  );

  return (
    <div dir={DIR[lang]} className="min-h-dvh bg-canvas pb-16 print:bg-white print:pb-0">
      {/* Screen-only toolbar */}
      <div className="no-print shell flex flex-wrap items-center justify-between gap-3 py-5">
        <Link href="/admin" className="link-line text-sm text-muted hover:text-ink">
          <BackIcon size={15} strokeWidth={1.6} />
          {t.back}
        </Link>
        <div className="flex items-center gap-3">
          <span className="label-en hidden text-muted sm:inline">A4 · READY TO PRINT</span>
          <PrintButton label={t.print} />
        </div>
      </div>

      {/* A4 sheet */}
      <article className="print-sheet mx-auto w-full max-w-[210mm] border border-line bg-white p-7 text-[#141413] shadow-sm sm:p-12 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        {/* Letterhead */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#141413] pb-5">
          <div>
            <span className="font-en block text-4xl font-semibold leading-none tracking-[-0.05em]">NUV</span>
            <span className="mt-2 block text-sm font-medium">{d.brand.full}</span>
            <span className="label-en mt-1 block text-[#5c5a55]">{d.brand.tagline}</span>
          </div>
          <div className="text-end text-[11px] leading-5 text-[#5c5a55]">
            <span className="font-en block" dir="ltr">
              REF — NUV-{shortRef}
            </span>
            <span className="block">
              {t.issued}: {formatDate(doc.created_at, lang)}
            </span>
            <span className="block">
              {t.status}:{" "}
              {doc.signed_at
                ? `${d.admin.documents.signed} · ${formatDate(doc.signed_at, lang)}`
                : d.admin.documents.unsigned}
            </span>
          </div>
        </header>

        {/* Title */}
        <div className="mt-7">
          <span className="label-en text-[#5c5a55]">
            {d.admin.docTypes[doc.doc_type]} / <Ltr>{doc.doc_type}</Ltr>
          </span>
          <h1 className="mt-2 text-2xl font-medium leading-snug tracking-tight sm:text-3xl">{docTitle}</h1>
        </div>

        {/* Patient + doctor + appointment */}
        <div className="mt-6 grid gap-x-10 border-y border-black/15 py-1.5 sm:grid-cols-2">
          <dl>
            <InfoItem label={t.patient}>{patient.full_name}</InfoItem>
            <InfoItem label={t.phone}>
              <span className="font-en" dir="ltr">
                {patient.phone}
              </span>
            </InfoItem>
            <InfoItem label={t.age}>{patient.age ?? none}</InfoItem>
            <InfoItem label={t.norwood}>
              <span className="font-en">{patient.norwood_stage}</span>
            </InfoItem>
            <InfoItem label={t.donor}>{patient.donor_density ?? none}</InfoItem>
            <InfoItem label={t.allergies}>{patient.allergies ?? none}</InfoItem>
            <InfoItem label={t.conditions}>{patient.chronic_conditions ?? none}</InfoItem>
          </dl>
          <dl>
            <InfoItem label={t.doctor}>{doctorLine}</InfoItem>
            <InfoItem label={t.license}>
              <span className="font-en" dir="ltr">
                {doctor?.license_number ?? none}
              </span>
            </InfoItem>
            <InfoItem label={t.appointment}>
              {appointment ? `${formatDate(appointment.appointment_date, lang)} — ${appointment.time_slot}` : none}
            </InfoItem>
            <InfoItem label={t.package}>
              {appointment ? <span className="font-en">{appointment.package_name}</span> : none}
            </InfoItem>
            <InfoItem label={t.zones}>{zonesText}</InfoItem>
            <InfoItem label={t.grafts}>
              <span className="font-en">
                <Ltr>{graftsText}</Ltr>
              </span>
            </InfoItem>
            {patient.surgeon_notes ? <InfoItem label={t.surgeonNotes}>{patient.surgeon_notes}</InfoItem> : null}
          </dl>
        </div>

        {/* Document body */}
        <section className="mt-7">
          {doc.doc_type === "consent_form" ? (
            <>
              <p className="text-sm leading-8">{t.consent.intro}</p>
              <ol className="mt-5">
                {t.consent.clauses.map((clause, index) => (
                  <li key={clause.title} className="flex gap-4 border-t border-black/10 py-4">
                    <span className="font-en w-6 shrink-0 pt-0.5 text-xs text-[#5c5a55]" dir="ltr">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h2 className="text-sm font-medium">{clause.title}</h2>
                      <p className="mt-1.5 text-sm leading-7 text-[#3a3835]">{clause.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-black/10 pt-4 text-sm font-medium">{t.consent.acknowledge}</p>
              {signatures}
            </>
          ) : null}

          {doc.doc_type === "pre_op_instructions" ? (
            <>
              <p className="text-sm leading-8">{t.preOp.intro}</p>
              <ul className="mt-5">
                {t.preOp.items.map((item, index) => (
                  <li key={item} className="flex items-start gap-3.5 border-t border-black/10 py-3.5 text-sm leading-7">
                    <span className="mt-1.5 block h-3.5 w-3.5 shrink-0 border border-[#141413]" aria-hidden />
                    <span className="font-en w-5 shrink-0 pt-0.5 text-xs text-[#5c5a55]" dir="ltr">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {signatures}
            </>
          ) : null}

          {doc.doc_type === "post_op_plan" ? (
            <>
              <p className="text-sm leading-8">{t.postOp.intro}</p>
              <ol className="mt-5">
                {t.postOp.items.map((item) => (
                  <li key={item.when} className="grid gap-1 border-t border-black/10 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                    <span className="text-sm font-medium">{item.when}</span>
                    <span className="text-sm leading-7 text-[#3a3835]">{item.text}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 flex items-start gap-3 border border-[#141413] p-4 text-sm leading-7">
                <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-[#141413] text-[10px] font-bold leading-none text-white" aria-hidden>
                  !
                </span>
                <span>{t.postOp.warning}</span>
              </p>
              {signatures}
            </>
          ) : null}

          {doc.doc_type === "doctor_report" ? (
            <>
              <p className="text-sm leading-8">{t.report.intro}</p>

              <div className="mt-6">
                <h2 className="label-en text-[#5c5a55]">01 — {t.report.findings}</h2>
                <dl className="mt-2 grid gap-x-10 border-y border-black/15 py-1.5 sm:grid-cols-2">
                  <div>
                    <InfoItem label={t.norwood}>
                      <span className="font-en">{patient.norwood_stage}</span>
                    </InfoItem>
                    <InfoItem label={t.donor}>{patient.donor_density ?? none}</InfoItem>
                    <InfoItem label={t.allergies}>{patient.allergies ?? none}</InfoItem>
                  </div>
                  <div>
                    <InfoItem label={t.conditions}>{patient.chronic_conditions ?? none}</InfoItem>
                    <InfoItem label={t.phone}>
                      <span className="font-en" dir="ltr">
                        {patient.phone}
                      </span>
                    </InfoItem>
                    <InfoItem label={t.age}>{patient.age ?? none}</InfoItem>
                  </div>
                </dl>
              </div>

              <div className="mt-6">
                <h2 className="label-en text-[#5c5a55]">02 — {t.report.plan}</h2>
                <dl className="mt-2 grid gap-x-10 border-y border-black/15 py-1.5 sm:grid-cols-2">
                  <div>
                    <InfoItem label={t.package}>
                      {appointment ? <span className="font-en">{appointment.package_name}</span> : none}
                    </InfoItem>
                    <InfoItem label={t.zones}>{zonesText}</InfoItem>
                  </div>
                  <div>
                    <InfoItem label={t.grafts}>
                      <span className="font-en">
                        <Ltr>{graftsText}</Ltr>
                      </span>
                    </InfoItem>
                    <InfoItem label={t.doctor}>{doctor?.full_name ?? none}</InfoItem>
                  </div>
                </dl>
                {patient.surgeon_notes ? <p className="mt-4 text-sm leading-8">{patient.surgeon_notes}</p> : null}
                {appointment?.notes ? (
                  <p className="mt-3 text-sm leading-8 text-[#3a3835]">{appointment.notes}</p>
                ) : null}
              </div>

              <div className="mt-6">
                <h2 className="label-en text-[#5c5a55]">03 — {t.report.followUp}</h2>
                <p className="mt-2 text-sm leading-8">{t.report.followUpText}</p>
                <p className="mt-1 text-xs leading-6 text-[#5c5a55]">{t.report.advances}</p>
              </div>

              <div className="mt-12 grid gap-10 sm:grid-cols-2">
                <SignatureLine label={t.signatureDoctor} dateLabel={t.signatureDate} />
                <SignatureLine label={t.signaturePatient} dateLabel={t.signatureDate} />
              </div>
            </>
          ) : null}
        </section>

        {/* Footer */}
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-black/15 pt-4 text-[11px] leading-5 text-[#5c5a55]">
          <span>{t.footerNote}</span>
          <span className="font-en" dir="ltr">
            NUV-{shortRef} · 1/1
          </span>
        </footer>
      </article>
    </div>
  );
}
