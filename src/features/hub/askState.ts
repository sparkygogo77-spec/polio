/**
 * ❓ QFIX (J, 2 Dec 2026 01:37: "I cant answer my questions here"; SPIDERHUNT and SPIDERLOOK still read "waiting for
 * you" after he deleted their rounds). The plain part of a project's Questions tab, no imports, so Node tests it
 * (tests/qfix-askstate.mjs).
 *
 *   ended     every chat that asked it is finished and put away (done and hidden, or archived): nobody is waiting for
 *             the answer, so it is not "waiting for you"; it sorts under the open ones, marked "its chat ended".
 *   waiting   no answer, not closed, its chat still there.
 */

export interface ChatLite { code?: string; name?: string; realName?: string; lane?: string; state: string; hidden?: boolean; archived?: boolean }
export interface AskLite { id: string; about?: string; lane?: string; answer?: string; closed?: boolean }
export type AskLook = "waiting" | "answered" | "closed" | "ended";

const plain = (s: string | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** The chats that asked it: by its `lane`, else its `about` (a chat's code, name or lane, written any case). */
export function askersOf(q: AskLite, chats: readonly ChatLite[]): ChatLite[] {
  const keys = [plain(q.lane), plain(q.about)].filter(Boolean);
  if (!keys.length) return [];
  return chats.filter((c) => [plain(c.lane), plain(c.code), plain(c.realName ?? c.name)].some((k) => k && keys.includes(k)));
}

/** True when it has askers and every one of them is finished and put away. A question nobody can be matched to stays live. */
export function chatEnded(q: AskLite, chats: readonly ChatLite[]): boolean {
  const mine = askersOf(q, chats);
  return mine.length > 0 && mine.every((c) => c.archived === true || (c.state === "done" && c.hidden === true));
}

export function askLook(q: AskLite, chats: readonly ChatLite[]): AskLook {
  if (q.answer?.trim()) return "answered";
  if (q.closed) return "closed";
  return chatEnded(q, chats) ? "ended" : "waiting";
}

/** Waiting ones first, then answered, closed and ended; the order within each kept. */
export function sortAsks<Q extends AskLite>(list: readonly Q[], chats: readonly ChatLite[]): Q[] {
  const rank: Record<AskLook, number> = { waiting: 0, answered: 1, closed: 2, ended: 3 };
  return list.map((q, i) => ({ q, i, r: rank[askLook(q, chats)] })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.q);
}

/** The words under the question's line. */
export function askWords(look: AskLook, answer?: string): string {
  return look === "waiting" ? "waiting for you" : look === "answered" ? `answered: ${answer ?? ""}` : look === "closed" ? "closed" : "its chat ended: nobody waits on it";
}

/* ------------------------------------------------------------ ❓ QFIX2: answers this browser already gave */

/**
 * ❓ QFIX2 items 6 and 8: ONE answer store, read by every place a question shows.
 *
 * Item 6 (J, 2 Dec 03:19-03:20: "provided my answers here already"): J's Helper on his PC was the 28 Nov build, from
 * before QFIX's answered.ts, so a round J answered went on reading "waiting" until a coordinator wrote its `chosen`.
 * Item 8 (J, 03:38: "i judged l1 through l4 and the quetions dont recognize it ever … these are all iterations to be
 * judged, NOT choices … I should ALSO be able to mark some of thes as already answered"): a round of takes is judged
 * take by take, and the questions must see those judgements.
 *
 * The store is what J already writes, keyed by round id + option key, never by place:
 *   verdicts  every Pick / Bad attempt / Try again (`polio.verdicts`: round id → option key → level). The model view
 *             files a take under its round (`roundOfTake`), the round view and the question boxes under the round;
 *   row       a coordinator's copy on the round's row in the feed (`verdicts: { L1: "Pick: …", L3: "Bad attempt" }`);
 *   here      answers, scraps and "Mark answered" sent from the question boxes (`polio.asks.answered`).
 * `judgedOf` reads one round from it; `herePresses` turns it into presses for the Helper's own `foldAnswers`, so a round
 * leaves every list when it is answered here, scrapped, marked answered, or every take of it is judged.
 */
export const HERE_KEY = "polio.asks.answered";
export const HERE_KEEP_MS = 14 * 24 * 60 * 60_000;
/** The words a Scrap all sends as the answer: none of the options, try again. */
export const SCRAP_ANSWER = "none of these, try again";
/** What "Mark answered" keeps: J closed it by hand. */
export const MARKED = "marked answered";
/** A round whose every take is judged and none picked closes with this. */
export const ALL_JUDGED = "all judged";
export interface HereRow { id: string; answer: string; at: number }
export type ChoosePress = { kind: "choose"; target: string; option: string };
export type Judge = "pick" | "bad" | "again";
export interface Judged { marks: Record<string, Judge>; judged: number; of: number; done: boolean; answer: string }

export function readHere(raw: string | null, now: number): HereRow[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((r): r is HereRow => !!r && typeof r.id === "string" && typeof r.answer === "string" && typeof r.at === "number" && now - r.at < HERE_KEEP_MS) : [];
  } catch { return []; }
}
/** The list with this answer added (one row a question; the newest wins), last 300. */
export const addHere = (rows: readonly HereRow[], row: HereRow): HereRow[] => [...rows.filter((r) => r.id !== row.id), row].slice(-300);

/** A level as the verdict store or a row's words write it ("Pick: fastest", "Bad attempt", "Try again"). */
export function judgeOf(v: unknown): Judge | null {
  const s = typeof v === "string" ? v : v && typeof v === "object" ? (v as { level?: unknown }).level : null;
  if (typeof s !== "string") return null;
  const t = s.trim().toLowerCase();
  return t === "pick" || t.startsWith("pick:") ? "pick" : t === "bad" || t.startsWith("bad") ? "bad" : t === "again" || t.startsWith("try again") ? "again" : null;
}
/**
 * One round from the store: each option's judgement (keys as the round writes them), how many are judged, and its
 * answer when it has one (sent here or marked answered: `done` with `answer`; every take judged: `done`).
 */
export function judgedOf(id: string, keys: readonly string[], verdicts: unknown, here: readonly HereRow[] = [], row?: unknown): Judged {
  const marks: Record<string, Judge> = {};
  const fill = (src: unknown) => {
    if (!src || typeof src !== "object") return;
    for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
      const key = keys.find((x) => x.toLowerCase() === k.toLowerCase()), j = judgeOf(v);
      if (key && j && !marks[key]) marks[key] = j;
    }
  };
  fill(verdicts && typeof verdicts === "object" ? (verdicts as Record<string, unknown>)[id] : null);
  fill(row);
  const said = here.find((r) => r.id === id)?.answer ?? "";
  /* Keys sent from a box ("B, D") are Picks. */
  for (const k of said.split(",").map((x) => x.trim())) { const key = keys.find((x) => x.toLowerCase() === k.toLowerCase()); if (key) marks[key] = "pick"; }
  const judged = keys.filter((k) => marks[k]).length, of = keys.length;
  const picks = keys.filter((k) => marks[k] === "pick");
  const all = of > 0 && judged === of;
  return { marks, judged, of, done: !!said || all, answer: said || (all ? (picks.length ? picks.join(", ") : ALL_JUDGED) : "") };
}

