"use client";
import { useEffect, useState } from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { readDoc, type ResearchDoc } from "./format";
import type { ResearchRow } from "./disk";
import { SAMPLES } from "./sample";
import { SAMPLE_LIBRARY } from "./sampleLibrary.ts";
import { SAMPLE_BUILDER } from "./sampleBuilder.ts";

/**
 * A report or timeline, read again every 2 s while its chat works (every 15 s
 * once done): the Builder's own route on this PC, else the helper's read-only
 * file route (`/lanes/file/open/research/<id>.json`), else the built-in sample
 * of that id. A failed read keeps the last good copy.
 */
const WAIT_MS = 3000;
async function get(url: string): Promise<unknown> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), WAIT_MS);
  try { const r = await fetch(url, { cache: "no-store", signal: stop.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
}

export async function fetchDoc(id: string): Promise<ResearchDoc | null> {
  const own = (await get(`/api/research/${encodeURIComponent(id)}`)) as { doc?: unknown } | null;
  if (own?.doc) return readDoc(own.doc);
  const viaHelper = await get(`${HELPER_ORIGIN}/lanes/file/open/research/${encodeURIComponent(id)}.json`);
  if (viaHelper) return readDoc(viaHelper);
  const s = [...SAMPLES, SAMPLE_LIBRARY, SAMPLE_BUILDER].find((d) => (d as { id?: string }).id === id);
  return s ? readDoc(s) : null;
}

export function useResearchDoc(id: string): { doc: ResearchDoc | null; reached: boolean } {
  const [doc, setDoc] = useState<ResearchDoc | null>(null);
  const [reached, setReached] = useState(false);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last: ResearchDoc | null = null;
    const tick = async () => {
      const d = await fetchDoc(id);
      if (!live) return;
      setReached(true);
      if (d && (!last || d.updatedAt !== last.updatedAt || d.thinking.length !== last.thinking.length)) { last = d; setDoc(d); }
      timer = setTimeout(tick, last?.status === "done" ? 15_000 : 2_000);
    };
    void tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [id]);
  return { doc, reached };
}

export function useResearchList(): ResearchRow[] {
  const [rows, setRows] = useState<ResearchRow[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      const own = (await get("/api/research")) as { list?: ResearchRow[] } | null;
      let list = own?.list ?? [];
      if (!list.length) { const idx = (await get(`${HELPER_ORIGIN}/lanes/file/open/research/index.json`)) as { list?: ResearchRow[] } | null; list = idx?.list ?? []; }
      const seen = new Set(list.map((r) => r.id));
      const samples = [...SAMPLES, SAMPLE_BUILDER].map(readDoc).filter((d): d is ResearchDoc => !!d && !seen.has(d.id))
        .map((d) => ({ id: d.id, kind: d.kind, title: d.title, status: d.status, updatedAt: d.updatedAt, progress: 1, by: d.by, question: d.question, thesis: d.closing.thesis }));
      if (live) setRows([...list, ...samples]);
    })();
    return () => { live = false; };
  }, []);
  return rows;
}
