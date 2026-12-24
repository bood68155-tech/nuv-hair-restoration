"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ToolsApi } from "@/components/admin/toolsUi";
import { EMPTY_TOOLS, type ClinicRecord, type ClinicTools, type RecordKind } from "@/lib/clinicRecords";

type Patch = Record<string, unknown>;

async function send(method: "POST" | "PATCH", body: unknown, keepalive = false) {
  const res = await fetch("/api/workspace", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as { id: string };
}

/**
 * Doctor-tool records. Edits show at once; quick taps are grouped into one save,
 * and saves of the same record run one after another so none overwrites a later one.
 */
export function useClinicTools(reload: () => Promise<void>) {
  const [tools, setTools] = useState<ClinicTools>(EMPTY_TOOLS);
  const [state, setState] = useState<ToolsApi["state"]>("idle");
  const waiting = useRef(new Map<string, { patch: Patch; timer: ReturnType<typeof setTimeout> }>());
  const chains = useRef(new Map<string, Promise<void>>());
  const running = useRef(0);

  const run = useCallback((id: string, job: () => Promise<unknown>) => {
    running.current += 1;
    setState("saving");
    const next = (chains.current.get(id) ?? Promise.resolve())
      .then(job)
      .then(
        () => {
          running.current -= 1;
          if (running.current === 0) setState((prev) => (prev === "error" ? prev : "saved"));
        },
        async () => {
          running.current -= 1;
          // Show what the server really holds, and keep the error visible.
          await reload().catch(() => undefined);
          setState("error");
        },
      );
    chains.current.set(id, next);
    return next;
  }, [reload]);

  const flush = useCallback(async (keepalive = false) => {
    for (const [id, item] of [...waiting.current]) {
      clearTimeout(item.timer);
      waiting.current.delete(id);
      void run(id, () => send("PATCH", { id, data: item.patch }, keepalive));
    }
    await Promise.all(chains.current.values());
  }, [run]);

  useEffect(() => {
    const leave = () => void flush(true);
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [flush]);

  const api = useMemo<ToolsApi>(() => {
    const patchLocal = (record: ClinicRecord, change: (data: Patch) => Patch) =>
      setTools((prev) => ({
        ...prev,
        [record.kind]: (prev[record.kind] as ClinicRecord[]).map((item) => (item.id === record.id ? { ...item, data: change(item.data as unknown as Patch) } : item)),
      }) as ClinicTools);

    return {
      state,
      create: async (kind: RecordKind, data, patientId, doctorId) => {
        setState("saving");
        try {
          const row = await send("POST", { kind, data, patient_id: patientId, doctor_id: doctorId });
          await reload();
          setState("saved");
          return row.id;
        } catch {
          setState("error");
          return null;
        }
      },
      update: (record, patch, delayed = false) => {
        patchLocal(record, (data) => ({ ...data, ...patch }));
        const queued = waiting.current.get(record.id);
        if (queued) clearTimeout(queued.timer);
        const merged = { ...queued?.patch, ...patch };
        const save = () => {
          waiting.current.delete(record.id);
          void run(record.id, () => send("PATCH", { id: record.id, data: merged }));
        };
        if (!delayed) return save();
        setState("saving");
        waiting.current.set(record.id, { patch: merged, timer: setTimeout(save, 600) });
      },
      adjust: (record, delta) => {
        patchLocal(record, (data) => ({ ...data, quantity: Math.max(0, Number(data.quantity) + delta) }));
        void run(record.id, () => send("PATCH", { id: record.id, delta }));
      },
      remove: (record) => {
        const queued = waiting.current.get(record.id);
        if (queued) clearTimeout(queued.timer);
        waiting.current.delete(record.id);
        setTools((prev) => ({ ...prev, [record.kind]: (prev[record.kind] as ClinicRecord[]).filter((item) => item.id !== record.id) }) as ClinicTools);
        void run(record.id, async () => {
          const res = await fetch(`/api/workspace?id=${record.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error(String(res.status));
        });
      },
    };
  }, [state, reload, run]);

  return { tools, setTools, api, flush };
}