/** A round as the raw feed has it, enough to judge it. */
type RawRound = { id?: unknown; options?: unknown; verdicts?: unknown };
const keysOf = (r: RawRound): string[] => (Array.isArray(r.options) ? r.options.map((o) => (o && typeof o === "object" ? (o as { key?: unknown }).key : null)).filter((k): k is string => typeof k === "string") : []);

/** Every answer the store holds, as choose presses for `foldAnswers` (helper/server/answered.ts). */
export function herePresses(here: readonly HereRow[], verdicts: unknown, rounds: unknown): ChoosePress[] {
  const out: ChoosePress[] = here.map((r) => ({ kind: "choose", target: r.id, option: r.answer }));
  const sent = new Set(here.map((r) => r.id));
  for (const r of Array.isArray(rounds) ? (rounds as RawRound[]) : []) {
    if (!r || typeof r.id !== "string" || sent.has(r.id)) continue;
    const j = judgedOf(r.id, keysOf(r), verdicts, [], r.verdicts);
    if (j.done) out.push({ kind: "choose", target: r.id, option: j.answer });
  }
  return out;
}

/* ------------------------------------------------------------ ❓ QFIX2: the question boxes' rules */

/** At most this many options show in a box; the rest fold under "More (n)" (J, 03:14: "this is too many options"). */
export const SHOWN_OPTIONS = 4;
/** A press on an option: on if it was off, off if it was on; picks keep the options' order. */
export function flipPick(picks: readonly string[], key: string, order: readonly string[]): string[] {
  const on = picks.includes(key) ? picks.filter((k) => k !== key) : [...picks, key];
  return order.filter((k) => on.includes(k));
}
/** The answer several picks send: "B, D". */
export const picksWords = (picks: readonly string[]): string => picks.join(", ");
/** A Scrap all's answer, with J's why when he gave one. */
export const scrapWords = (why: string): string => (why.trim() ? `${SCRAP_ANSWER}: ${why.trim()}` : SCRAP_ANSWER);
/**
 * Newest first, and the boxes whose chat is over (done, archived, or its coordinator retired) after every live one,
 * as their own group (J, 03:18: "are we really using these old chats … sort by most recent chat").
 */
export function stackOrder<B extends { at: number; old: boolean }>(boxes: readonly B[]): { live: B[]; old: B[] } {
  const byNew = [...boxes].sort((a, b) => b.at - a.at);
  return { live: byNew.filter((b) => !b.old), old: byNew.filter((b) => b.old) };
}
