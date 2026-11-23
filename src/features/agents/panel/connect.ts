"use client";
/**
 * QUOTE, part A (J, 2026-11-15: "not connecting at all because I think i dont have the pair code access anymore"):
 * what the panel says about the connection, honestly.
 *
 *   · before the first read of the chats comes back, it says "Reading the chats…", never that the helper is off;
 *   · "paired" on the button means THIS browser can send: the Helper's own frame says so (`pair-state` from the
 *     dock), not only `/health`, which is true when any browser ever paired;
 *   · Chrome refusing the Builder access to 127.0.0.1 is told apart from a Helper that is off, as far as the browser
 *     says (the Permissions API's `local-network-access`).
 *
 * Pure words and a small store; the panel (`AgentsLeft.tsx`) and the manager draw them.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";

/** What the Helper's frame said of this browser: "pair" a token is needed, "live" its stream is open. */
export type FramePair = "unknown" | "pair" | "live" | "down";
/** What Chrome says of reaching the PC: "denied" is the block J must lift; "unknown" the browser does not say. */
export type LocalAccess = "granted" | "prompt" | "denied" | "unknown";

export interface Connect {
  frame: FramePair;
  /** A send came back 401: this browser is not paired, whatever the frame said. */
  refused: boolean;
  /** J pressed Pair: the Helper's own page stands in the panel until pairing succeeds. */
  pairing: boolean;
  access: LocalAccess;
}
export const useConnect = create<Connect>(() => ({ frame: "unknown", refused: false, pairing: false, access: "unknown" }));

export const READING_WORDS = "Reading the chats…";
export const NOT_PAIRED_WORDS = "This browser is not paired with your PC";
export const BLOCKED_WORDS = "Chrome is not letting the Builder reach your PC: press the icon left of the address, Local network access, Allow.";

/*
 * 🪶 SLIM (J, 22 Nov: "it says not connected but below its looking like it is"): the "not answering" state says one
 * thing. The Helper is off, and the rows under the line are the copy this browser kept: how old they are is said
 * once, on that line, and the rows are dimmed while it is true.
 */
export const OFF_WORDS = "Helper off";
/** "rows from 3 min ago": the age of the kept rows, once. */
export const rowsFromWords = (age: string) => `rows from ${age}`;
/** The kept rows are old enough to say so (and to dim): read more than 30 s ago. */
export const ROWS_STALE_MS = 30_000;
export const rowsStale = (readAt: number, now: number) => readAt > 0 && now - readAt > ROWS_STALE_MS;

/** The Pair strip shows when this browser cannot send: the frame says pair, or a send was refused. */
export const needsPair = (c: Pick<Connect, "frame" | "refused">) => c.frame === "pair" || c.refused;
/** Green means this browser can send: the Helper says paired AND its frame here is live. */
export const canSend = (helperState: string, c: Pick<Connect, "frame" | "refused">) => helperState === "paired" && c.frame === "live" && !c.refused;

/**
 * The words for an empty chats list, by what is known. `asked` false: no read has come back yet.
 * `blocked`: Chrome said no, told with the setting's name this Chrome has (`name`, else the one last read), so the
 * list and the strip above it never name two settings (AGENTCHECK, 22 Nov). Otherwise the helper is off (or the feed is empty).
 */
export function emptyWords(o: { asked: boolean; helperState: string; access: LocalAccess; reached: boolean; name?: AccessName }): string {
  if (o.access === "denied") return blockedWords(o.name ?? useAllow.getState().name);
  if (o.access === "prompt" && o.asked && o.helperState === "off") return ASK_WORDS;
  if (!o.asked || o.helperState === "checking") return READING_WORDS;
  if (o.reached) return "No chats yet: the helper has no lanes.json on this PC.";
  return "The chats are listed on your PC, and the helper isn't answering. Start it with the button at the top of this panel.";
}

