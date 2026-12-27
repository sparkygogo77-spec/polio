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

/**
 * The stored list is the list: another tab writes it too, so a change here reads it again and touches its own row only.
 * `mine` are the rows this tab could not store (a full browser); `gone` the ids that landed or that J took back.
 */
type Row = { id: string; tries?: number; pressed?: boolean };
export const rowsIn = <T extends Row>(raw: string | null): T[] => readList<T>(raw).filter((r) => !!r && typeof r === "object" && typeof r.id === "string");
/** Whether the stored text can be read at all. Text that cannot says nothing about which rows are gone. */
export const isList = (raw: string | null): boolean => { try { return Array.isArray(JSON.parse(raw ?? "")); } catch { return false; } };
/** Of two copies of a row, the one that got further. */
const further = <T extends Row>(a: T, b: T): T => (!!a.pressed !== !!b.pressed ? (b.pressed ? b : a) : (b.tries ?? 0) > (a.tries ?? 0) ? b : a);
export function joinRows<T extends Row>(stored: readonly T[], mine: Iterable<T>, gone: ReadonlySet<string> = new Set()): T[] {
  const all = new Map<string, T>();
  for (const r of [...stored, ...mine]) { const had = all.get(r.id); if (!gone.has(r.id)) all.set(r.id, had ? further(had, r) : r); }
  return [...all.values()];
}
/** The row in its own place, or last when it is new. */
export const putRow = <T extends Row>(rows: readonly T[], row: T): T[] => (rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row]);
/** Rows another tab's press already landed; one that only waits for its answer (`pressed`) is still to go. */
export function stillWaiting(rows: readonly Outgoing[], sent: readonly SentRow[]): Outgoing[] {
  const landed = new Set(sent.map((r) => r.id));
  return rows.filter((o) => o.pressed || !landed.has(o.id));
}
/** The ids another tab took off the stored list. */
export function leftIds(before: string | null, after: string | null): string[] {
  if (!isList(after)) return [];
  const still = new Set(rowsIn(after).map((r) => r.id));
  return rowsIn(before).filter((r) => !still.has(r.id)).map((r) => r.id);
}
/** What J reads when the browser had no room for the row anywhere. */
export const saysNotKept = (says: string): string => says.replace(/Kept here;.*$/, "This browser is full, so it is only kept while this page stays open. Leave it open: it goes again on its own.");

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
