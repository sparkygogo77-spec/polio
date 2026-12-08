/**
 * ⏭ NEXTCARDS (J, 7 Dec 2026: "for each chat pane make it always predict its own successor if it isnt a finished job
 * with a button/start task pane like these … maybe even … a 2nd choice as an alternative to start either or both or i
 * can close them out and forget about it … i should be able to add a note with it always before activating the task,
 * fit it as icons with expandable task cards"; and "I should be able to rate your assumptions of lanes"):
 * what a pane's ⏭ icon and its task card read and write. Import-free (relative paths only), so
 * `tests/nextcards.mjs` runs it with no server.
 *
 * A follow-on is a prepared row (`pending:<CODE>`) whose `after` names the pane's code (`agents/queue/successor.mjs`).
 * A second choice is a prepared row with `alt: <the first follow-on's code>` (successor.mjs `--alt`). Each row may
 * carry `assume`: the reading of J's words it rests on, which J rates on the card. The rating is the answer of the
 * question `<seat>-assume-<lane>` (coordinator 73 wrote 21 of them, `c73-assume-*`), through the Helper's
 * `POST /lanes/answer`, the door every question uses.
 */
import { appLink, codeOf, followOns, isPrepared, startPrompt, type QueueChat, type QueueFeed } from "../queue.ts";

/** The row fields the card reads beyond the queue's. */
export interface NextChat extends QueueChat {
  /** The reading of J's words this chat rests on (a coordinator writes it with the brief). */
  assume?: string;
  /** A second choice names the follow-on it is an alternative to. */
  alt?: string;
  note?: string;
  pendingTask?: string;
}
/** The question a rating answers (only what the card needs of a lanes.ts Decision). */
export interface AssumeQuestion { id: string; lane?: string; answer?: string; what?: string; options?: { key: string; label: string }[] }
export type NextFeed = QueueFeed & { questions?: AssumeQuestion[] };

/** The four ratings, in J's order (the same keys as the c73-assume questions' options). */
export const RATINGS = [
  { key: "A", label: "Right", words: "A · Right, worth starting" },
  { key: "B", label: "Right but smaller", words: "B · Right, but make it smaller" },
  { key: "C", label: "Wrong reading", words: "C · Wrong reading" },
  { key: "D", label: "Not worth it", words: "D · Not worth it now" },
] as const;
export type RatingKey = (typeof RATINGS)[number]["key"];

const finished = (x: QueueChat) => x.state === "done" || x.state === "merge" || x.toMerge === true || x.archived === true;
/** A pane that gets the ⏭ icon: a lane chat (not a coordinator, not the Helper) whose job is not finished. */
export const wantsNext = (x: QueueChat) => !finished(x) && x.helper !== true && !String(x.kind ?? "").includes("coordinator");

/** The pane's follow-ons, the first choice before its alternative; a second choice whose first is gone still shows. */
export function nextCards(feed: QueueFeed | null, chat: QueueChat): NextChat[] {
  const list = followOns(feed, chat) as NextChat[];
  const firsts = list.filter((x) => !x.alt || !list.some((y) => codeOf(y) === x.alt!.toUpperCase()));
  const alts = list.filter((x) => !firsts.includes(x));
  return [...firsts, ...alts];
}
/** Which of a pane's cards is the second choice (its first is on the same card). */
export const isAlt = (x: NextChat, all: NextChat[]) => !!x.alt && all.some((y) => codeOf(y) === x.alt!.toUpperCase());

