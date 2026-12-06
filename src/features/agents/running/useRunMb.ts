"use client";
/**
 * 🖥 CPANEL6 (J, 6 Dec: "i want the MB information to run in each chat"): each chat pane's own memory, live, from the
 * Helper's list of chat programs (the same read "Running on this PC" makes). One shared poll for every pane, started by
 * the first pane that asks and stopped with the last one.
 */
import * as React from "react";
import { readRunningNow } from "./RunningOnPc";
import { mbOfChat } from "./running";

const EVERY_MS = 15_000;
let latest: Awaited<ReturnType<typeof readRunningNow>> = null;
let timer: ReturnType<typeof setInterval> | null = null;
const subs = new Set<() => void>();

async function poll() {
  latest = await readRunningNow();
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  if (!timer) { void poll(); timer = setInterval(() => void poll(), EVERY_MS); }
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
