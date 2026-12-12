"use client";
/**
 * 📈 TOKENGRAPH: one shared read of every chat's steps (GET /api/lanes/tokens on this PC, the helper's
 * /lanes/tokens from the live Builder), polled every 5 s while anything on the page shows it, never twice at once.
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";
import type { TokenChat, TokensRead } from "./tokenLay";

/* 📈 TOKENRISE (J, 8 Dec: "update frequently"): 5 s; the feed reads only what was appended since the last read. */
const EVERY_MS = 5_000;
type S = { read: TokensRead | null; byId: Record<string, TokenChat> };
export const useTokenStore = create<S>(() => ({ read: null, byId: {} }));

let users = 0, timer: number | null = null, busy = false;

/** For tests: put a read in place of the feed (window.__tokengraph.seed(read)). */
export function seedTokens(read: TokensRead) {
  useTokenStore.setState({ read, byId: read.ok ? Object.fromEntries(read.chats.map((c) => [c.id, c])) : {} });
}

const seeded = () => typeof window !== "undefined" && !!(window as unknown as { __tokengraphSeeded?: boolean }).__tokengraphSeeded;
async function pull() {
  if (busy || seeded()) return;
  busy = true;
  try {
    /* 📊 USAGEPANES (J, 9 Dec: "the failing usage live chart"): the live Builder's own route answers "no chats" (it has
       no transcripts), which used to end the read before the Helper on J's PC was asked; an empty read now asks the next
       door and is kept only when no door has a chat. */
    let empty: TokensRead | null = null;
    for (const url of ["/api/lanes/tokens", `${HELPER_ORIGIN}/lanes/tokens`]) {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) continue;
        const j = (await r.json()) as TokensRead;
        if (seeded()) return; // a test put its own read in while this one was on its way
        if (j && j.ok && j.chats.length) { seedTokens(j); return; }
        if (j && j.ok) empty = j;
      } catch { /* the next door */ }
    }
    if (empty) seedTokens(empty);
    else if (!useTokenStore.getState().read) useTokenStore.setState({ read: { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered." } });
  } finally { busy = false; }
}

/** Keep the shared read fresh while the calling part is on the page. */
export function useTokensLive() {
  React.useEffect(() => {
    if (typeof window !== "undefined") (window as unknown as { __tokengraph?: unknown }).__tokengraph = { seed: (r: TokensRead) => { (window as unknown as { __tokengraphSeeded?: boolean }).__tokengraphSeeded = true; seedTokens(r); } };
    users += 1;
    if (users === 1) { void pull(); timer = window.setInterval(() => { if (!document.hidden) void pull(); }, EVERY_MS); }
    return () => { users -= 1; if (users === 0 && timer !== null) { window.clearInterval(timer); timer = null; } };
  }, []);
}