const clip = (s: string, n: number) => { const t = s.replace(/\s+/g, " ").trim(); return t.length <= n ? t : `${t.slice(0, n - 1).replace(/[\s,;:·-]+\S*$/, "")}…`; };
/** Plain words: no markdown marks, no "(follow-on of …)" tail. */
const plain = (s: string) => s.replace(/\*\*|`/g, "").replace(/\s*\(follow-on of[^)]*\)\s*$/i, "").trim();

/**
 * The card's two lines, tailored and short (J: "condense it down better and optimize the words"): what it builds (the
 * title, without "<CODE>'s jobs left:"), and why now (the row's note, else "carries on from <CODE>").
 */
export function cardLines(x: NextChat): { what: string; why: string } {
  const title = plain(x.title || x.pendingTask || codeOf(x)).replace(/^[A-Z0-9]+'s jobs left:\s*/, "Finish ");
  const after = (x.after ?? "").toUpperCase();
  const why = plain(x.note || "").replace(/\s*\(successor\.mjs[^)]*\)\.?/, ".") || (after ? `Carries on from ${after}.` : "");
  return { what: clip(title, 80), why: clip(why, 90) };
}

/** The question a chat's assumption is rated in: the one written for its lane (any seat), else `c73-assume-<lane>`. */
export function assumeQuestion(feed: NextFeed | null, x: QueueChat): { id: string; answer: string } {
  const lane = (x.lane || codeOf(x)).toLowerCase();
  const q = (feed?.questions ?? []).find((d) => /-assume-/.test(d.id) && (d.lane === lane || d.id.endsWith(`-assume-${lane}`)));
  return { id: q?.id ?? `c73-assume-${lane}`, answer: q?.answer ?? "" };
}
/**
 * The assumption's words: the row's `assume`, else the question's "I assume …" (the Helper of before this lane does
 * not pass `assume` on; the questions it passes whole).
 */
export function assumeOf(feed: NextFeed | null, x: NextChat): string {
  if (x.assume?.trim()) return x.assume.trim();
  const { id } = assumeQuestion(feed, x);
  const what = (feed?.questions ?? []).find((d) => d.id === id)?.what ?? "";
  const at = what.search(/\bI assume\b/);
  return at >= 0 ? what.slice(at).trim() : "";
}
/** The rating already given (the answer's first key), or null. */
export const ratedAs = (answer: string): RatingKey | null => { const k = /^\s*([ABCD])\b/.exec(answer)?.[1]; return (k as RatingKey | undefined) ?? null; };
/** What a rating press writes: `{id, answer}` for `/lanes/answer`, the note after the rating's words. */
export function ratingAnswer(id: string, key: RatingKey, note = ""): { id: string; answer: string } {
  const r = RATINGS.find((x) => x.key === key)!;
  const n = note.trim();
  return { id, answer: n ? `${r.words}. J's note: ${n}` : r.words };
}

/** The start line with J's note: the note travels with the start (J: "add a note with it always before activating"). */
export function promptWithNote(x: QueueChat, note = ""): string {
  const n = note.trim();
  return n ? `${startPrompt(x)}\n\nJ's note for you, before anything else: ${n}` : startPrompt(x);
}
export const linkWithNote = (x: QueueChat, note = "") => appLink(promptWithNote(x, note));
/** The phone's start: the coordinator's press, the note in it. */
export function pressWithNote(x: QueueChat, note = ""): { kind: string; target: string; text: string } {
  const n = note.trim();
  const brief = `handovers/open/${(x.lane || codeOf(x)).toLowerCase()}-brief.md`;
  return { kind: "continue", target: `pending:${codeOf(x)}`, text: `Start the prepared chat ${x.emoji ?? ""} ${codeOf(x)} now (J pressed Start on its task card): start_session with its brief ${brief}.${n ? ` J's note to pass on whole: ${n}` : ""}`.replace(/ {2,}/g, " ") };
}
/** No follow-on written yet: ask the chat to write one (it runs successor.mjs at its next turn). */
export const askNextPress = (x: QueueChat) => ({ kind: "say", target: x.id, text: "⏭ J asks for your follow-on: if your job is not finished, write `## Not done` in your handover and run `node agents/queue/successor.mjs <YOURCODE> <NEXT> --assume \"<the reading of J's words it rests on>\"` (add `--alt <CODE2> --alt-title \"…\"` for a second choice), then carry on." });

/** Closed cards (J: "close them out and forget about it"): the codes, kept in this browser. */
export const CLOSED_KEY = "polio.nextcards.closed";
export const readClosed = (raw: string | null): string[] => { try { const v = JSON.parse(raw ?? "[]"); return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : []; } catch { return []; } };
export const shownCards = (cards: NextChat[], closed: readonly string[]) => cards.filter((x) => isPrepared(x) && !closed.includes(codeOf(x)));
