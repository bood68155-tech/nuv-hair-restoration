import type { InputHTMLAttributes } from "react";

/**
 * Native date / month input with a neutral numeric placeholder.
 *
 * Chrome paints its own localized segments inside date inputs, and on an
 * Arabic UI those segments mirror into unreadable text. The native text is
 * transparent while the field is empty and a plain "dd / mm / yyyy" hint is
 * drawn instead. The picker, keyboard entry and form value stay native.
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
  const empty = !value;
  return (
    <span className="relative block">
      <input
        {...rest}
        type={type}
        value={value}
        dir="ltr"
        className={`${className} ${empty ? "text-transparent" : ""}`}
      />
      {empty ? (
        <span
          aria-hidden="true"
          className="date-hint font-en pointer-events-none absolute inset-y-0 flex items-center text-xs tracking-[0.08em] text-muted"
        >
          {type === "month" ? "mm / yyyy" : "dd / mm / yyyy"}
        </span>
      ) : null}
    </span>
  );
}
