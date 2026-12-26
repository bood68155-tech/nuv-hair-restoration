"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, CornerDownLeft, Search, User, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { workspace } from "@/lib/workspace";
import type { AppointmentRow, Patient } from "@/types/clinic";

interface Result { id: string; group: string; icon: LucideIcon; title: string; note: string; run: () => void }

/** Search box over patients, visits and pages. Opens with Ctrl/⌘ + K. */
export function QuickSearch({ lang, patients, appointments, pages, onPatient, onVisit, onClose }: {
  lang: Lang;
  patients: Patient[];
  appointments: AppointmentRow[];
  pages: { label: string; icon: LucideIcon; open: () => void }[];
  onPatient: (id: string) => void;
  onVisit: (id: string) => void;
  onClose: () => void;
}) {
  const s = workspace[lang].search;
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  const results = useMemo<Result[]>(() => {
    const needle = query.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    const has = (text: string) => text.toLowerCase().includes(needle);
    const phone = (text: string) => digits.length > 2 && text.replace(/\D/g, "").includes(digits);
    const found = patients
      .filter((item) => !needle || has(`${item.full_name} ${item.email ?? ""}`) || phone(item.phone))
      .slice(0, needle ? 6 : 4)
      .map((item) => ({ id: `p-${item.id}`, group: s.patients, icon: User, title: item.full_name, note: `\u2066${item.phone}\u2069 · ${item.norwood_stage}`, run: () => onPatient(item.id) }));
    const visits = !needle ? [] : appointments
      .filter((item) => has(`${item.patient_name} ${item.doctor_name} ${item.package_name}`) || phone(item.patient_phone))
      .slice(0, 6)
      .map((item) => ({ id: `a-${item.id}`, group: s.visits, icon: CalendarDays, title: item.patient_name, note: `${formatDate(item.appointment_date, lang)} · ${item.time_slot} · ${item.doctor_name}`, run: () => onVisit(item.id) }));
    const links = pages
      .filter((item) => !needle || has(item.label))
      .map((item) => ({ id: `t-${item.label}`, group: s.pages, icon: item.icon, title: item.label, note: "", run: item.open }));
    return [...found, ...visits, ...links];
  }, [query, patients, appointments, pages, lang, s, onPatient, onVisit]);

  const at = Math.min(cursor, Math.max(0, results.length - 1));
  function choose(item: Result | undefined) {
    if (!item) return;
    onClose();
    item.run();
  }

  return (
    <dialog
      ref={dialog}
      aria-label={s.open}
      onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}
      className="quick-search"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search size={17} strokeWidth={1.7} className="shrink-0 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="quick-results"
          aria-activedescendant={results[at] ? `qs-${at}` : undefined}
          aria-label={s.placeholder}
          placeholder={s.placeholder}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setCursor(0); }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = (at + (event.key === "ArrowDown" ? 1 : -1) + results.length) % Math.max(1, results.length);
              setCursor(next);
              document.getElementById(`qs-${next}`)?.scrollIntoView({ block: "nearest" });
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(results[at]);
            }
          }}
          className="min-w-0 flex-1 bg-transparent py-5 text-base outline-none placeholder:text-muted"
        />
        <button type="button" onClick={onClose} aria-label={s.close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-wash"><X size={16} strokeWidth={1.7} /></button>
      </div>
      <div id="quick-results" role="listbox" aria-label={s.open} className="max-h-[min(26rem,60dvh)] overflow-y-auto p-2">
        {results.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted">{s.empty}</p> : null}
        {results.map((item, index) => (
          <div key={item.id} role="presentation">
            {results[index - 1]?.group !== item.group ? <p role="presentation" className="px-3 pb-1.5 pt-3 text-xs text-muted">{item.group}</p> : null}
            <button
              id={`qs-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === at}
              onMouseMove={() => { if (index !== at) setCursor(index); }}
              onClick={() => choose(item)}
              className={cn("flex w-full items-center gap-3 rounded-[4px] px-3 py-2.5 text-start text-sm", index === at && "bg-ink text-cream")}
            >
              <item.icon size={16} strokeWidth={1.7} className="shrink-0 opacity-70" />
              <span className="min-w-0 flex-1 truncate"><bdi>{item.title}</bdi></span>
              {item.note ? <span className="truncate text-xs opacity-70">{item.note}</span> : null}
              {index === at ? <CornerDownLeft size={14} strokeWidth={1.7} className="shrink-0 opacity-70" /> : null}
            </button>
          </div>
        ))}
      </div>
    </dialog>
  );
}
