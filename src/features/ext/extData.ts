"use client";
/**
 * 🛰 EXTPANEL: what the Builder knows of the outside models (Ergo, Gemini, …) that 🔌 EXTRUN's runner drives, read
 * from the Helper's GET /ext (helper/server/ext.ts). One store, one poll while a panel or chip is drawn: every 1.5 s
 * while one of them works, every 8 s otherwise, nothing while the browser tab is hidden.
 *
 * The look (colour, size, which parts show) is J's per browser (localStorage); the model's settings (model id, region,
 * cap, steps, system prompt) live on his PC through the Helper. Keys never: only "key set / not set".
 */
import * as React from "react";
import { create } from "zustand";
import { READ_WAIT_MS, backoffMs } from "../agents/since";
import { HELPER_ORIGIN } from "../agents/context";

export type ExtState = "idle" | "working" | "blocked" | "done";
export type ExtLogLine = { at: string; kind: "think" | "tool" | "msg" | "frame"; text: string; step: number | null };
export type ExtSettings = { model: string; region: string; capUSD: number | null; steps: number | null; systemPrompt: string };
export type ExtAgent = {
  agent: string; name: string; colour: string; model: string; state: ExtState; task: string; step: number; steps: number;
  tokensIn: number; tokensOut: number; costUSD: number; capUSD: number | null; startedAt: string | null; updatedAt: number | null;
  lastMessage: string; blockedReason: string; frameV: number | null;
  log: ExtLogLine[]; inbox: { at: string; from: string; text: string }[];
  settings: ExtSettings; keySet: boolean; runner: boolean;
};
export type BenchRow = { agent: string; name: string; model: string; seconds: number | null; costUSD: number | null; steps: number | null; faces: number | null; errors: number | null; error: string; pictures: string[] };
export type Bench = { rows: BenchRow[]; task: string; round: string; at: number | null };

type Store = { agents: ExtAgent[]; briefs: string[]; readAt: number; reached: boolean; bench: Bench | null; /** 🧳 GEMPACK: prompts for Gemini waiting for J's press. */ geminiWaits: number };
export const useExt = create<Store>(() => ({ agents: [], briefs: [], readAt: 0, reached: false, bench: null, geminiWaits: 0 }));

/** Plain fields only; anything odd is dropped, so a half-written file never breaks the panel. */
export function agentsOf(j: unknown): ExtAgent[] {
  const list = (j as { agents?: unknown })?.agents;
  return Array.isArray(list) ? list.filter((a): a is ExtAgent => !!a && typeof a === "object" && typeof (a as ExtAgent).agent === "string") : [];
}

export async function readExt(origin = HELPER_ORIGIN, signal: AbortSignal = AbortSignal.timeout(READ_WAIT_MS)): Promise<boolean> {
  try {
    const r = await fetch(`${origin}/ext`, { cache: "no-store", signal });
    if (!r.ok) { useExt.setState({ reached: false, readAt: Date.now() }); return false; }
    const j = await r.json();
    useExt.setState({ agents: agentsOf(j), briefs: Array.isArray(j?.briefs) ? j.briefs.filter((b: unknown) => typeof b === "string") : [], reached: true, readAt: Date.now(), geminiWaits: typeof j?.geminiWaits === "number" ? j.geminiWaits : 0 });
    return true;
  } catch { if (signal.reason === LEFT) return true; useExt.setState({ reached: false, readAt: Date.now() }); return false; }
}
export async function readBench(origin = HELPER_ORIGIN, signal: AbortSignal = AbortSignal.timeout(READ_WAIT_MS)): Promise<boolean> {
  try {
    const r = await fetch(`${origin}/ext/bench`, { cache: "no-store", signal });
    if (!r.ok) return false;
    const j = await r.json();
    useExt.setState({ bench: { rows: Array.isArray(j?.rows) ? j.rows : [], task: j?.task ?? "", round: j?.round ?? "extbench-1", at: j?.at ?? null } });
    return true;
  } catch { return false; /* keep what we had */ }
}

/** The next wait: quick while one works, slow when all rest, none while hidden. */
export const nextWait = (agents: ExtAgent[], visible: boolean) => (!visible ? null : agents.some((a) => a.state === "working") ? 1_500 : 8_000);

/** Why a read ended early: a newer one took its place, or the last panel left. */
const LEFT = "left";
let users = 0, timer: ReturnType<typeof setTimeout> | null = null, flying: AbortController | null = null, misses = 0;
const drop = () => { if (timer) clearTimeout(timer); timer = null; flying?.abort(LEFT); flying = null; };
/** 🧯 C123: one read at a time (the newest ask takes the place of the one on its way), slower while nothing answers. */
function step() {
  drop();
  if (!users) return;
  const visible = typeof document === "undefined" || document.visibilityState !== "hidden";
  const mine = (flying = new AbortController());
  void (visible ? readExt(HELPER_ORIGIN, AbortSignal.any([mine.signal, AbortSignal.timeout(READ_WAIT_MS)])) : Promise.resolve(true)).then((ok) => {
    if (flying !== mine) return;
    flying = null;
    misses = ok ? 0 : misses + 1;
    if (!users || timer) return; /* a `readSoon` already waiting keeps its place */
    timer = setTimeout(step, backoffMs(nextWait(useExt.getState().agents, visible) ?? 4_000, misses));
  });
}
/** Reads /ext while any panel or chip is drawn; one poll however many are. */
export function useExtPoll() {
  React.useEffect(() => {
    users++;
    if (users === 1) step();
    const wake = () => { if (document.visibilityState !== "hidden") step(); };
    document.addEventListener("visibilitychange", wake);
    return () => { users--; document.removeEventListener("visibilitychange", wake); if (!users) drop(); };
  }, []);
}
/** Read again now (after J's press), so the panel answers at once. */
export const readSoon = () => { if (timer) clearTimeout(timer); timer = users > 0 ? setTimeout(step, 250) : null; };

