/**
 * 🎚 RATESEND (J, 13 Dec 2026: "it never should have gone in the first place without me sending it, remove the pick
 * buttons, lets go to ratings, 10 is a pick"). What he marks on a round is a draft until he presses Send on that round.
 * The rules with no imports, so Node runs them (tests/ratesend.mjs).
 */
export interface Draft { /** 1 to 10 */ score?: number; words?: string; /** A plain word question's answer key (it has no rating). */ pick?: boolean; /** When he last gave the score or the answer: the newest 10 wins on a single one. */ at: number }
/** Question (`round` or `round/set`) → option → its draft. */
export type Drafts = Record<string, Record<string, Draft>>;
export interface DraftRow extends Draft { question: string; option: string }

export const inRound = (question: string, id: string): boolean => question === id || question.startsWith(`${id}/`);

export function putDraft(all: Drafts, question: string, option: string, d: Draft | null): Drafts {
  const mine = { ...(all[question] ?? {}) };
  if (d) mine[option] = d; else delete mine[option];
  const out = { ...all };
  if (Object.keys(mine).length) out[question] = mine; else delete out[question];
  return out;
}
/** Every draft of a round, its sets' included. */
export const rowsOf = (all: Drafts, id: string): DraftRow[] =>
  Object.entries(all).flatMap(([question, m]) => (inRound(question, id) ? Object.entries(m).map(([option, d]) => ({ question, option, ...d })) : []));
export function dropRows(all: Drafts, rows: readonly { question: string; option: string }[]): Drafts {
  return rows.reduce((a, r) => putDraft(a, r.question, r.option, null), all);
}
/** The picks among drafts, by question: every 10 where several may win, else the newest one. */
export function picksOf(rows: readonly DraftRow[], several: boolean): Record<string, string[]> {
  const out: Record<string, DraftRow[]> = {};
  for (const r of rows) if (r.score === 10 || r.pick) (out[r.question] ??= []).push(r);
  return Object.fromEntries(Object.entries(out).map(([q, list]) => [q, several ? list.map((r) => r.option) : [[...list].sort((a, b) => b.at - a.at)[0]!.option]]));
}
/** "A 8 · B 10 ✓ pick", for the line beside Send. */
export function draftWords(rows: readonly DraftRow[], several: boolean): string {
  const picks = picksOf(rows, several);
  return rows.map((r) => `${r.option.toUpperCase()}${r.score ? ` ${r.score}` : ""}${picks[r.question]?.includes(r.option) ? " ✓ pick" : r.score ? "" : " marked"}`).join(" · ");
}
/** What the round's chat reads when he takes it back (helper/server/answered.ts reads its first words). */
export const TOOK_BACK = "Took back:";
export const takeBackNote = (title: string, said: string): string => `${TOOK_BACK} what I sent on "${title}" (${said}). It is not answered: do not build from it, wait until I send it again.`;

type Row = Record<string, unknown>;
/** The feed with the rounds and questions he took back open again, until he sends them again. */
export function reopen<F>(feed: F, ids: readonly string[]): F {
  if (!feed || typeof feed !== "object" || !ids.length) return feed;
  const f = feed as Row;
  const list = (v: unknown, keys: readonly string[]) => (Array.isArray(v) ? v.map((r) => {
    if (!r || typeof r !== "object" || !ids.includes(String((r as Row).id))) return r;
    const out = { ...(r as Row) };
    for (const k of keys) delete out[k];
    return out;
  }) : v);
  return { ...f, iterations: list(f.iterations, ["chosen", "chosenBy", "closedWhy"]), decisions: list(f.decisions, ["answer", "closed"]) } as F;
}
