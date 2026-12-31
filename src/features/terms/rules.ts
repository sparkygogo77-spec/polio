/**
 * 📖 TERMTABS: what J's ratings do, as plain arithmetic (no model). Every rule takes the state and gives a new one, so
 * `tests/terms-store.mjs` can check each; `store.ts` keeps the result in this browser.
 */
import { CHECK_IDS, TERMS, TOPICS, termOf, type Level, type Term, type Topic } from "./glossary";

export const DAY = 86_400_000;
/** A helpful word comes back after 3 days, then 10, then counts as known. */
export const BACK_DAYS = [3, 10] as const;
export const SHUT_LIMIT = 3, SHUT_DAYS = 14;
export const MODES = ["inline", "strip", "quiet", "off"] as const;
export type Mode = (typeof MODES)[number];
export type Rating = 1 | 2 | 3 | 4 | 5;
export const RATE_WORDS: Record<Rating, string> = { 1: "Too obvious", 2: "Knew it", 3: "About right", 4: "Helpful", 5: "Super helpful" };

export interface TermRow {
  /** Times its tab was opened. */ seen: number;
  /** Times closed in a row without a rating. */ shut: number;
  r?: Rating; known?: boolean;
  /** Not marked before this time. */ next?: number;
  /** How many comebacks it has had. */ step?: number;
  /** The last right answer in a recall round. */ recalled?: number;
}
export interface Terms {
  mode: Mode;
  rows: Record<string, TermRow>;
  levels: Record<Topic, Level>;
  /** "Too obvious" ratings in a row, per topic. */ streak: Partial<Record<Topic, number>>;
  /** When the level check was last finished. */ checked?: number;
}

export const FRESH: Terms = { mode: "inline", rows: {}, levels: Object.fromEntries(TOPICS.map((t) => [t, 1])) as Record<Topic, Level>, streak: {} };
const NEW_ROW: TermRow = { seen: 0, shut: 0 };
const rowOf = (s: Terms, id: string): TermRow => s.rows[id] ?? NEW_ROW;
const put = (s: Terms, id: string, row: TermRow): Terms => ({ ...s, rows: { ...s.rows, [id]: row } });
const up = (n: number): Level => Math.min(5, n + 1) as Level;

/** Whatever was kept, made safe to use: an unknown field or a broken number falls back. */
export function cleanTerms(v: unknown): Terms {
  if (!v || typeof v !== "object") return FRESH;
  const k = v as Partial<Record<keyof Terms, unknown>>;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined);
  const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
  const rows: Record<string, TermRow> = {};
  for (const [id, raw] of Object.entries(obj(k.rows))) {
    if (!termOf(id)) continue;
    const r = obj(raw), rate = num(r.r), next = num(r.next), step = num(r.step), recalled = num(r.recalled);
    rows[id] = { seen: num(r.seen) ?? 0, shut: num(r.shut) ?? 0, ...(rate && rate <= 5 ? { r: Math.round(rate) as Rating } : {}), ...(r.known === true ? { known: true } : {}), ...(next ? { next } : {}), ...(step ? { step } : {}), ...(recalled ? { recalled } : {}) };
  }
  const lv = obj(k.levels), st = obj(k.streak);
  return {
    mode: MODES.find((m) => m === k.mode) ?? "inline", rows,
    levels: Object.fromEntries(TOPICS.map((t) => [t, Math.min(5, Math.max(1, Math.round(num(lv[t]) ?? 1)))])) as Record<Topic, Level>,
    streak: Object.fromEntries(TOPICS.flatMap((t) => (num(st[t]) ? [[t, num(st[t])]] : []))),
    ...(num(k.checked) ? { checked: num(k.checked) } : {}),
  };
}

/** Whether a message marks this word now. */
export function isDue(s: Terms, t: Term, now: number): boolean {
  if (t.level <= s.levels[t.topic]) return false;
  const row = s.rows[t.id];
  return !row || (!row.known && (row.next ?? 0) <= now);
}

/** One more comeback used: 3 days, 10 days, then known. */
function comeBack(row: TermRow, now: number): TermRow {
  const step = row.step ?? 0;
  if (step >= BACK_DAYS.length) { const { next: _next, ...rest } = row; return { ...rest, known: true }; }
  return { ...row, known: false, step: step + 1, next: now + BACK_DAYS[step]! * DAY };
}

export function rate(s: Terms, id: string, n: Rating, now: number): Terms {
  const t = termOf(id);
  if (!t) return s;
  const was = rowOf(s, id), row: TermRow = { ...was, r: n, shut: 0 };
  if (n <= 2) {
    const next = put(s, id, { ...row, known: true });
    /* Changing 1 to 2 on the same word is one opinion, not two. */
    if (was.known && (was.r ?? 5) <= 2) return next;
    const run = (s.streak[t.topic] ?? 0) + 1;
    return run >= 2
      ? { ...next, levels: { ...s.levels, [t.topic]: up(s.levels[t.topic]) }, streak: { ...s.streak, [t.topic]: 0 } }
      : { ...next, streak: { ...s.streak, [t.topic]: run } };
  }
  const calm: Terms = { ...s, streak: { ...s.streak, [t.topic]: 0 } };
  /* A change of mind takes back "I know it". */
  const open: TermRow = (was.r ?? 5) <= 2 ? { ...row, known: false } : row;
  if (n === 3) return put(calm, id, open);
  /* Still waiting on its comeback: 4 to 5 changes the number, not the wait. */
  if ((was.r ?? 0) >= 4 && was.step && (was.next ?? 0) > now) return put(calm, id, open);
  return put(calm, id, comeBack(open, now));
}

