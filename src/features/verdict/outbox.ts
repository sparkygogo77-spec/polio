/**
 * ❓ QFIX item 6 (J, 2 Dec ~01:50: "are you sure you got all my edits? the in model pick try again and bad attempt
 * marks?"): no verdict press and no "Try again" note reached console-presses.json from 22:39 on 1 Dec, though J pressed
 * them. A press that did not land was only said for a moment and then lost. Now every verdict is one row here:
 *
 *   outbox    verdicts the Helper has not taken yet (off, not paired, refused): kept in this browser, sent again every
 *             few seconds and whenever the page comes back, oldest first, until one lands;
 *   sent      what landed, with how (a `verdict` press, or the note an older Helper takes): J opens "Sent today".
 *
 * Plain, no imports, so Node tests it (tests/qfix-verdicts.mjs).
 */

export type VLevel = "pick" | "bad" | "again";
export interface VTag { name: string; means: string }
export interface Outgoing {
  id: string; at: number; question: string; option: string; level: VLevel; words: string; tags: VTag[];
  /** ⭐ RATE10: the 1 to 10 J gave, when this row is a rating. */
  score?: number;
  /** ⭐ RATEPLUS: his scales, reasons and parts in words, sent after his own. */
  more?: string;
  /** A Pick on a question also answers it; false for a round's take. */
  answer: boolean;
  /** The press landed; only the question's answer is left (a Pick). */
  pressed?: boolean;
  /** 🎯 ROUNDS3: this row is the "3 new + polish this" press, not a verdict. */
  iterate?: boolean;
  tries: number; last?: string;
}
export interface SentRow { id: string; at: number; question: string; option: string; level: VLevel; words: string; how: "verdict" | "note"; iterate?: boolean }

export const OUTBOX_KEY = "polio.verdict.outbox", SENT_KEY = "polio.verdict.sent";
export const KEEP_SENT = 300;

export function iterateRow(question: string, option: string, tags: readonly VTag[], now: number): Outgoing {
  return { ...outgoing(question, option, "pick", "", tags, false, now), iterate: true };
}

export const readList = <T>(raw: string | null): T[] => { try { const v = JSON.parse(raw ?? "[]"); return Array.isArray(v) ? (v as T[]) : []; } catch { return []; } };

export function outgoing(question: string, option: string, level: VLevel, words: string, tags: readonly VTag[], answer: boolean, now: number, score?: number, more?: string): Outgoing {
  return { id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: now, question, option, level, words: words.trim(), tags: [...tags], answer, tries: 0, ...(score ? { score } : {}), ...(more?.trim() ? { more: more.trim() } : {}) };
}

/** One step's reply from the Helper: landed, refused (it answered, but no), or not reached (off, not paired, timed out). */
export type Step = { ok: true } | { ok: false; reached: boolean; says: string };

/**
 * Sends one row: the `verdict` press; when the Helper answered but refused it (an older Helper, or a press it will not
 * take), the same verdict as a note; then, for a Pick on a question, the answer. Returns the row left to send again
 * (null when it all went) and the sent row when the press landed.
 */
export async function sendOne(o: Outgoing, press: (body: Record<string, unknown>) => Promise<Step>, answerOf: (o: Outgoing) => Record<string, unknown> | null, answer: (body: Record<string, unknown>) => Promise<Step>, verdictBody: (o: Outgoing) => Record<string, unknown>, noteBody: (o: Outgoing) => Record<string, unknown>, now: number): Promise<{ left: Outgoing | null; sent: SentRow | null; says: string }> {
  let sent: SentRow | null = null;
  let cur: Outgoing = { ...o, tries: o.tries + 1 };
  if (!cur.pressed) {
    let how: SentRow["how"] = "verdict";
    let r = await press(verdictBody(cur));
    if (!r.ok && r.reached) { how = "note"; r = await press(noteBody(cur)); }
    if (!r.ok) return { left: { ...cur, last: r.says }, sent: null, says: r.says };
    sent = { id: cur.id, at: now, question: cur.question, option: cur.option, level: cur.level, words: cur.words, how, ...(cur.iterate ? { iterate: true } : {}) };
    cur = { ...cur, pressed: true };
  }
  const a = cur.level === "pick" && cur.answer ? answerOf(cur) : null;
  if (a) {
    const r = await answer(a);
    if (!r.ok) return { left: { ...cur, last: r.says }, sent, says: r.says };
  }
  return { left: null, sent, says: "" };
}

/** The sent rows of the day `now` falls in (this PC's day), newest first. */
export function sentToday(rows: readonly SentRow[], now: number): SentRow[] {
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  return rows.filter((r) => r.at >= d.getTime()).sort((a, b) => b.at - a.at);
}

export const keepSent = (rows: readonly SentRow[], add: SentRow): SentRow[] => [...rows.filter((r) => r.id !== add.id), add].slice(-KEEP_SENT);
