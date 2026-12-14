"use client";
/** 📈 TOKENRISE2, kept by 📈 USAGELIVE: each chat's memory and CPU on this PC, from the Helper (/lanes/load, or an older Helper's /lanes/chats). */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { HELPER_ORIGIN } from "../agents/context";
import { readRunningNow } from "../agents/running/RunningOnPc";
import type { RunningNow } from "../agents/running/running";
import type { LoadPart } from "./riseMath";

/** Memory and CPU are read this often (the Helper shares one look for 2 s). */
export const LOAD_MS = 3_000;

/** One chat's programs, summed: memory, the chat's own part, its jobs by kind, CPU. */
type Agg = { mb: number; ownMb: number; parts: LoadPart[]; cpu: number | null };
/** "live": the Helper's /lanes/load; "file": an older Helper's chats-now.json (memory only, about once a minute). */
export type Load = { from: "live" | "file"; at: number; by: Map<string, Agg> };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
function aggLive(chats: unknown[]): Map<string, Agg> {
  const by = new Map<string, Agg>();
  for (const x of chats) {
    const c = (x ?? {}) as { chat?: unknown; mb?: unknown; ownMb?: unknown; parts?: unknown; cpu?: unknown };
    if (typeof c.chat !== "string" || !c.chat) continue;
    const a = by.get(c.chat) ?? { mb: 0, ownMb: 0, parts: [], cpu: null };
    a.mb += num(c.mb);
    a.ownMb += num(c.ownMb);
    if (typeof c.cpu === "number" && Number.isFinite(c.cpu)) a.cpu = (a.cpu ?? 0) + Math.max(0, c.cpu);
    for (const y of Array.isArray(c.parts) ? c.parts : []) {
      const p = (y ?? {}) as { kind?: unknown; n?: unknown; mb?: unknown };
      if (typeof p.kind !== "string") continue;
      const same = a.parts.find((q) => q.kind === p.kind);
      if (same) { same.n += Math.max(1, num(p.n)); same.mb += num(p.mb); } else a.parts.push({ kind: p.kind.slice(0, 20), n: Math.max(1, num(p.n)), mb: num(p.mb) });
    }
    by.set(c.chat, a);
  }
  return by;
}
function aggFile(r: RunningNow): Map<string, Agg> {
  const by = new Map<string, Agg>();
  for (const c of r.chats) {
    if (!c.chat) continue;
    const a = by.get(c.chat) ?? { mb: 0, ownMb: 0, parts: [], cpu: null };
    a.mb += c.mb;
    a.ownMb += c.mb;
    by.set(c.chat, a);
  }
  return by;
}
/** The live read; "old" when this Helper has no /lanes/load yet; null when no Helper answers. */
async function readLoad(): Promise<Load | "old" | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/load`, { cache: "no-store" });
    if (r.status === 404) return "old";
    const j = (await r.json().catch(() => null)) as { ok?: unknown; at?: unknown; chats?: unknown } | null;
    if (!j || j.ok !== true || !Array.isArray(j.chats)) return null;
    return { from: "live", at: num(j.at) || Date.now(), by: aggLive(j.chats) };
  } catch { return null; }
}

/** Memory and CPU per chat, every 3 s while the race is on the page and the tab is in front. */
export function useLoadLive(): Load | null {
  const [got, setGot] = React.useState<Load | null>(null);
  React.useEffect(() => {
    let live = true, old = false, busy = false;
    const read = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        let l = old ? "old" as const : await readLoad();
        if (l === "old") {
          old = true;
          const r = await readRunningNow();
          l = r ? { from: "file", at: r.now, by: aggFile(r) } : null;
        }
        if (live && l) setGot(l);
      } finally { busy = false; }
    };
    void read();
    const t = shownInterval(() => void read(), LOAD_MS);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  return got;
}
