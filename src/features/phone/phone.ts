/**
 * 📱 PHONE (J, 28 Nov 2026: "mobile viewing capabilities ... for remote viewing to my phone ... secure voting for
 * iterations and viewing"): what waits on J, as plain data for the phone page, and the one press each vote sends.
 *
 * Pure: `tests/phone.mjs` loads it in Node. The feed is the Builder's own reader (`agents/lanes.ts` `readFeed`), so the
 * phone shows the same rounds, checks and chats the C-Panel does; a vote goes to the same Helper door a Builder pick
 * uses (a `choose` press, or the round set's own question), so the coordinator reads it on J's next message.
 */
import { isMultiSet, setOf, type Check, type LaneChat, type LanesFeed, type PictureRound } from "../agents/lanes.ts";

export interface ChatLine { id: string; badge: string; state: LaneChat["state"]; lines: string[] }
export interface Waiting { rounds: PictureRound[]; checks: Check[]; chats: ChatLine[] }

/** State first: what needs J, then working, then the rest; finished, hidden and archived chats are left out. */
const ORDER: Record<LaneChat["state"], number> = { need: 0, work: 1, rest: 2, park: 3, done: 9 };

/** A round still open: some set has no choice yet. */
export const roundOpen = (r: PictureRound) => (r.sets.length ? r.sets.some((s) => !s.chosen) : !r.chosen);

/** The newest open rounds first, open checks, and each live chat's three lines (name, the coordinator's note, its latest line). */
export function waitingOf(feed: LanesFeed | null): Waiting {
  if (!feed) return { rounds: [], checks: [], chats: [] };
  const rounds = (feed.rounds ?? []).filter(roundOpen).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  const checks = (feed.checks ?? []).filter((c) => !c.checked);
  const chats = feed.coordinators.flatMap((c) => c.chats)
    .filter((x) => !x.hidden && !x.archived && x.state !== "done" && !x.helper)
    .sort((a, b) => ORDER[a.state] - ORDER[b.state])
    .map((x) => ({ id: x.id, badge: [x.emoji, x.code || x.name].filter(Boolean).join(" "), state: x.state, lines: [x.note, x.last].map((s) => (s ?? "").trim()).filter(Boolean).slice(0, 2) }));
  return { rounds, checks, chats };
}

/** The words a vote that is not a picture sends (one press each). */
export const DROP_ALL = "none: drop all, try again";

/**
 * Where a vote goes, exactly as the Builder sends it: a set with its own question answers that question; any other
 * pick is a `choose` press naming the round and the option (or "none: …" for drop all).
 */
export type Vote = { path: "/lanes/answer"; body: { id: string; answer: string } } | { path: "/lanes/press"; body: { kind: "choose"; target: string; option: string } };
export function voteOf(round: PictureRound, option: string): Vote {
  const set = isMultiSet(round) ? setOf(round, option) : undefined;
  if (set?.question) return { path: "/lanes/answer", body: { id: set.question, answer: option } };
  return { path: "/lanes/press", body: { kind: "choose", target: round.id, option } };
}
