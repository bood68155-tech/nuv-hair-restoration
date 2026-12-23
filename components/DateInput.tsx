"use client";

import { useRef, type InputHTMLAttributes } from "react";

/**
 * Native date / month input with a neutral numeric face.
 *
 * Chrome paints its own localized segments inside date inputs (for example an
 * Arabic month name on an Arabic Windows install, even on an English page).
 * The native text and picker icon are hidden and a neutral numeric value or
 * hint is drawn instead, with a small calendar button that opens the native
 * picker. The picker, keyboard entry and form value stay native.
 */
export function DateInput({
  type = "date",
  value,
  className = "",
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "dir"> & {
  type?: "date" | "month";
  value: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const empty = !value;
  const display = value.split("-").reverse().join(" / ");

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        // Fall through to focus when the browser refuses the call.
      }
    }
    input.focus();
  }

  return (
    <span className="relative block">
      <input
        {...rest}
        ref={inputRef}
        type={type}
        value={value}
        dir="ltr"
        className={`${className} date-native text-transparent`}
      />
      <span
        aria-hidden="true"
        dir="ltr"
        style={{ direction: "ltr", unicodeBidi: "isolate" }}
        className={`date-hint font-en pointer-events-none absolute inset-y-0 flex items-center text-xs tracking-[0.08em] ${
          empty ? "text-muted" : "text-ink"
        }`}
      >
        {empty ? (type === "month" ? "mm / yyyy" : "dd / mm / yyyy") : display}
      </span>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={openPicker}
        className="date-picker-btn absolute inset-y-0 end-0 flex w-9 items-center justify-center text-muted transition-colors hover:text-ink"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
          <rect x="1.5" y="2.5" width="13" height="12" />
          <path d="M1.5 6h13M5 1v3M11 1v3" />
        </svg>
      </button>
    </span>
  );
}
