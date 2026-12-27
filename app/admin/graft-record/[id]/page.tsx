import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Ltr } from "@/components/Ltr";
import { PrintButton } from "@/components/admin/PrintButton";
import { operationTotals, type ClinicRecord } from "@/lib/clinicRecords";
import { getSql } from "@/lib/db";
import { doctorName } from "@/lib/demoTeam";
import { formatDate, formatNumber } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import { DIR, getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { toolsCopy } from "@/lib/toolsCopy";
import { uuidSchema } from "@/lib/validation";
import { SELECTABLE_ZONES } from "@/types/clinic";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "NUV — Graft record", robots: { index: false, follow: false } };

async function load(id: string): Promise<ClinicRecord<"operation"> | null> {
  if (!uuidSchema.safeParse(id).success) return null;
  const rows = await getSql()`
    SELECT r.id, r.kind, r.patient_id, r.doctor_id, r.data, p.full_name AS patient_name, p.phone AS patient_phone, d.full_name AS doctor_name
    FROM workspace_records r
    LEFT JOIN patients p ON p.id = r.patient_id
    LEFT JOIN doctors d ON d.id = r.doctor_id
    WHERE r.id = ${id} AND r.kind = 'operation'`;
  return (rows[0] as ClinicRecord<"operation"> | undefined) ?? null;
}

const HAIRS = { singles: 1, doubles: 2, triples: 3, quads: 4 } as const;

/** One printed page the patient takes home: how many grafts came out and where they went. */
export default async function GraftRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const lang = await getLang();
  const t = growthCopy[lang].record;
  const all = toolsCopy[lang];
  const record = await load((await params).id);

  if (!record) {
    return (
      <main dir={DIR[lang]} className="grid min-h-dvh place-content-center gap-6 bg-canvas px-6 text-center">
        <h1 className="text-xl">{t.missing}</h1>
        <Link href="/admin" className="btn btn-dark">{t.back}</Link>
      </main>
    );
  }

  const data = record.data;
  const totals = operationTotals(data);
  const minutes = data.started_at && data.ended_at ? Math.round((Date.parse(data.ended_at) - Date.parse(data.started_at)) / 60000) : null;
  const cell = "border-b border-black/10 py-2.5";
  const facts: [string, React.ReactNode][] = [
    [t.patient, <bdi key="p">{record.patient_name}</bdi>],
    [t.doctor, record.doctor_name ? <bdi key="d">{doctorName(record.doctor_name, lang)}</bdi> : t.none],
    [t.date, formatDate(data.date, lang)],
    [t.technique, <Ltr key="t">{data.technique}</Ltr>],
    [t.duration, minutes === null ? t.none : <Ltr key="m">{`${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`}</Ltr>],
    [t.ratio, <Ltr key="r">{totals.ratio.toFixed(2)}</Ltr>],
    [t.cut, formatNumber(data.transected)],
    [t.rate, <Ltr key="c">{totals.transection.toFixed(1)}%</Ltr>],
  ];

  return (
    <div dir={DIR[lang]} className="min-h-dvh bg-canvas pb-16 print:bg-white print:pb-0">
      <div className="no-print shell flex flex-wrap items-center justify-between gap-3 py-5">
        <Link href="/admin" className="link-line text-sm text-muted hover:text-ink"><ArrowLeft size={15} strokeWidth={1.6} className="rtl:rotate-180" />{t.back}</Link>
        <PrintButton label={t.print} />
      </div>
      <main className="print-sheet mx-auto w-full max-w-[210mm] border border-line bg-white p-7 text-[#141413] sm:p-12 print:max-w-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#141413] pb-5">
          <div>
            <span className="font-en block text-4xl font-semibold leading-none tracking-[-0.05em]">NUV</span>
            <span className="mt-2 block text-sm font-medium">{getDictionary(lang).brand.full}</span>
          </div>
          <div className="text-end text-[11px] leading-5 text-[#5c5a55]">
            <Ltr className="font-en block">REF NUV-{record.id.slice(-8).toUpperCase()}</Ltr>
            {record.id.startsWith("0d0000") ? <span className="block">{t.demo}</span> : null}
          </div>
        </header>
        <h1 className="mt-7 text-3xl font-medium tracking-tight">{t.title}</h1>
        <dl className="mt-6 grid gap-x-10 border-y border-black/15 py-1.5 sm:grid-cols-2 print:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-black/10 py-2.5 text-sm">
              <dt className="text-[#5c5a55]">{label}</dt><dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 grid gap-10 sm:grid-cols-2 print:grid-cols-2">
          <table className="w-full self-start text-sm tabular-nums">
            <caption className="pb-2 text-start text-base font-medium">{t.taken}</caption>
            <thead className="text-xs text-[#5c5a55]"><tr><th scope="col" className={`${cell} text-start font-normal`}>{t.type}</th><th scope="col" className={`${cell} text-end font-normal`}>{t.grafts}</th><th scope="col" className={`${cell} text-end font-normal`}>{t.hairs}</th></tr></thead>
            <tbody>
              {(Object.keys(HAIRS) as (keyof typeof HAIRS)[]).map((key, index) => (
                <tr key={key}><th scope="row" className={`${cell} text-start font-normal`}>{all.op.types[index]}</th><td className={`${cell} text-end`}>{formatNumber(data[key])}</td><td className={`${cell} text-end`}>{formatNumber(data[key] * HAIRS[key])}</td></tr>
              ))}
              <tr className="font-medium"><th scope="row" className="py-2.5 text-start font-medium">{t.total}</th><td className="py-2.5 text-end">{formatNumber(totals.grafts)}</td><td className="py-2.5 text-end">{formatNumber(totals.hairs)}</td></tr>
            </tbody>
          </table>
          <table className="w-full self-start text-sm tabular-nums">
            <caption className="pb-2 text-start text-base font-medium">{t.placed}</caption>
            <thead className="text-xs text-[#5c5a55]"><tr><th scope="col" className={`${cell} text-start font-normal`}>{t.zone}</th><th scope="col" className={`${cell} text-end font-normal`}>{t.grafts}</th></tr></thead>
            <tbody>
              {SELECTABLE_ZONES.map((zone) => <tr key={zone}><th scope="row" className={`${cell} text-start font-normal`}>{all.zones[zone]}</th><td className={`${cell} text-end`}>{formatNumber(data.placed[zone])}</td></tr>)}
              <tr><th scope="row" className="py-2.5 text-start font-medium">{t.total}</th><td className="py-2.5 text-end font-medium">{formatNumber(totals.placed)}</td></tr>
            </tbody>
          </table>
        </div>
        {data.notes ? <p className="mt-8 text-sm leading-7"><span className="text-[#5c5a55]">{t.notes}: </span>{data.notes}</p> : null}
        <p className="mt-8 border-t border-black/15 pt-4 text-sm leading-7">{t.explain}</p>
        <div className="mt-12 max-w-xs"><div className="h-14 border-b border-[#141413]/50" /><p className="mt-2 text-xs text-[#5c5a55]">{t.signature}</p></div>
      </main>
    </div>
  );
}
