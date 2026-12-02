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
 * ❓ QFIX2 item 6 (J, 2 Dec 03:19-03:20: "provided my answers here already", "answered this one aswell"): J's Helper on
 * his PC was the 28 Nov build, from before QFIX's answered.ts, so a round J answered (a choose press, a Pick) went on
 * reading "waiting" until a coordinator wrote its `chosen`. The Builder now folds in the answers THIS browser gave,
 * as presses for the same `foldAnswers` the Helper uses, so they leave at once with any Helper:
 *
 *   here      answers and scraps sent from the question boxes (`polio.asks.answered`), as soon as they landed;
 *   verdicts  a Pick J pressed on a round's take (`polio.verdicts`), once it is SETTLE_MS old (time to pick several);
 *   sent      a Pick the verdict outbox saw land (`polio.verdict.sent`).
 */
export const HERE_KEY = "polio.asks.answered";
export const SETTLE_MS = 10 * 60_000;
export const HERE_KEEP_MS = 14 * 24 * 60 * 60_000;
/** The words a Scrap all sends as the answer: none of the options, try again. */
export const SCRAP_ANSWER = "none of these, try again";
export interface HereRow { id: string; answer: string; at: number }
export type ChoosePress = { kind: "choose"; target: string; option: string };

export function readHere(raw: string | null, now: number): HereRow[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((r): r is HereRow => !!r && typeof r.id === "string" && typeof r.answer === "string" && typeof r.at === "number" && now - r.at < HERE_KEEP_MS) : [];
  } catch { return []; }
}
/** The list with this answer added (one row a question; the newest wins), last 300. */
export const addHere = (rows: readonly HereRow[], row: HereRow): HereRow[] => [...rows.filter((r) => r.id !== row.id), row].slice(-300);

/** Every answer this browser knows of, as choose presses for `foldAnswers` (helper/server/answered.ts). */
export function herePresses(here: readonly HereRow[], verdicts: unknown, sent: unknown, now: number): ChoosePress[] {
  const out: ChoosePress[] = here.map((r) => ({ kind: "choose", target: r.id, option: r.answer }));
  if (verdicts && typeof verdicts === "object") {
    for (const [q, opts] of Object.entries(verdicts as Record<string, unknown>)) {
      if (!opts || typeof opts !== "object") continue;
      for (const [key, v] of Object.entries(opts as Record<string, { level?: unknown; at?: unknown }>)) {
        const t = typeof v?.at === "string" ? Date.parse(v.at) : NaN;
        if (v?.level === "pick" && Number.isFinite(t) && now - t >= SETTLE_MS) out.push({ kind: "choose", target: q, option: key });
      }
    }
  }
  if (Array.isArray(sent)) for (const s of sent as { question?: unknown; option?: unknown; level?: unknown; at?: unknown }[]) {
    if (s && s.level === "pick" && typeof s.question === "string" && typeof s.option === "string" && typeof s.at === "number" && now - s.at >= SETTLE_MS) out.push({ kind: "choose", target: s.question, option: s.option });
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
