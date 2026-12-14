"use client";
/** 📱 PHONEBUILD: how the phone's pages read the PC and press on it. One small read every few seconds, only while shown. */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../agents/context";
import { pictureUrl } from "../../agents/lanes";
import { levelOfScore, verdictPress } from "../../verdict/verdictRules";
import { homeOf, type HomeFeed } from "./homeFeed";

const READ_MS = 5000;
type Now = { home: HomeFeed | null; /** "" while it answers. */ off: string; asked: boolean };
export const usePhone = create<Now>()(() => ({ home: null, off: "", asked: false }));

/** Through the phone's door the small feed; on the PC itself the Helper's whole one, cut the same way. */
let road: "door" | "helper" | null = null, last = "", reading = false;
export async function readPhone(): Promise<void> {
  if (reading) return;
  reading = true;
  try {
    if (road !== "helper") {
      const r = await fetch("/phone/home/feed", { cache: "no-cache" }).catch(() => null);
      if (r?.status === 401) { window.location.href = "/phone"; return; }
      if (r?.ok && /json/.test(r.headers.get("content-type") ?? "")) {
        road = "door";
        const text = await r.text();
        if (text !== last) { last = text; usePhone.setState({ home: (JSON.parse(text) as { home: HomeFeed }).home, off: "", asked: true }); } else usePhone.setState({ off: "", asked: true });
        return;
      }
      if (road === "door") throw new Error("off");
    }
    const r = await fetch(`${HELPER_ORIGIN}/lanes`, { cache: "no-store" });
    if (!r.ok) throw new Error("off");
    road = "helper";
    const j = (await r.json()) as { feed?: unknown; presses?: unknown[] };
    usePhone.setState({ home: homeOf(j.feed, Array.isArray(j.presses) ? j.presses : []), off: "", asked: true });
  } catch { usePhone.setState({ off: "Your PC does not answer. Is it on, and Tailscale connected?", asked: true }); } finally { reading = false; }
}
export function usePhoneFeed(): Now {
  React.useEffect(() => {
    const go = () => { if (document.visibilityState !== "hidden") void readPhone(); };
    go();
    const t = setInterval(go, READ_MS);
    document.addEventListener("visibilitychange", go);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, []);
  return usePhone();
}

/** A press on the PC. "" when it landed, else why not. */
export async function press(path: string, body: Record<string, unknown>): Promise<string> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? "" : `Not sent: ${j?.error ?? `your PC answered ${r.status}`}`;
  } catch { return "Not sent: your PC did not answer."; } finally { clearTimeout(t); }
}
export const fileUrl = (picture: string) => pictureUrl(`${HELPER_ORIGIN}/lanes/file`, picture);
export const modelUrl = (path: string, project = "lanterns") => `${HELPER_ORIGIN}/projects/model?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;

/* ---- scores not sent yet: the same store, key and shape 🎚 RATESEND keeps on the PC ---- */
const DRAFTS = "polio.round.drafts", SENT = "polio.phone.sent";
export type Draft = { score?: number; words?: string; at: number };
type Drafts = Record<string, Record<string, Draft>>;
function kept<T>(k: string, none: T): T { if (typeof window === "undefined") return none; try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T | null) ?? none; } catch { return none; } }
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a private window: kept until the page closes */ } };
export const useScores = create<{ all: Drafts; sent: string[] }>()(() => ({ all: kept<Drafts>(DRAFTS, {}), sent: kept<string[]>(SENT, []) }));
export function draft(round: string, option: string, patch: Partial<Draft> | null) {
  const all = { ...useScores.getState().all }, mine = { ...(all[round] ?? {}) };
  if (patch) mine[option] = { ...mine[option], ...patch, at: Date.now() }; else delete mine[option];
  if (Object.keys(mine).length) all[round] = mine; else delete all[round];
  useScores.setState({ all });
  keep(DRAFTS, all);
}
export function markSent(id: string) {
  const sent = [...useScores.getState().sent.filter((x) => x !== id), id].slice(-200);
  useScores.setState({ sent });
  keep(SENT, sent);
}
/** One Send for the round: his picks (every 10; on a single one the newest) first, then every score. A row leaves the drafts as it lands. */
export async function sendScores(round: string, several: boolean): Promise<string> {
  const rows = Object.entries(useScores.getState().all[round] ?? {});
  if (!rows.length) return "Give one a score first.";
  const tens = rows.filter(([, d]) => d.score === 10).sort((a, b) => b[1].at - a[1].at), picks = new Set((several ? tens : tens.slice(0, 1)).map(([k]) => k));
  for (const [option, d] of [...rows].sort((a, b) => Number(picks.has(b[0])) - Number(picks.has(a[0])))) {
    const words = (d.words ?? "").trim();
    if (picks.has(option)) { const why = await press("/lanes/press", { kind: "choose", target: round, option }); if (why) return why; }
    const why = await press("/lanes/press", verdictPress(round, option, picks.has(option) ? "pick" : d.score ? levelOfScore(d.score) : "again", words, [], d.score));
    if (why) return why;
    draft(round, option, null);
  }
  markSent(round);
  return "";
}
