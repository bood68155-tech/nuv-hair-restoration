"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { ImagePlus } from "lucide-react";
import { ScalpSample } from "@/components/admin/ScalpSample";
import { PatientSelect, ToolHeader, cardCls, type ToolProps } from "@/components/admin/toolsUi";
import { PHOTO_ANGLES, PHOTO_POINT_KEYS, type PhotoAngle, type PhotoPoint } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { growthCopy } from "@/lib/growthCopy";
import { shrinkPhoto } from "@/lib/shrinkPhoto";
import { toolsCopy } from "@/lib/toolsCopy";

type Slot = `${PhotoPoint}/${PhotoAngle}`;
const slot = (point: PhotoPoint, angle: PhotoAngle): Slot => `${point}/${angle}`;

/** One patient's photos by angle and review date, with a slider between any two of them. */
export function PhotosTab({ lang, today, doctor, patients, tools, api, locked }: ToolProps & { locked: boolean }) {
  const all = toolsCopy[lang];
  const t = growthCopy[lang].photos;
  const [chosen, setChosen] = useState<string | null>(null);
  const patientId = chosen ?? tools.photos.find((item) => item.data.sample)?.patient_id ?? "";
  const record = tools.photos.find((item) => item.patient_id === patientId) ?? null;
  const [angle, setAngle] = useState<PhotoAngle>("top");
  const [pair, setPair] = useState<[PhotoPoint, PhotoPoint] | null>(null);
  const [cut, setCut] = useState(50);
  const [stored, setStored] = useState<{ patient: string; urls: Partial<Record<Slot, string>> }>({ patient: "", urls: {} });
  // Photos added in the open demo: this device, this visit.
  const [local, setLocal] = useState<Record<string, Partial<Record<Slot, string>>>>({});
  const [busy, setBusy] = useState<Slot | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!patientId || !locked) return;
    let live = true;
    fetch(`/api/photos?patient_id=${patientId}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: { id: string; angle: PhotoAngle; point: PhotoPoint }[]) => {
        if (!live) return;
        const urls: Partial<Record<Slot, string>> = {};
        for (const row of rows) urls[slot(row.point, row.angle)] ??= `/api/photos/${row.id}`;
        setStored({ patient: patientId, urls });
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, [patientId, locked]);

  const urls = { ...(stored.patient === patientId ? stored.urls : {}), ...local[patientId] };
  const sample = record?.data.sample ?? null;
  const has = (point: PhotoPoint, view: PhotoAngle) => Boolean(urls[slot(point, view)]) || (view === "top" && Boolean(sample?.points.includes(point)));
  const available = PHOTO_POINT_KEYS.filter((point) => has(point, angle));
  const [first, second] = pair && pair.every((point) => available.includes(point)) ? pair : [available[0], available[available.length - 1]];

  async function add(point: PhotoPoint, file: File | undefined) {
    if (!file) return;
    const key = slot(point, angle);
    setBusy(key);
    setError("");
    try {
      const photo = await shrinkPhoto(file);
      if (locked) {
        const res = await fetch("/api/photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ patient_id: patientId, angle, point, image: photo.base64 }) });
        if (!res.ok) throw new Error(String(res.status));
      }
      setLocal((prev) => ({ ...prev, [patientId]: { ...prev[patientId], [key]: photo.url } }));
    } catch {
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  }

  const picture = (point: PhotoPoint) => {
    const url = urls[slot(point, angle)];
    const label = `${t.angles[angle]}, ${t.points[point]}`;
    // eslint-disable-next-line @next/next/no-img-element -- private or on-device image, not an optimisable asset
    if (url) return <img src={url} alt={label} className="h-full w-full object-cover" />;
    return sample ? <ScalpSample stage={sample.stage} point={point} label={`${label}. ${t.sample}`} /> : null;
  };

  return (
    <div>
      <ToolHeader lang={lang} title={all.tabs.photos} lead={t.lead} state={api.state} />
      <div className={cn(cardCls, "mb-6 p-5")}>
        <div className="max-w-md"><PatientSelect id="photo-patient" lang={lang} patients={patients} value={patientId} onChange={(id) => { setChosen(id); setPair(null); setError(""); }} /></div>
      </div>

      {!record ? (
        <div className={cn(cardCls, "px-6 py-14")}>
          {patientId ? (
            <button type="button" className="btn btn-dark btn-sm" disabled={api.state === "saving"} onClick={() => void api.create("photos", { clinical_ok: false, marketing_ok: false, consent_date: null, sample: null, notes: "" }, patientId, doctor?.id ?? null)}>{t.start}</button>
          ) : <p className="text-sm text-muted">{t.choose}</p>}
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
          <div className="min-w-0 space-y-6">
            <section className={cn(cardCls, "p-5 sm:p-6")}>
              <div role="group" aria-label={t.angle} className="flex flex-wrap gap-2">
                {PHOTO_ANGLES.map((item) => (
                  <button key={item} type="button" aria-pressed={angle === item} onClick={() => { setAngle(item); setPair(null); }} className={cn("rounded-full border px-4 py-2 text-xs transition-colors", angle === item ? "border-ink bg-ink text-cream" : "border-ink/25 hover:border-ink")}>{t.angles[item]}</button>
                ))}
              </div>
              <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
                {PHOTO_POINT_KEYS.map((point) => {
                  const filled = has(point, angle);
                  const taken = PHOTO_ANGLES.filter((item) => has(point, item)).length;
                  const key = slot(point, angle);
                  return (
                    <li key={point} className="min-w-0">
                      <div className={cn("relative aspect-[4/5] overflow-hidden rounded-[6px] border", filled ? "border-ink/20" : "border-dashed border-ink/25 bg-cream/50")}>
                        {filled ? picture(point) : <p className="grid h-full place-items-center text-xs text-muted">{t.none}</p>}
                      </div>
                      <p className="mt-2 text-sm">{t.points[point]}</p>
                      <p className="text-xs text-muted">{taken === 5 ? t.complete : t.missing(5 - taken)}</p>
                      <label className={cn("mt-1 inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-xs underline-offset-4 hover:underline focus-within:underline", (busy === key || !record.data.clinical_ok) && "pointer-events-none opacity-45")}>
                        <ImagePlus size={14} />{filled ? t.replace : t.upload}
                        <input type="file" accept="image/*" className="sr-only" disabled={busy === key || !record.data.clinical_ok} aria-label={`${filled ? t.replace : t.upload}: ${t.angles[angle]}, ${t.points[point]}`} onChange={(event) => { void add(point, event.target.files?.[0]); event.target.value = ""; }} />
                      </label>
                    </li>
                  );
                })}
              </ol>
              {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
              <p className="mt-4 text-xs leading-relaxed text-muted">{sample && angle === "top" ? `${t.sample}. ` : ""}{locked ? t.savedNote : t.localNote}</p>
            </section>
          </div>

          <div className="space-y-6">
            {available.length >= 2 && first && second ? (
              <section className={cn(cardCls, "p-5")}>
                <h2 className="text-base font-medium">{t.compare}</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {([[t.first, first, 0], [t.second, second, 1]] as const).map(([label, value, index]) => (
                    <label key={label} className="text-xs text-muted">{label}
                      <select value={value} onChange={(event) => { const next = event.target.value as PhotoPoint; setPair(index === 0 ? [next, second] : [first, next]); }} className="field mt-1.5 !text-sm">
                        {available.map((point) => <option key={point} value={point}>{t.points[point]}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <div dir="ltr" className="relative mt-4 aspect-[4/5] overflow-hidden rounded-[6px] bg-ink">
                  <div className="absolute inset-0">{picture(second)}</div>
                  <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }}>{picture(first)}</div>
                  <span aria-hidden className="absolute inset-y-0 w-px bg-cream" style={{ left: `${cut}%` }} />
                  <span className="absolute bottom-2 left-2 rounded-full bg-ink/75 px-2.5 py-1 text-[0.6875rem] text-cream">{t.points[first]}</span>
                  <span className="absolute bottom-2 right-2 rounded-full bg-ink/75 px-2.5 py-1 text-[0.6875rem] text-cream">{t.points[second]}</span>
                </div>
                <input dir="ltr" type="range" min={0} max={100} value={cut} aria-label={t.slide} onChange={(event) => setCut(Number(event.target.value))} className="range mt-4" style={{ "--fill": `${cut}%` } as CSSProperties} />
              </section>
            ) : null}
            <section className={cn(cardCls, "p-5")}>
              <h2 className="text-base font-medium">{t.consent}</h2>
              <div className="mt-3 divide-y divide-line">
                {([["clinical_ok", t.clinical], ["marketing_ok", t.marketing]] as const).map(([key, label]) => (
                  <label key={key} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-sm">
                    <input type="checkbox" checked={record.data[key]} onChange={(event) => {
                      const on = event.target.checked;
                      // Publishing needs the first consent too.
                      const next = { clinical_ok: record.data.clinical_ok, marketing_ok: record.data.marketing_ok, [key]: on };
                      if (key === "clinical_ok" && !on) next.marketing_ok = false;
                      if (key === "marketing_ok" && on) next.clinical_ok = true;
                      api.update(record, { ...next, consent_date: next.clinical_ok ? (record.data.consent_date ?? today) : null });
                    }} className="h-5 w-5 shrink-0 accent-[var(--color-ink)]" />
                    {label}
                  </label>
                ))}
              </div>
              <p className={cn("mt-3 text-xs leading-relaxed", record.data.clinical_ok ? (record.data.marketing_ok ? "text-sage" : "text-muted") : "text-danger")}>
                {!record.data.clinical_ok ? t.noConsent : record.data.marketing_ok ? t.okMarketing : t.noMarketing}
                {record.data.consent_date ? ` ${t.since} ${formatDate(record.data.consent_date, lang)}.` : ""}
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
