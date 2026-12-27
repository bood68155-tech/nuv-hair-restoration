"use client";

import { useState, type FormEvent } from "react";
import { Ltr } from "@/components/Ltr";
import { formatDate } from "@/lib/format";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import type { AppointmentStatus } from "@/types/clinic";

interface Result {
  status: AppointmentStatus;
  appointment_date: string;
  time_slot: string;
  doctor_name: string;
  package_name: string;
}

export function TrackRequest({ d, lang }: { d: Dictionary; lang: Lang }) {
  const t = landing[lang].track;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: String(data.get("reference")).trim(), phone: data.get("phone") }),
      });
      if (response.ok) setResult((await response.json()) as Result);
      else setError(response.status === 404 ? t.missing : response.status === 422 ? t.invalid : t.error);
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="track" className="mx-auto w-full max-w-[1760px] scroll-mt-10 px-5 pb-24 sm:px-8 md:pb-32 lg:px-[2.9vw]">
      <div className="grid gap-8 border-t border-ink/15 pt-10 lg:grid-cols-12 lg:gap-5">
        <div className="lg:col-span-4">
          <h3 className="site-heading">{t.title}</h3>
          <p className="mt-3 site-body text-muted">{t.lead}</p>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <form onSubmit={check} className="grid gap-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
            <label className="text-sm">
              {t.reference}
              <input name="reference" required dir="ltr" autoComplete="off" spellCheck={false} className="field mt-2" />
            </label>
            <label className="text-sm">
              {t.phone}
              <input name="phone" type="tel" required dir="ltr" autoComplete="tel" className="field mt-2" />
            </label>
            <button type="submit" disabled={busy} className="btn btn-primary">{busy ? t.checking : t.submit}</button>
          </form>
          <div aria-live="polite">
            {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
            {result ? (
              <dl className="mt-6 grid gap-x-8 text-[15px] sm:grid-cols-2">
                {[
                  [d.admin.docPage.status, d.admin.statuses[result.status]],
                  [d.booking.summaryDoctor, result.doctor_name],
                  [d.booking.summaryDate, formatDate(result.appointment_date, lang)],
                  [d.booking.summaryTime, <Ltr key="time">{result.time_slot}</Ltr>],
                ].map(([label, value], index) => (
                  <div key={index} className="flex justify-between gap-4 border-t border-line py-3">
                    <dt className="text-muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
