"use client";
/**
 * 🎬 SESSIONS item 1: J's Start session press. It writes one `session-start` press through the Helper (one row in
 * console-presses.json, which `agents/session-close.mjs` finds); a Helper from before that press takes it as a `note`
 * with target `session:<id>` instead, which the close script reads the same. Nothing else changes for J: the running
 * session is kept in this browser so Home can show it and open its page.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { sessionIdOf } from "./format";

export type Running = { id: string; name: string; at: string; sent: "press" | "note" | "no" };
type State = { running: Running | null; busy: boolean; error: string | null };

const KEY = "polio.session.running";
const read = (): Running | null => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Running | null; return v && typeof v.id === "string" && typeof v.at === "string" ? v : null; } catch { return null; }
};

export const useSessionRun = create<State>(() => ({ running: typeof window === "undefined" ? null : read(), busy: false, error: null }));
if (typeof window !== "undefined") {
  useSessionRun.subscribe((s) => { try { if (s.running) localStorage.setItem(KEY, JSON.stringify(s.running)); else localStorage.removeItem(KEY); } catch { /* this tab only */ } });
}

async function press(body: Record<string, unknown>): Promise<{ ok: boolean; unknownKind: boolean }> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    if (r.ok) return { ok: true, unknownKind: false };
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    return { ok: false, unknownKind: r.status === 400 && /does not know the press/i.test(j.error ?? "") };
  } catch { return { ok: false, unknownKind: false }; }
}

/** Start a session now. The name is optional; with none it is the day and time. */
export async function startSession(name?: string, now = Date.now()): Promise<Running> {
  const at = new Date(now);
  const id = sessionIdOf(now);
  const words = (name ?? "").trim() || `Session of ${at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  useSessionRun.setState({ busy: true, error: null });
  let sent: Running["sent"] = "no";
  const first = await press({ kind: "session-start", target: `session:${id}`, text: words });
  if (first.ok) sent = "press";
  else if (first.unknownKind) {
    const second = await press({ kind: "note", target: `session:${id}`, text: `🎬 Session started: ${words}` });
    if (second.ok) sent = "note";
  }
  const running: Running = { id, name: words, at: at.toISOString(), sent };
  useSessionRun.setState({ running, busy: false, error: sent === "no" ? "The Helper is not answering: the session is kept here; the coordinator can close it with --since." : null });
  return running;
}

/** Forget the running session here (the coordinator's close is what really ends it). */
export const forgetSession = () => useSessionRun.setState({ running: null, error: null });
