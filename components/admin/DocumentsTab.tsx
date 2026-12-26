"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ExternalLink, FileText, LoaderCircle, Plus } from "lucide-react";
import {
  EmptyRow,
  EmptyState,
  FormField,
  Notice,
  TableWrap,
  Td,
  Th,
  readError,
  type NoticeState,
} from "@/components/admin/ui";
import { formatDate, formatNumber } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import type { Dictionary, Lang } from "@/lib/i18n";
import {
  DOC_TYPES,
  type AppointmentRow,
  type ConsentDocumentRow,
  type DocType,
  type Patient,
} from "@/types/clinic";

interface Props {
  d: Dictionary;
  lang: Lang;
  documents: ConsentDocumentRow[];
  patients: Patient[];
  appointments: AppointmentRow[];
  reload: () => Promise<void>;
}

interface DocForm {
  patientId: string;
  appointmentId: string;
  docType: DocType;
  fileUrl: string;
  signedDate: string;
}

const EMPTY_FORM: DocForm = {
  patientId: "",
  appointmentId: "",
  docType: "consent_form",
  fileUrl: "",
  signedDate: "",
};

/** Convert a date input value (YYYY-MM-DD) to an ISO timestamp at local noon. */
function dateToIso(value: string): string | null {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function DocumentsTab({ d, lang, documents, patients, appointments, reload }: Props) {
  const t = d.admin.documents;
  const c = d.admin.common;
  const f = t.form;

  const [form, setForm] = useState<DocForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);

  const patientAppointments = useMemo(
    () => appointments.filter((item) => item.patient_id === form.patientId),
    [appointments, form.patientId],
  );

  function update<K extends keyof DocForm>(key: K, value: DocForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function createDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (!form.patientId) {
      setNotice({ tone: "error", text: c.error });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: form.patientId,
          appointment_id: form.appointmentId || null,
          doc_type: form.docType,
          file_url: form.fileUrl.trim() || null,
          signed_at: dateToIso(form.signedDate),
        }),
      });
      if (res.status === 201) {
        setNotice({ tone: "success", text: t.savedOk });
        setForm(EMPTY_FORM);
        await reload();
      } else {
        setNotice({ tone: "error", text: await readError(res, c.error) });
      }
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setSaving(false);
    }
  }

  async function markSigned(doc: ConsentDocumentRow) {
    setBusyId(doc.id);
    setNotice(null);
    try {
      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: doc.id,
          patient_id: doc.patient_id,
          appointment_id: doc.appointment_id,
          doc_type: doc.doc_type,
          file_url: doc.file_url,
          signed_at: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: t.savedOk });
        await reload();
      } else {
        setNotice({ tone: "error", text: await readError(res, c.error) });
      }
    } catch {
      setNotice({ tone: "error", text: c.error });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Issue a document */}
      <form onSubmit={createDocument} className="border border-line bg-surface">
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-base font-medium">{t.addTitle}</h2>
          <p className="mt-1 text-xs leading-6 text-muted">{t.printHint}</p>
        </header>

        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
          <FormField label={f.patient} htmlFor="dc-patient">
            <select
              id="dc-patient"
              className="field"
              required
              value={form.patientId}
              onChange={(event) => setForm((prev) => ({ ...prev, patientId: event.target.value, appointmentId: "" }))}
            >
              <option value="">{f.patientPlaceholder}</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.full_name} — {patient.phone}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={f.appointment} htmlFor="dc-appointment">
            <select
              id="dc-appointment"
              className="field"
              value={form.appointmentId}
              disabled={!form.patientId || patientAppointments.length === 0}
              onChange={(event) => update("appointmentId", event.target.value)}
            >
              <option value="">{f.appointmentNone}</option>
              {patientAppointments.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatDate(item.appointment_date, lang)} — {item.time_slot} · {item.package_name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={f.doc_type} htmlFor="dc-type">
            <select
              id="dc-type"
              className="field"
              value={form.docType}
              onChange={(event) => update("docType", event.target.value as DocType)}
            >
              {DOC_TYPES.map((type) => (
                <option key={type} value={type}>
                  {d.admin.docTypes[type]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={f.file_url} htmlFor="dc-file">
            <input
              id="dc-file"
              dir="ltr"
              className="field text-start"
              value={form.fileUrl}
              onChange={(event) => update("fileUrl", event.target.value)}
              placeholder="/files/consent-signed.pdf"
            />
          </FormField>

          <FormField label={f.signed_at} htmlFor="dc-signed">
            <DateInput
              id="dc-signed"
              type="date"
              className="field"
              value={form.signedDate}
              onChange={(event) => update("signedDate", event.target.value)}
            />
          </FormField>

          <div className="flex items-end">
            <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={saving}>
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Plus size={15} strokeWidth={1.6} />}
              {saving ? t.creating : t.create}
            </button>
          </div>
        </div>
      </form>

      <Notice notice={notice} />

      {documents.length === 0 ? (
        <EmptyState title={d.admin.diagnostics.noneTitle} body={d.admin.diagnostics.noneBody} />
      ) : (
      <div>
        <p className="mb-3 text-xs text-muted">
          {formatNumber(documents.length)} {t.countLabel}
        </p>
        <TableWrap minWidth="lg:min-w-[860px]">
          <thead>
            <tr>
              <Th>{t.table.patient}</Th>
              <Th>{t.table.doc_type}</Th>
              <Th>{t.table.appointment}</Th>
              <Th>{t.table.signed}</Th>
              <Th>{t.table.created}</Th>
              <Th className="text-end">{t.table.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 ? (
              <EmptyRow colSpan={6} text={c.empty} />
            ) : (
              documents.map((doc) => {
                const busy = busyId === doc.id;
                return (
                  <tr key={doc.id} className="transition-colors hover:bg-wash">
                    <Td>
                      <span className="block font-medium">{doc.patient_name}</span>
                      {doc.doctor_name ? (
                        <span className="mt-0.5 block text-xs text-muted">{doc.doctor_name}</span>
                      ) : null}
                    </Td>
                    <Td>
                      <span className="block">{d.admin.docTypes[doc.doc_type]}</span>
                      <span className="label-en mt-1 block text-muted">{doc.doc_type}</span>
                    </Td>
                    <Td>
                      {doc.appointment_date ? (
                        <span className="whitespace-nowrap">{formatDate(doc.appointment_date, lang)}</span>
                      ) : (
                        <span className="text-muted">{c.shed}</span>
                      )}
                    </Td>
                    <Td>
                      {doc.signed_at ? (
                        <span className="chip chip-dot border-success/50 text-success">
                          {t.signed} · {formatDate(doc.signed_at, lang)}
                        </span>
                      ) : (
                        <span className="chip chip-dot border-warning/50 text-warning">{t.unsigned}</span>
                      )}
                    </Td>
                    <Td>
                      <span className="whitespace-nowrap text-xs text-muted">
                        {formatDate(doc.created_at, lang)}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!doc.signed_at ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-muted hover:text-ink"
                            disabled={busy}
                            onClick={() => void markSigned(doc)}
                          >
                            {busy ? <LoaderCircle size={13} className="animate-spin" /> : null}
                            {t.signNow}
                          </button>
                        ) : null}
                        <a
                          href={`/admin/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          <FileText size={14} strokeWidth={1.6} />
                          {t.openPrint}
                          <ExternalLink size={12} strokeWidth={1.6} />
                        </a>
                      </div>
                    </Td>
                  </tr>
                );
              })
            )}
          </tbody>
        </TableWrap>
      </div>
      )}
    </div>
  );
}
