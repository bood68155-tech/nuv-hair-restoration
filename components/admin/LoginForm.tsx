"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { Photo } from "@/components/landing/Photo";
import { BrandMark } from "@/components/landing/shared";
import { LanguageSwitch } from "@/components/landing/SiteHeader";
import type { Dictionary, Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";
import { workspace } from "@/lib/workspace";

export function LoginForm({ d, lang }: { d: Dictionary; lang: Lang }) {
  const t = d.admin.login;
  const w = workspace[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }
      setError(response.status === 429 ? t.tooMany : t.error);
    } catch {
      setError(d.admin.common.error);
    }
    setBusy(false);
  }

  return (
    <main className="min-h-dvh bg-cream p-3 sm:p-5">
      <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-[1520px] overflow-hidden rounded-[6px] border border-line bg-ivory sm:min-h-[calc(100dvh-2.5rem)] lg:grid-cols-[1.04fr_0.96fr]">
        <div className="relative hidden lg:block">
          <Photo name="theatre" alt="" fill priority sizes="52vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-ink/20" />
          <BrandMark light sub={landing[lang].brandSub} className="absolute start-10 top-10 text-cream" />
          <div className="absolute inset-x-0 bottom-0 p-12 text-cream">
            <p className="max-w-xl text-[3.2rem] leading-[1] tracking-[-0.045em]">{w.loginLine}</p>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-cream/20 pt-5 text-xs text-cream/75">
              {w.loginPoints.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </div>
        </div>

        <div className="flex flex-col p-6 sm:p-10 xl:p-14">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="link-quiet">
              <ArrowLeft size={13} strokeWidth={1.8} className="rtl:rotate-180" />
              {d.admin.backToSite}
            </Link>
            <LanguageSwitch lang={lang} />
          </div>
          <form onSubmit={submit} className="my-auto w-full max-w-[30rem] py-10">
            <BrandMark sub={landing[lang].brandSub} className="mb-10 lg:hidden" />
            <h1 className="text-[2.65rem] leading-[0.95] tracking-[-0.045em] sm:text-[3.5rem]">{t.title}</h1>
            <p className="mt-5 max-w-md text-sm leading-[1.75] text-muted">{t.lead}</p>
            <label className="mt-8 block text-sm">
              {t.password}
              <input name="password" type="password" required autoComplete="current-password" autoFocus dir="ltr" className="field mt-2" />
            </label>
            {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
            <button type="submit" disabled={busy} className="btn btn-dark mt-6 w-full">
              {busy ? t.submitting : t.submit}
              <ArrowRight size={16} strokeWidth={1.8} className="rtl:rotate-180" />
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
              <LockKeyhole size={12} strokeWidth={1.8} />
              {t.hint}
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
