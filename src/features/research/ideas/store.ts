"use client";
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pressText, type Idea } from "./ideas";

/** His checks, kept in this browser. `sent: false` = the Helper has not had this press yet. */
export type Check = { on: boolean; sent: boolean; report: string; kind: Idea["kind"]; index: number; text: string };
const KEY = "polio.research.ideas";

function load(): Record<string, Check> {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}

export const useIdeas = create<{ checks: Record<string, Check> }>(() => ({ checks: {} }));

function keep(key: string, c: Check | null) {
  const checks = { ...useIdeas.getState().checks };
  if (c) checks[key] = c; else delete checks[key];
  useIdeas.setState({ checks });
  try { localStorage.setItem(KEY, JSON.stringify(checks)); } catch { /* this visit only */ }
}

/* One press at a time, in the order he made them, so a queue and its un-queue never cross. Each gets `SEND_MS`, so a Helper that hangs cannot hold up the rest. */
const SEND_MS = 10_000;
let line: Promise<void> = Promise.resolve();
const waiting = new Set<Check>();

function send(key: string, c: Check) {
  if (waiting.has(c)) return;
  waiting.add(c);
  line = line.then(async () => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), SEND_MS);
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "note", target: "idea-queue", text: pressText(c, c.on) }), signal: stop.signal });
      /* A newer press on the same idea replaces this one: leave it to send itself. */
      if (r.ok && useIdeas.getState().checks[key] === c) keep(key, c.on ? { ...c, sent: true } : null);
    } catch { /* the Helper is off: it stays "not sent yet" and goes next time */ }
    finally { clearTimeout(timer); waiting.delete(c); }
  });
}

export function toggle(i: Idea) {
  const c: Check = { on: !useIdeas.getState().checks[i.key]?.on, sent: false, report: i.report, kind: i.kind, index: i.index, text: i.text };
  keep(i.key, c);
  send(i.key, c);
}

/** Read what was kept, then try again whatever never reached the Helper. */
let read = false;
export function wake() {
  /* Read once: reading again would make each waiting press look new and send it twice. */
  if (!read) { read = true; useIdeas.setState({ checks: load() }); }
  for (const [k, c] of Object.entries(useIdeas.getState().checks)) if (!c.sent) send(k, c);
}
