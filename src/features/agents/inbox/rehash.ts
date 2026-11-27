/**
 * 🗂️ HEADER step 5 (J, 23 Nov: "another button in the top of the coordinator … that queues a job of exactly this of old
 * disregarded questions to rehash on with an est of the cost given the amount of questions over how many missed chats").
 *
 * Pure: which open questions count as old, how many chats they come from, and what a rehash would cost.
 */
import { chatsAbout, isOpen, type LanesFeed } from "../lanes.ts";

/**
 * The cost estimate, in tokens: BASE + PER_QUESTION × questions + PER_CHAT × chats.
 * PLACEHOLDERS until 🔁 REHASH measures the real cost (handovers/open/rehash-report.md): change these three numbers then.
 */
export const REHASH_TUNE = { BASE: 12_000, PER_QUESTION: 4_000, PER_CHAT: 8_000, OLD_AFTER_MS: 24 * 3600_000 };

export interface Rehash { questions: number; chats: number; estTokens: number }

/** The questions still open longer than a day, the chats they come from, and the estimate. */
export function rehashOf(feed: LanesFeed | null, now: number, tune = REHASH_TUNE): Rehash {
  const old = (feed?.questions ?? []).filter((d) => { const t = Date.parse(d.asked); return isOpen(d) && Number.isFinite(t) && now - t > tune.OLD_AFTER_MS; });
  const chats = new Set(old.map((d) => (feed ? chatsAbout(feed, d.about)[0]?.id : undefined) ?? `about:${(d.about || d.askedBy || "coordinator").toLowerCase()}`));
  const questions = old.length;
  return { questions, chats: chats.size, estTokens: questions ? tune.BASE + tune.PER_QUESTION * questions + tune.PER_CHAT * chats.size : 0 };
}

/** The confirm's words: "5 old questions from 2 chats, about 48k tokens. Queue it?" */
export function rehashWords(r: Rehash): string {
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
  return `${n(r.questions, "old question")} from ${n(r.chats, "chat")}, about ${Math.round(r.estTokens / 1000)}k tokens. Queue it?`;
}

/**
 * 🎯 BOARDIN (J, 27 Nov: after Queue the box said "Not queued. Not sent: it is {kind, target}: kind one of model, …").
 * That is a Helper older than the Rehash press: it lists the presses it knows and `rehash` is not among them. Said in
 * plain words, with the one thing to do. Anything else the Helper says comes through as it is, without a `{…}`.
 */
export function plainRefusal(says: string): string {
  const known = /kind one of ([a-z\-, ]+)/i.exec(says);
  if (known && !known[1]!.split(/,\s*/).includes("rehash")) return "Your Polio Helper is older than this button. Run Update Polio Helper, then press Queue again.";
  if (/\{[^}]*\}/.test(says)) return "The Helper did not understand that press. Run Update Polio Helper, then press Queue again.";
  return says;
}
