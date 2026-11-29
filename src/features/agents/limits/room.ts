/**
 * 🎚️ CHATS (J, 22 Nov: "the limit should be draggable and more of an encouragement to use more agents to get things
 * done quicker, should be manageable from the builder"): the words and the reads behind the chat-limit slider.
 *
 * The limit is `chatSlots` in Pleo's `agents/limits.json`; the Helper reads and writes it (helper/server/limits.ts,
 * GET and POST /limits). The words are room to use, never a warning: "3 more chats can start", "2 of 5 working",
 * and at the limit "all 5 working: drag up for more room".
 * 🚨 STUCK (J, 28 Nov: "if 5 is the limit make it so no need to be able to drag past"): the slider stops at 5, the most
 * chats the app runs at once; at 5 with all working it says so, with no "drag up".
 */
import type { LanesFeed } from "../lanes";

export const SLOTS_MIN = 1;
/** 💬 QHUB4 (J, 29 Nov: "since 5 is the max make that the max allowed on the slide bar"). */
export const SLOTS_MAX = 5;
export const SLOTS_DEFAULT = 5;
/** The desktop app itself runs this many chats at once and queues the rest as cards J presses. */
export const APP_RUNS = 5;

export const NO_HELPER_WORDS = "Start the Polio Helper to change this";
/** Chrome is what stands between the Builder and the PC (blocked, or not yet allowed): the Helper may well be running. */
export const CHROME_WORDS = "Chrome has to let the Builder reach this PC first: see the line at the top of this panel";
export const OLD_HELPER_WORDS = "Update the Polio Helper to change this";
export const APP_WORDS = `the app runs ${APP_RUNS} at once; the rest wait as cards`;
export const COST_WORDS = "more chats is faster, not cheaper: each one costs about 100k to 200k tokens to start";

/**
 * Chats working now: every chat whose state is working, on every coordinator that isn't retired. A coordinator
 * has no state of its own in the feed, so it counts only when it is listed as a chat. With no feed (no Helper has
 * answered in this browser yet) the count is not known: null, never a made-up 0 (AGENTCHECK, 22 Nov).
 */
export function workingNow(feed: LanesFeed | null): number | null {
  if (!feed) return null;
  return feed.coordinators.filter((c) => !c.retired).reduce((n, c) => n + c.chats.filter((x) => x.state === "work").length, 0);
}

/** The big line: how much room is left, or (at the limit) the way to get more; only the limit while the count is not known. */
export function roomWords(working: number | null, slots: number): string {
  if (working === null) return `up to ${slots} chat${slots === 1 ? "" : "s"} at once`;
  const left = slots - working;
  if (left <= 0) return slots >= SLOTS_MAX ? `all ${slots} working, the most the app runs at once` : `all ${slots} working: drag up for more room`;
  return `${left} more chat${left === 1 ? "" : "s"} can start`;
}

/** The small line under it; nothing while the count is not known. */
export const workingWords = (working: number | null, slots: number) => (working === null ? "" : `${Math.min(working, slots)} of ${slots} working`);

export const clampSlots = (n: number) => Math.max(SLOTS_MIN, Math.min(SLOTS_MAX, Math.round(n)));
