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

/** The Pair strip shows when this browser cannot send: the frame says pair, or a send was refused. */
export const needsPair = (c: Pick<Connect, "frame" | "refused">) => c.frame === "pair" || c.refused;
/** Green means this browser can send: the Helper says paired AND its frame here is live. */
export const canSend = (helperState: string, c: Pick<Connect, "frame" | "refused">) => helperState === "paired" && c.frame === "live" && !c.refused;

/**
 * The words for an empty chats list, by what is known. `asked` false: no read has come back yet.
 * `blocked`: Chrome said no. Otherwise the helper is off (or the feed is empty).
 */
export function emptyWords(o: { asked: boolean; helperState: string; access: LocalAccess; reached: boolean }): string {
  if (o.access === "denied") return BLOCKED_WORDS;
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

/** Chrome's own answer, where it gives one. Never throws. */
export async function readAccess(): Promise<LocalAccess> {
  try {
    const p = (navigator as Navigator & { permissions?: Permissions }).permissions;
    if (!p?.query) return "unknown";
    const s = await p.query({ name: "local-network-access" as PermissionName });
    const v = s.state === "granted" || s.state === "denied" || s.state === "prompt" ? s.state : "unknown";
    useConnect.setState({ access: v });
    return v;
  } catch { return "unknown"; }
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