/** The button's words, with this browser's pairing in them. */
export function sendWords(helperState: string, c: Pick<Connect, "frame" | "refused">): string {
  if (helperState === "off") return "Helper not answering";
  if (helperState === "checking") return "Asking the helper";
  if (canSend(helperState, c)) return "Helper on, paired and answering";
  if (needsPair(c)) return "Helper on and answering; this browser is not paired";
  return helperState === "paired" ? "Helper on and answering; pairing of this browser not known yet" : "Helper on and answering, not paired";
}

/*
 * REACH (J, 2026-11-16: "my new pairing option is not in this pane"): a failed read of the Helper is told apart three
 * ways, by Chrome's own answer read again after every failed read.
 *
 *   · Chrome says `granted`, or gives no answer: the Helper is off (Start the helper);
 *   · Chrome says `denied`: the block J must lift by hand;
 *   · Chrome says `prompt`: Chrome has not yet let the Builder reach this PC (no question was shown, or it was put
 *     away). One Allow press asks again so Chrome can show its own question; still not given, the way by hand; a
 *     browser that is not Chrome itself and never asks gets one line: open the Builder in Chrome.
 *
 * The names (developer.chrome.com, "Local Network Access", read 16 Nov 2026): since Chrome 145 the one permission
 * `local-network-access` is two, `loopback-network` (127.0.0.1, the Helper) and `local-network` (the LAN); the old
 * name stays as an alias that answers for both. Site settings call them "Loopback network" and "Local network".
 */

/** The permission names, newest first: the Helper is on the loopback address, so `loopback-network` where known. */
export const ACCESS_NAMES = ["loopback-network", "local-network-access"] as const;
export type AccessName = (typeof ACCESS_NAMES)[number];
/** What Chrome's site settings call each, for the way by hand. */
export const SETTING_NAME: Record<AccessName, string> = { "loopback-network": "Loopback network", "local-network-access": "Local network access" };

/** The three things a failed read can mean. */
export type ReachCase = "off" | "blocked" | "ask";
/** `granted` or no answer: the Helper is off. `denied`: blocked. `prompt`: Chrome has not been asked yet, or the question went away. */
export const reachCase = (access: LocalAccess): ReachCase => (access === "denied" ? "blocked" : access === "prompt" ? "ask" : "off");

export const ASK_WORDS = "Chrome has not yet allowed the Builder to reach this PC. Your helper may well be on: press Allow, then say yes to Chrome.";
/** After Allow changed nothing, in Chrome itself: the way by hand, with the setting's real name. */
export const byHandWords = (name: AccessName) => `Chrome did not ask. Press the icon left of the address, then Site settings, set ${SETTING_NAME[name]} to Allow, and come back here.`;
/** After Allow changed nothing, in a browser that is not Chrome itself (an app's own browser pane never asks). */
export const OPEN_IN_CHROME_WORDS = "This browser cannot let the Builder reach your PC. Open the Builder in Chrome itself.";
/** The blocked words with the setting's real name (BLOCKED_WORDS keeps the old name's words). */
export const blockedWords = (name: AccessName) => (name === "local-network-access" ? BLOCKED_WORDS : `Chrome is not letting the Builder reach your PC: press the icon left of the address, Site settings, ${SETTING_NAME[name]}, Allow.`);

type Brands = { userAgentData?: { brands?: { brand: string }[] } };
/** Chrome itself (not Chromium inside an app, not headless): its brands say "Google Chrome". */
export function isChromeItself(nav: Brands | undefined = typeof navigator === "undefined" ? undefined : (navigator as unknown as Brands)): boolean {
  return !!nav?.userAgentData?.brands?.some((b) => b.brand === "Google Chrome");
}

/** What the Allow press found: not pressed, asking, the way by hand, or open in Chrome. */
export type AllowAfter = "none" | "asking" | "by-hand" | "open-in-chrome";
export const useAllow = create<{ after: AllowAfter; name: AccessName }>(() => ({ after: "none", name: "local-network-access" }));

