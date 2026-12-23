"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Lock } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

/** Clinic password form. Posts to /api/admin/login, which sets the session cookie. */
export function AdminLoginForm({ d, next }: { d: Dictionary; next: string }) {
  const a = d.admin.login;
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      setError(res.status === 503 ? a.notConfigured : res.status === 429 ? a.tooMany : a.error);
    } catch {
      setError(a.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="border border-line bg-surface p-6 sm:p-10">
      <div className="flex items-center gap-3 text-muted">
        <Lock size={16} strokeWidth={1.5} aria-hidden />
        <span className="label-en">NUV / SECURE ACCESS</span>
      </div>
      <h1 className="display-md mt-6">{a.title}</h1>
      <p className="mt-3 text-sm leading-7 text-muted">{a.lead}</p>

      <div className="mt-8">
        <label htmlFor="admin-password" className="text-xs font-medium text-muted">
          {a.password}
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          dir="ltr"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={`field mt-2 ${error ? "field-error" : ""}`}
        />
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          ) : (
            <ArrowRight size={16} strokeWidth={1.8} className="icon-flip" aria-hidden />
          )}
          {busy ? a.submitting : a.submit}
        </button>
        <p className="text-xs leading-6 text-muted sm:max-w-[22rem] sm:text-end">{a.hint}</p>
      </div>
    </form>
  );
}
