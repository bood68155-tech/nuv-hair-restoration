"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { GUIDES } from "@/components/landing/photoGuides";
import { RiseText, Go } from "@/components/landing/Pieces";
import { WRAP } from "@/lib/wrap";
import { CASE_TYPES, PHOTO_ANGLES, type PhotoAngle } from "@/lib/clinicRecords";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/i18n";
import { HAIR_TYPE_STAGE, HAIR_TYPES, type HairType } from "@/lib/hairTypes";
import { hairTypesCopy } from "@/lib/hairTypesCopy";
import { landing } from "@/lib/landing";
import { shrinkPhoto } from "@/lib/shrinkPhoto";
import { NORWOOD_STAGES, type NorwoodStage } from "@/types/clinic";

type CaseType = (typeof CASE_TYPES)[number];

/** A first opinion from five photos. In the open demo the photos never leave the visitor's device. */
export function AssessmentSection({ lang, keepsPhotos, startCase = "first", startType }: { lang: Lang; keepsPhotos: boolean; startCase?: CaseType; startType?: HairType }) {
  const t = landing[lang].assessment;
  const types = hairTypesCopy[lang];
  const [caseType, setCaseType] = useState<CaseType>(startCase);
  const [hairType, setHairType] = useState<HairType | "">(startType ?? "");
  const [norwood, setNorwood] = useState<NorwoodStage | "">((startType && HAIR_TYPE_STAGE[startType]) ?? "");
  const [photos, setPhotos] = useState<Partial<Record<PhotoAngle, { url: string; base64: string }>>>({});
  const [reading, setReading] = useState<PhotoAngle | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const done = useRef<HTMLDivElement>(null);
  const photoAlert = useRef<HTMLParagraphElement>(null);
  const count = PHOTO_ANGLES.filter((angle) => photos[angle]).length;

  useEffect(() => {
    if (state === "sent") done.current?.focus();
  }, [state]);

  useEffect(() => {
    if (photoError) photoAlert.current?.scrollIntoView({ block: "nearest" });
  }, [photoError]);

  async function add(angle: PhotoAngle, file: File | undefined) {
    if (!file) return;
    setReading(angle);
    setError("");
    setPhotoError("");
    try {
      const photo = await shrinkPhoto(file);
      setPhotos((prev) => ({ ...prev, [angle]: photo }));
    } catch {
      setPhotoError(t.errors.photo);
    } finally {
      setReading(null);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (count === 0) return setPhotoError(t.errors.none);
    const form = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    const taken = PHOTO_ANGLES.filter((angle) => photos[angle]);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"), phone: form.get("phone"), notes: form.get("notes"), website: form.get("website"), consent: form.get("consent") === "on",
          case_type: caseType, norwood: norwood || null, hair_type: hairType || null, angles: taken,
          photos: keepsPhotos ? taken.map((angle) => ({ angle, image: photos[angle]!.base64 })) : [],
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("sent");
    } catch (reason) {
      const status = (reason as Error).message;
      setError(status === "422" ? t.errors.invalid : status === "429" ? t.errors.busy : t.errors.failed);
      setState("idle");
    }
  }

  return (
    <section className="bg-sand">
      <div className={cn(WRAP, "pb-24 pt-36 md:pb-32 md:pt-44")}>
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-5">
          <RiseText as="h1" className="site-heading max-w-[20ch] lg:col-span-5" text={t.title} />
          <p className="site-body max-w-[58ch] text-muted lg:col-span-6 lg:col-start-7">{t.lead}</p>
        </div>

        {state === "sent" ? (
          <div ref={done} tabIndex={-1} role="status" className="mt-14 border-t border-ink/20 pt-8 outline-none">
            <h2 className="site-heading">{t.sent.title}</h2>
            <p className="site-body mt-4 max-w-[58ch] text-muted">{keepsPhotos ? t.sent.body : t.sent.demo}</p>
            <div className="mt-8 flex flex-wrap gap-x-10 gap-y-5">
              {keepsPhotos ? null : <Link href="/admin?tab=leads" className="site-link">{t.sent.see} <Go /></Link>}
              <button type="button" className="site-link" onClick={() => { setPhotos({}); setState("idle"); }}>{t.sent.again} <Go /></button>
            </div>
          </div>
        ) : (
          <form onSubmit={send} className="mt-14">
            <fieldset>
              <legend className="site-title">{t.caseTitle}</legend>
              <div className="mt-5 grid border-t border-ink/20 md:grid-cols-3 md:gap-5 md:border-0">
                {CASE_TYPES.map((item) => (
                  <label key={item} className={cn("relative block cursor-pointer border-b border-ink/20 py-5 transition-colors duration-300 focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ink md:border md:p-6", caseType === item ? "md:border-ink md:bg-ink md:text-cream" : "md:hover:border-ink")}>
                    <input type="radio" name="case" value={item} checked={caseType === item} onChange={() => setCaseType(item)} className="sr-only" />
                    <span className="site-title flex items-center gap-3"><span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full border border-current", caseType === item && "bg-current")} />{t.cases[item].title}</span>
                    <span className={cn("site-body mt-3 block text-muted", caseType === item && "md:text-cream/75")}>{t.cases[item].body}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-14 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="site-title">{t.photosTitle}</h2>
              <p aria-live="polite" className="site-label tabular-nums">{t.count(count)}</p>
            </div>
            <p className="site-body mt-2 text-muted">{t.photosLead}</p>
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5">
              {PHOTO_ANGLES.map((angle) => {
                const photo = photos[angle];
                return (
                  <li key={angle}>
                    <label className="group block cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ink">
                      <span className="relative grid aspect-[4/5] place-items-center overflow-hidden bg-cream">
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- a photo on the visitor's own device
                          <img src={photo.url} alt={t.angles[angle].title} className="absolute inset-0 h-full w-full object-cover" />
                        ) : (
                          <svg viewBox="0 0 120 120" aria-hidden className={cn("w-3/4 transition-transform duration-500 group-hover:-translate-y-1.5", reading === angle && "opacity-30")} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{GUIDES[angle]}</svg>
                        )}
                        <span className="site-label absolute bottom-3 start-3 bg-ink px-2.5 py-1.5 text-cream">{reading === angle ? t.reading : photo ? t.change : t.add}</span>
                      </span>
                      <span className="mt-3 block text-[15px]">{t.angles[angle].title}</span>
                      <span className="mt-1 block text-[13px] leading-relaxed text-muted">{t.angles[angle].how}</span>
                      <input type="file" accept="image/*" className="sr-only" disabled={reading !== null} onChange={(event) => { void add(angle, event.target.files?.[0]); event.target.value = ""; }} />
                    </label>
                    {photo ? <button type="button" className="mt-1.5 min-h-8 text-[13px] underline underline-offset-4" onClick={() => setPhotos((prev) => ({ ...prev, [angle]: undefined }))}>{t.remove}<span className="sr-only">: {t.angles[angle].title}</span></button> : null}
                  </li>
                );
              })}
            </ul>
            <p ref={photoAlert} role="alert" className={cn("scroll-my-40 text-sm text-danger", photoError && "mt-5")}>{photoError}</p>

            <div className="mt-14 grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-12">
              <label className="text-sm lg:col-span-3">{t.name}<input name="name" required minLength={2} maxLength={120} autoComplete="name" className="field mt-2" /></label>
              <label className="text-sm lg:col-span-3">{t.phone}<input name="phone" type="tel" dir="ltr" required pattern="\+?[0-9\s\-\(\)]{7,20}" autoComplete="tel" className="field mt-2 text-start" /></label>
              <label className="text-sm lg:col-span-3">{types.field}
                <select
                  name="hair_type"
                  className="field mt-2"
                  value={hairType}
                  onChange={(event) => {
                    const next = event.target.value as HairType | "";
                    setHairType(next);
                    setNorwood((next && HAIR_TYPE_STAGE[next]) || "");
                    if (next === "women") setCaseType("thinning");
                  }}
                >
                  <option value="">{t.unknown}</option>
                  {HAIR_TYPES.map((item) => <option key={item} value={item}>{types.types[item].name}</option>)}
                </select>
              </label>
              <label className="text-sm lg:col-span-3">{t.stage}
                <select name="norwood" className="field mt-2" value={norwood} onChange={(event) => setNorwood(event.target.value as NorwoodStage | "")}><option value="">{t.unknown}</option>{NORWOOD_STAGES.map((item) => <option key={item}>{item}</option>)}</select>
              </label>
              <label className="text-sm sm:col-span-2 lg:col-span-12">{t.notes}<textarea name="notes" rows={3} maxLength={600} className="field mt-2" /></label>
              <label aria-hidden className="hidden">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            {!keepsPhotos ? <p className="site-body mt-6 max-w-[70ch] border-s-2 border-ink ps-4">{t.demo}</p> : null}
            <label className="mt-6 flex max-w-[70ch] cursor-pointer items-start gap-3 text-sm leading-relaxed">
              <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-ink)]" />
              {keepsPhotos ? t.consent : t.consentDemo}
            </label>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <button type="submit" disabled={state === "sending"} className="btn btn-dark">{state === "sending" ? t.sending : t.submit}</button>
              <p className="max-w-[52ch] text-[13px] leading-relaxed text-muted">{t.limit}</p>
            </div>
            <p role="alert" className="mt-4 min-h-6 text-sm text-danger">{error}</p>
          </form>
        )}
      </div>
    </section>
  );
}