export const opened = (s: Terms, id: string): Terms => { const r = rowOf(s, id); return put(s, id, { ...r, seen: r.seen + 1 }); };

/** He closed the tab. `rated`: he rated it while it was open. */
export function closed(s: Terms, id: string, rated: boolean, now: number): Terms {
  if (rated) return s;
  const r = rowOf(s, id), shut = r.shut + 1;
  return put(s, id, shut >= SHUT_LIMIT ? { ...r, shut: 0, next: Math.max(r.next ?? 0, now + SHUT_DAYS * DAY) } : { ...r, shut });
}

export type Answer = "explain" | "heard" | "new";
/**
 * The level check. In each topic, easiest first: a word he can explain lifts the topic to that word's level; the first
 * one he cannot ends it, and one he has heard of leaves him just under it. Words he can explain are known from then on.
 */
export function applyCheck(s: Terms, answers: Record<string, Answer>, now: number): Terms {
  const levels = { ...s.levels }, rows = { ...s.rows };
  for (const topic of TOPICS) {
    let level = 1;
    for (const t of CHECK_IDS.map((id) => termOf(id)!).filter((x) => x.topic === topic).sort((a, b) => a.level - b.level)) {
      const a = answers[t.id];
      if (a === "explain") { level = t.level; continue; }
      if (a === "heard") level = Math.max(level, t.level - 1);
      break;
    }
    levels[topic] = level as Level;
  }
  for (const [id, a] of Object.entries(answers)) if (a === "explain" && termOf(id)) rows[id] = { ...(rows[id] ?? NEW_ROW), known: true };
  return { ...s, levels, rows, streak: {}, checked: now };
}

/** One recall answer: right moves the word on (once a day, so it is remembering and not repeating); wrong starts it over. */
export function recall(s: Terms, id: string, right: boolean, now: number): Terms {
  const r = rowOf(s, id);
  if (!right) { const { next: _n, step: _s, recalled: _r, ...rest } = r; return put(s, id, { ...rest, known: false }); }
  if (r.recalled && now - r.recalled < DAY * 0.8) return s;
  return put(s, id, { ...comeBack(r, now), recalled: now });
}

/** Up to `n` words he rated helpful and does not know yet, the ones due soonest and least lately recalled first. */
export function recallPicks(s: Terms, n = 5): Term[] {
  return TERMS.filter((t) => { const r = s.rows[t.id]; return !!r && (r.r ?? 0) >= 4 && !r.known; })
    .sort((a, b) => { const x = s.rows[a.id]!, y = s.rows[b.id]!; return (x.recalled ?? 0) - (y.recalled ?? 0) || (x.next ?? 0) - (y.next ?? 0); }).slice(0, n);
}
/** The right meaning among two others from its topic, in an order the word itself decides (the same every time). */
export function choicesFor(t: Term, round = 0): Term[] {
  const near = TERMS.filter((x) => x.topic === t.topic && x.id !== t.id).sort((a, b) => Math.abs(a.level - t.level) - Math.abs(b.level - t.level) || a.id.localeCompare(b.id));
  const h = [...t.id].reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, 7 + round);
  const pool = near.slice(0, 12), one = pool[h % pool.length]!, two = pool.filter((x) => x !== one)[(h >>> 4) % (pool.length - 1)]!;
  const out = [one, two];
  out.splice(h % 3, 0, t);
  return out;
}

export type Standing = "known" | "learning" | "new";
/** Known: he said so, or it is at or under his level. Learning: opened or rated, not known. New: the rest. */
export function standing(s: Terms, t: Term): Standing {
  const r = s.rows[t.id];
  if (r?.known) return "known";
  if (r && (r.r || r.seen)) return "learning";
  return t.level <= s.levels[t.topic] ? "known" : "new";
}
export function indexOf(s: Terms) {
  const count: Record<Standing, number> = { known: 0, learning: 0, new: 0 };
  for (const t of TERMS) count[standing(s, t)]++;
  const overall = Math.round((TOPICS.reduce((n, t) => n + s.levels[t], 0) / TOPICS.length) * 10) / 10;
  return { count, overall };
}
/** The next words to come back, soonest first. */
export function comingBack(s: Terms, now: number, n = 10): { term: Term; at: number }[] {
  return TERMS.flatMap((term) => { const r = s.rows[term.id]; return r && !r.known && (r.next ?? 0) > now ? [{ term, at: r.next! }] : []; }).sort((a, b) => a.at - b.at).slice(0, n);
}
