"use client";

import { useSyncExternalStore } from "react";
import { DateInput } from "@/components/DateInput";
import type { Lang } from "@/lib/i18n";
import { landing } from "@/lib/landing";

const KEY = "nuv_session_date";
const EVENT = "nuv-session-date";
let memory = "";

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function subscribe(notify: () => void) {
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

function save(value: string) {
  memory = value;
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the date lives until the page closes.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Last day covered by each step of the standard care plan (same order as postOp.items). */
const STEP_END = [2, 7, 14, 60, 330, 366];

/** Tells a patient which day they are on and what the standard care plan says for it. */
export function RecoveryTracker({ lang, plan, today }: { lang: Lang; plan: { when: string; text: string }[]; today: string }) {
  const t = landing[lang].tracker;
  const date = useSyncExternalStore(subscribe, read, () => "");
  const day = date ? Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000) : null;
  const step = day === null || day < 0 ? null : (plan[STEP_END.findIndex((end) => day <= end)] ?? null);

  return (
    <div className="mt-16 grid gap-8 bg-band p-6 sm:p-8 lg:mt-24 lg:grid-cols-12 lg:p-10" data-reveal>
      <div className="lg:col-span-5">
        <h3 className="text-[22px] leading-snug">{t.title}</h3>
        <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.75] text-muted">{t.lead}</p>
      </div>
      <div className="lg:col-span-6 lg:col-start-6">
        <label htmlFor="session-date" className="text-sm">{t.label}</label>
        <div className="mt-2 max-w-xs">
          <DateInput id="session-date" className="field" value={date} max={today} onChange={(event) => save(event.target.value)} />
        </div>
        <div aria-live="polite">
          {day !== null && !Number.isNaN(day) ? (
            <div className="mt-7 border-t border-line pt-5">
              {day < 0 ? (
                <p>{t.future}</p>
              ) : step ? (
                <>
                  <p className="text-3xl tracking-[-0.03em]">
                    {t.day} <span className="font-en tabular-nums">{day}</span>
                  </p>
                  <p className="mt-4 text-sm text-muted">{t.now} · {step.when}</p>
                  <p className="mt-1.5 text-[15px] leading-[1.75]">{step.text}</p>
                </>
              ) : (
                <p>{t.done}</p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
