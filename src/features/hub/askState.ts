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