export type Said = { ok: true; j: Record<string, unknown> } | { ok: false; says: string };
export async function postExt(path: string, body: Record<string, unknown>, origin = HELPER_ORIGIN): Promise<Said> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 6000);
  try {
    const r = await fetch(`${origin}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as ({ ok?: boolean; error?: string } & Record<string, unknown>) | null;
    if (r.ok && j?.ok) { readSoon(); return { ok: true, j }; }
    return { ok: false, says: r.status === 404 && !j?.error ? "Not sent: the Helper on your PC is older than this Builder." : `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}.` };
  } catch { return { ok: false, says: "Not sent: the Polio Helper isn't answering on this PC." }; } finally { clearTimeout(t); }
}

export const frameUrl = (a: Pick<ExtAgent, "agent" | "frameV">, origin = HELPER_ORIGIN) => (a.frameV ? `${origin}/ext/${a.agent}/frame.png?v=${a.frameV}` : null);
export const picUrl = (rel: string, origin = HELPER_ORIGIN) => `${origin}/ext/pic?p=${encodeURIComponent(rel)}`;

/* ---------- words ---------- */
export const money = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n < 0.01 && n > 0 ? "<$0.01" : `$${n.toFixed(2)}`);
export const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
export const secs = (n: number | null) => (n === null ? "–" : n >= 3600 ? `${Math.floor(n / 3600)}h ${String(Math.round((n % 3600) / 60)).padStart(2, "0")}m` : n >= 60 ? `${Math.floor(n / 60)}m ${String(Math.round(n % 60)).padStart(2, "0")}s` : `${Math.round(n)}s`);
export const STATE_WORDS: Record<ExtState, string> = { idle: "resting", working: "working", blocked: "waiting", done: "finished" };
export const STATE_COLOUR: Record<ExtState, string> = { idle: "#9aa7bd", working: "#3ef08a", blocked: "#ffb020", done: "#7cc8ff" };
export const KIND_MARK: Record<ExtLogLine["kind"], string> = { think: "💭", tool: "🔧", msg: "💬", frame: "🖼" };
/** "06 30": J's short time. */
export const clock = (iso: string) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? `${String(d.getHours()).padStart(2, "0")} ${String(d.getMinutes()).padStart(2, "0")}` : ""; };
/** Step share 0..1, or null with no cap. */
export const stepShare = (a: Pick<ExtAgent, "step" | "steps">) => (a.steps > 0 ? Math.min(1, a.step / a.steps) : null);
/** What it is waiting on, in his words. */
export const waitWords = (a: Pick<ExtAgent, "state" | "blockedReason" | "keySet" | "runner" | "name">) =>
  !a.keySet ? `${a.name} has no key on this PC yet` : a.state === "blocked" ? a.blockedReason || "waiting on something outside" : !a.runner ? "the runner isn't on this PC yet" : "";

/** 🏛 LIBRARY (J, 4 Dec: "i dont have them connected and its in the way"): a model with no key or no runner is not shown. */
export const isConnected = (a: Pick<ExtAgent, "keySet" | "runner">) => a.keySet && a.runner;

/* ---------- J's look, per browser ---------- */
export type Parts = { frame: boolean; log: boolean; task: boolean; stats: boolean };
export type Look = { colour: string; size: "s" | "m" | "l"; show: Parts };
export const SIZE_W: Record<Look["size"], number> = { s: 300, m: 380, l: 520 };
const LOOK_KEY = "polio.ext.look";
const DEFAULT_PARTS: Parts = { frame: true, log: true, task: true, stats: true };
type LookStore = { looks: Record<string, Partial<Look>>; set: (agent: string, l: Partial<Look>) => void };
const loadLooks = (): Record<string, Partial<Look>> => { try { const v = JSON.parse(localStorage.getItem(LOOK_KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
export const useLooks = create<LookStore>((set, get) => ({
  looks: typeof window === "undefined" ? {} : loadLooks(),
  set: (agent, l) => {
    const looks = { ...get().looks, [agent]: { ...get().looks[agent], ...l } };
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(looks)); } catch { /* private window: this visit only */ }
    set({ looks });
  },
}));
export function lookOf(looks: Record<string, Partial<Look>>, a: Pick<ExtAgent, "agent" | "colour">): Look {
  const l = looks[a.agent] ?? {};
  return { colour: typeof l.colour === "string" && /^#[0-9a-f]{6}$/i.test(l.colour) ? l.colour : a.colour, size: l.size === "s" || l.size === "l" ? l.size : "m", show: { ...DEFAULT_PARTS, ...(l.show ?? {}) } };
}
