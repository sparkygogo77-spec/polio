"use client";
import { useEffect, useState } from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { readSession, type SessionDoc } from "./format";
import SAMPLE from "./sample.json";

/**
 * A session's record: the Helper's read-only file route (`/lanes/file/sessions/<id>.json`, the door 🎬 SESSIONS asks
 * the Helper for in its handover), read again every 20 s while the session is open; else the built-in sample, the
 * session of 6 Dec 2026, so the page always has something real to show. `sample` says which it is.
 */
export const SAMPLE_DOC = readSession(SAMPLE) as SessionDoc;
const WAIT_MS = 3000;

async function get(url: string): Promise<unknown> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), WAIT_MS);
  try { const r = await fetch(url, { cache: "no-store", signal: stop.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
}

export async function fetchSession(id: string): Promise<SessionDoc | null> {
  if (!/^[a-z0-9-]{1,60}$/i.test(id)) return null;
  return readSession(await get(`${HELPER_ORIGIN}/lanes/file/sessions/${encodeURIComponent(id)}.json`));
}

/** The newest session the Helper has a record of, from `sessions/index.json`. */
async function newestId(): Promise<string | null> {
  const idx = (await get(`${HELPER_ORIGIN}/lanes/file/sessions/index.json`)) as { list?: { id?: string }[] } | null;
  return idx?.list?.[0]?.id ?? null;
}

export function useSession(id: string | null): { doc: SessionDoc; sample: boolean; reached: boolean } {
  const [state, setState] = useState<{ doc: SessionDoc | null; reached: boolean }>({ doc: null, reached: false });
  useEffect(() => {
    let live = true, timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      const want = id ?? (await newestId());
      const d = want ? await fetchSession(want) : null;
      if (!live) return;
      setState((s) => ({ doc: d ?? s.doc, reached: true }));
      if (!d || d.status === "open") timer = setTimeout(tick, 20_000);
    };
    void tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [id]);
  return state.doc ? { doc: state.doc, sample: false, reached: state.reached } : { doc: SAMPLE_DOC, sample: true, reached: state.reached };
}