/** What the strip says when Chrome has not allowed, by what the Allow press found. */
export function askWords(after: AllowAfter, name: AccessName): string {
  if (after === "by-hand") return byHandWords(name);
  if (after === "open-in-chrome") return OPEN_IN_CHROME_WORDS;
  return ASK_WORDS;
}

/* The permission's own `change` event: the strip clears by itself the moment J allows. */
const watched = new Set<string>();
const changeHearers = new Set<(v: LocalAccess) => void>();
/** Hear Chrome's answer change (J allowed in its question or in site settings). Returns the stop. */
export function onAccessChange(fn: (v: LocalAccess) => void): () => void { changeHearers.add(fn); return () => { changeHearers.delete(fn); }; }

const stateOf = (s: string): LocalAccess => (s === "granted" || s === "denied" || s === "prompt" ? s : "unknown");

/** Chrome's own answer, where it gives one: `loopback-network` first, then the old name. Never throws. */
export async function readAccess(): Promise<LocalAccess> {
  const p = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { permissions?: Permissions }).permissions;
  if (!p?.query) return "unknown";
  for (const name of ACCESS_NAMES) {
    let s: PermissionStatus;
    try { s = await p.query({ name: name as PermissionName }); } catch { continue; /* this browser does not know the name */ }
    const v = stateOf(s.state);
    if (useAllow.getState().name !== name) useAllow.setState({ name });
    if (!watched.has(name)) {
      watched.add(name);
      s.addEventListener?.("change", () => {
        const now = stateOf(s.state);
        useConnect.setState({ access: now });
        if (now === "granted") useAllow.setState({ after: "none" });
        changeHearers.forEach((f) => f(now));
      });
    }
    useConnect.setState({ access: v });
    return v;
  }
  return "unknown";
}

/**
 * The Allow press (a real click: Chrome shows its question only after one). It asks the Helper again, a read of
 * `/health` and nothing else, so Chrome can put its question; then reads Chrome's answer again. Still not given:
 * the way by hand in Chrome itself, else "open the Builder in Chrome". `again` is the panel's own re-read of the Helper.
 */
export async function pressAllow(again: () => Promise<unknown>): Promise<LocalAccess> {
  useAllow.setState({ after: "asking" });
  try { await fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store" }); } catch { /* Chrome said no, or its question is up */ }
  const v = await readAccess();
  await again();
  if (v === "granted") { useAllow.setState({ after: "none" }); return v; }
  useAllow.setState({ after: isChromeItself() ? "by-hand" : "open-in-chrome" });
  return v;
}

/** The message the dock sends its parent (helper/dock/dock.ts). */
export const isPairState = (d: unknown): d is { source: "polio-dock"; kind: "pair-state"; state: FramePair } => {
  const x = d as { source?: unknown; kind?: unknown; state?: unknown } | null;
  return !!x && x.source === "polio-dock" && x.kind === "pair-state" && (x.state === "pair" || x.state === "live" || x.state === "down");
};

/** Hear the Helper's frame say whether this browser is paired; pairing put away once it is. Returns the stop. */
export function hearPairing(frame: HTMLIFrameElement): () => void {
  const on = (e: MessageEvent) => {
    if (e.origin !== HELPER_ORIGIN || !frame.contentWindow || e.source !== frame.contentWindow || !isPairState(e.data)) return;
    const state = e.data.state;
    useConnect.setState((c) => ({ frame: state, refused: state === "live" ? false : c.refused, pairing: state === "live" ? false : c.pairing }));
  };
  window.addEventListener("message", on);
  return () => window.removeEventListener("message", on);
}

export const startPairing = () => useConnect.setState({ pairing: true });
export const stopPairing = () => useConnect.setState({ pairing: false });
/** A send came back 401: show the Pair strip. */
export const sendRefused = () => useConnect.setState({ refused: true });
