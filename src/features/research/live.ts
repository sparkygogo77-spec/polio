"use client";
import { useEffect, useState } from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pollHelper } from "@/features/agents/since";
import { progressOf, readDoc, type ResearchDoc } from "./format";
import type { ResearchRow } from "./disk";
import { SAMPLES } from "./sample";
import { LEARNING_REPORTS, sampleOf } from "./sampleLibrary.ts";

/**
 * A report or timeline, read again every 2 s while its chat works (every 15 s
 * once done): the Builder's own route on this PC, else the helper's read-only
 * file route (`/lanes/file/open/research/<id>.json`), else the built-in sample
 * of that id. A failed read keeps the last good copy.
 */
const WAIT_MS = 3000;
async function get(url: string, page?: AbortSignal): Promise<unknown> {
  if (page?.aborted) return null;
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), WAIT_MS);
  try { const r = await fetch(url, { cache: "no-store", signal: page ? AbortSignal.any([page, stop.signal]) : stop.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
}

/** Ids of the per-part and per-system anatomy documents (`anatomyProfiles.ts`). Written out here, not imported: a static import
    would put the whole anatomy catalog in every research page. */
const ANATOMY_PROFILE_PREFIX = "anatomy-structure-";
const ANATOMY_SYSTEM_PREFIX = "anatomy-system-";

export async function fetchDoc(id: string, page?: AbortSignal): Promise<ResearchDoc | null> {
  if (id.startsWith(ANATOMY_PROFILE_PREFIX)) {
    /* Built in the browser from the catalog, so no server is asked. A failed download is tried again by the poll. */
    try { return (await import("./anatomyProfiles.ts")).anatomyProfileDoc(id); } catch { return null; }
  }
  if (id.startsWith(ANATOMY_SYSTEM_PREFIX)) {
    try { return (await import("./anatomyProfiles.ts")).anatomySystemDoc(id); } catch { return null; }
  }
  const own = (await get(`/api/research/${encodeURIComponent(id)}`, page)) as { doc?: unknown } | null;
  if (own?.doc) return readDoc(own.doc);
  const viaHelper = await get(`${HELPER_ORIGIN}/lanes/file/open/research/${encodeURIComponent(id)}.json`, page);
  if (viaHelper) return readDoc(viaHelper);
  const s = sampleOf(id);
  return s ? readDoc(s) : null;
}

export function useResearchDoc(id: string): { doc: ResearchDoc | null; reached: boolean } {
  /* ♊ NEONFIX: what was read is kept with the id it was read for, so another id (a new or missing report) never
     shows the one open before it: until its own first answer it is "not reached, no doc". */
  const [got, setGot] = useState<{ id: string; doc: ResearchDoc | null; reached: boolean }>({ id, doc: null, reached: false });
  useEffect(() => {
    let last: ResearchDoc | null = null;
    return pollHelper(async (signal) => {
      const d = await fetchDoc(id, signal);
      if (signal.aborted) return false;
      if (d && (!last || d.updatedAt !== last.updatedAt || d.thinking.length !== last.thinking.length)) last = d;
      const doc = last;
      setGot((g) => (g.id === id && g.reached && g.doc === doc ? g : { id, doc, reached: true }));
      return !!d;
    }, { every: () => (last?.status === "done" ? 15_000 : 2_000), max: 30_000 });
  }, [id]);
  return got.id === id ? { doc: got.doc, reached: got.reached } : { doc: null, reached: false };
}

/** ♊ NEONFIX: how often the list of reports is read again while the page is on screen. */
export const LIST_EVERY_MS = 20_000;

/** The built-in learning reports and samples as list rows, without the ones a chat's own file has replaced. */
const sampleRows = (seen: ReadonlySet<string>): ResearchRow[] => {
  const used = new Set(seen);
  const rows: ResearchRow[] = [];
  for (const raw of [...LEARNING_REPORTS, ...SAMPLES]) {
    const d = readDoc(raw);
    if (!d || used.has(d.id)) continue;
    used.add(d.id);
    rows.push({ id: d.id, kind: d.kind, title: d.title, status: d.status, updatedAt: d.updatedAt, progress: progressOf(d), by: d.by, question: d.question, thesis: d.closing.thesis });
  }
  return rows;
};

export function useResearchList(): ResearchRow[] {
  /* 🧯 AUDITFIX: the samples are in this file, so they are listed from the first paint; the Library said "Reading…" until
     the server and then the Helper had answered or given up (up to 6 s, longer on a busy page). */
  const [rows, setRows] = useState<ResearchRow[]>(() => sampleRows(new Set()));
  useEffect(() => {
    let live = true;
    const page = new AbortController();
    /* ♊ NEONFIX: the list is read again every 20 s while the page is on screen and when it comes back on screen (one
       read at a time, stopped on unmount), so a new or finished report shows without a reload. */
    let busy = false, had = false, shown = "";
    const load = async () => {
      if (busy) return;
      busy = true;
      try {
        const own = (await get("/api/research", page.signal)) as { list?: ResearchRow[] } | null;
        let list = own?.list ?? [];
        let answered = !!own;
        if (!list.length) { const idx = (await get(`${HELPER_ORIGIN}/lanes/file/open/research/index.json`, page.signal)) as { list?: ResearchRow[] } | null; list = idx?.list ?? []; answered = answered || !!idx; }
        /* A later read that reached nothing keeps the list already shown. */
        if (!live || (had && !answered)) return;
        const seen = new Set(list.map((r) => r.id));
        const next = [...list, ...sampleRows(seen)];
        const key = JSON.stringify(next);
        had = true;
        if (key !== shown) { shown = key; setRows(next); }
      } finally { busy = false; }
    };
    const onScreen = () => typeof document === "undefined" || document.visibilityState === "visible";
    const seenAgain = () => { if (onScreen()) void load(); };
    void load();
    const every = setInterval(seenAgain, LIST_EVERY_MS);
    document.addEventListener("visibilitychange", seenAgain);
    return () => { live = false; page.abort(); clearInterval(every); document.removeEventListener("visibilitychange", seenAgain); };
  }, []);
  return rows;
}
