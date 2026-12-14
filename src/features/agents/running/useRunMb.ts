"use client";
/**
 * 🖥 CPANEL6 (J, 6 Dec: "i want the MB information to run in each chat"): each chat pane's own memory, live, from the
 * Helper's list of chat programs (the same read "Running on this PC" makes). One shared poll for every pane, started by
 * the first pane that asks and stopped with the last one.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { readRunningNow } from "./RunningOnPc";
import { jobName, mbOfChat } from "./running";

/* 🪧 PANESTATUS (J, 7 Dec: "it should update as fast as possible before getting unnecessary"): the numbers come from
   chats-now.json, which Pleo's idle watch writes once a minute; a read every 10 s shows a new minute's number within
   10 s for one small local GET (the Helper reads one file, a few KB), shared by every pane. Faster reads would only
   read the same file again. */
export const EVERY_MS = 10_000;
let latest: Awaited<ReturnType<typeof readRunningNow>> = null;
let timer: number | null = null;
const subs = new Set<() => void>();

let reading = false;
/** One read at a time; a read that failed keeps the last good numbers (⚡ GROUNDWORK: it blanked the memory on every pane). */
async function poll() {
  if (reading) return;
  reading = true;
  try { const r = await readRunningNow(); if (r) { latest = r; subs.forEach((f) => f()); } } catch { /* the next read */ } finally { reading = false; }
}
function subscribe(f: () => void) {
  subs.add(f);
  if (!timer) { void poll(); timer = shownInterval(() => void poll(), EVERY_MS); }
  return () => {
    subs.delete(f);
    if (!subs.size && timer) { clearInterval(timer); timer = null; }
  };
}

export function useRunMb(chatId: string): number | null {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => subscribe(tick), []);
  return mbOfChat(latest, chatId);
}

/** 🧩 CPANELQ (J, 9 Dec: "on hover of that stop button i wanna see MB used or process mini task manager"): the chat's
    own programs and the test servers they started, from the same shared read. */
export type RunPart = { pid: number; what: string; mb: number };
export function useRunParts(chatId: string): RunPart[] {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => subscribe(tick), []);
  if (!latest || !chatId) return [];
  const mine = latest.chats.filter((c) => c.chat === chatId);
  const pids = new Set(mine.map((c) => c.pid));
  return [
    ...mine.map((c) => ({ pid: c.pid, what: c.running.length ? `Claude chat · ${c.running.join(", ")}` : `Claude chat · ${c.status || "program"}`, mb: c.mb })),
    // 🖥 PROCVIEW: every job the chat started (test servers, builds, shells, test browsers), heaviest first
    ...latest.jobs.filter((j) => j.owner !== null && pids.has(j.owner)).sort((a, b) => b.mb - a.mb).map((j) => ({ pid: j.pid, what: jobName(j, true), mb: j.mb })),
  ];
}
