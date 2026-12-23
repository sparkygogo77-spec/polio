"use client";
/**
 * 📈 TOKENGRAPH: one shared read of every chat's steps (GET /api/lanes/tokens on this PC, the helper's
 * /lanes/tokens from the live Builder), polled every 5 s while anything on the page shows it, never twice at once.
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";
import { pollHelper } from "../since";
import { cleanChat, type TokenChat, type TokensRead } from "./tokenLay";

/* 📈 TOKENRISE (J, 8 Dec: "update frequently"): 5 s; the feed reads only what was appended since the last read. */
const EVERY_MS = 5_000;
type S = { read: TokensRead | null; byId: Record<string, TokenChat> };
export const useTokenStore = create<S>(() => ({ read: null, byId: {} }));

const lastSeen = new Map<string, number>();
let users = 0, stop: (() => void) | null = null;

/** For tests: put a read in place of the feed (window.__tokengraph.seed(read)). */
export function seedTokens(read: TokensRead) {
  if (read.ok) read = { ...read, now: Number.isFinite(read.now) ? read.now : Date.now(), chats: read.chats.map(cleanChat).sort((a, b) => a.id.localeCompare(b.id)) };
  useTokenStore.setState({ read, byId: read.ok ? Object.fromEntries(read.chats.map((c) => [c.id, c])) : {} });
}

const seeded = () => typeof window !== "undefined" && !!(window as unknown as { __tokengraphSeeded?: boolean }).__tokengraphSeeded;
// A partial token read must not blank a line while the Helper rewrites its snapshot.
function applyPoll(read: Extract<TokensRead, { ok: true }>) {
  const now = Date.now();
  const chats = new Map(read.chats.map(c => [c.id, c]));
  for (const c of chats.values()) if (c.steps?.length) lastSeen.set(c.id, now);
  for (const c of Object.values(useTokenStore.getState().byId)) {
    if (chats.get(c.id)?.steps?.length) continue;
    if (now - (lastSeen.get(c.id) ?? 0) <= 3 * EVERY_MS) chats.set(c.id, c);
    else lastSeen.delete(c.id);
  }
  seedTokens({ ...read, chats: [...chats.values()] });
}

let stickyUrl: string | null = null;

/** False when neither door answered (the next read then waits longer). */
async function pull(signal: AbortSignal): Promise<boolean> {
  if (seeded()) return true;
    /* 📊 USAGEPANES (J, 9 Dec) + GRAPH-FLICKER FIX (J, 22 Dec: "graph is tweakin its swtiching between differnt ones"):
       Keep a sticky preferred endpoint once one responds with chats so polls never ping-pong between
       /api/lanes/tokens and the local Helper (which caused the chart to swap datasets every 5s). */
    const baseUrls = ["/api/lanes/tokens", `${HELPER_ORIGIN}/lanes/tokens`];
    const urls = stickyUrl ? [stickyUrl, ...baseUrls.filter(u => u !== stickyUrl)] : baseUrls;
    let empty: TokensRead | null = null;
    for (const url of urls) {
      try {
        const r = await fetch(url, { cache: "no-store", signal });
        if (!r.ok) continue;
        const j = (await r.json()) as TokensRead;
        if (seeded()) return true; // a test put its own read in while this one was on its way
        if (j && j.ok && j.chats.length) { stickyUrl = url; applyPoll(j); return true; }
        if (j && j.ok) empty = j;
      } catch { /* the next door */ }
      if (signal.aborted) return false;
    }
    if (empty?.ok && !Object.keys(useTokenStore.getState().byId).length) applyPoll(empty);
    else if (!useTokenStore.getState().read) useTokenStore.setState({ read: { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered." } });
    return !!empty;
}

/** Keep the shared read fresh while the calling part is on the page. */
export function useTokensLive() {
  React.useEffect(() => {
    if (typeof window !== "undefined") (window as unknown as { __tokengraph?: unknown }).__tokengraph = { seed: (r: TokensRead) => { (window as unknown as { __tokengraphSeeded?: boolean }).__tokengraphSeeded = true; seedTokens(r); } };
    users += 1;
    if (users === 1) stop = pollHelper(pull, { every: EVERY_MS });
    return () => { users -= 1; if (users === 0) { stop?.(); stop = null; } };
  }, []);
}
