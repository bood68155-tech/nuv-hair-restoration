"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Lang } from "@/lib/i18n";

/**
 * Switches between Arabic (RTL) and English (LTR) by persisting the choice
 * in a cookie and re-rendering the server components.
 */
export function LanguageToggle({
  lang,
  label,
  className = "",
}: {
  lang: Lang;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next: Lang = lang === "ar" ? "en" : "ar";
    document.cookie = `nuv_lang=${next};path=/;max-age=31536000;samesite=lax`;
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-label={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
      className={`label-en inline-flex h-9 min-w-9 items-center justify-center border border-line px-2.5 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas disabled:opacity-50 ${className}`}
    >
      {pending ? "…" : label}
    </button>
  );
}
