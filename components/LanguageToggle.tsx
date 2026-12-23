"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANG_COOKIE_VALUE_MAX_AGE } from "@/lib/langCookie";
import type { Lang } from "@/lib/i18n";

const OPTIONS: { value: Lang; label: string; font: string; title: string }[] = [
  { value: "en", label: "EN", font: "font-en text-[13px] leading-none tracking-[0.06em]", title: "English" },
  { value: "ar", label: "ع", font: "font-ar text-[15px] leading-none", title: "العربية" },
];

/**
 * Inline EN / ع switch with English as the default. It matches the quiet header links instead of a button
 * box, writes the `nuv_lang` cookie and re-renders the server components so
 * <html lang> and <html dir> follow the choice on every route.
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

  function choose(next: Lang) {
    if (next === lang) return;
    document.cookie = `nuv_lang=${next};path=/;max-age=${LANG_COOKIE_VALUE_MAX_AGE};samesite=lax`;
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex items-center gap-2 ${pending ? "opacity-60" : ""} ${className}`}
    >
      {OPTIONS.map((option, index) => {
        const active = option.value === lang;
        return (
          <span key={option.value} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden className="h-3 w-px bg-line" /> : null}
            <button
              type="button"
              lang={option.value}
              onClick={() => choose(option.value)}
              disabled={pending}
              aria-pressed={active}
              aria-label={option.title}
              title={option.title}
              className={`border-b px-0.5 pb-0.5 transition-colors ${
                active
                  ? "border-ink text-ink"
                  : "border-transparent text-muted hover:border-line-strong hover:text-ink"
              } ${option.font}`}
            >
              {option.label}
            </button>
          </span>
        );
      })}
    </div>
  );
}
