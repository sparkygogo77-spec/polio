/**
 * ⚡ ROWSONLY (21 Dec 2026): a read of the chats sends only the rows that changed.
 *
 * The answer to `GET /lanes` had grown to 7.3 MB (1,120 chats, 547 rounds). While any chat works something in it is new on
 * every read, so all of it crossed over and was read again every 5 s: about 76 ms of the page's own thread each time, a
 * visible hitch in the 3D view. A Builder now says which answer it already holds (`?have=<tag>`), and the rows that are
 * still the same come back as their number in that answer.
 *
 *   plain answer          { feed, beats, now, inbox?, tagWords?, verdicts? }            no `have`: an older Builder, as before
 *   whole, with a tag     the same, then `tag`                                          `have=new`, or a tag no longer kept
 *   changes only          { feed, beats, now, ..., base, tag }                          `base` is the tag that was asked with
 *
 * In a "changes only" answer a row (or a whole shelf: inbox, tagWords, verdicts) that did not change is a plain number: its
 * place in the list both sides make by walking an answer the same way (`WALK`). `feed: true` means nothing in the feed
 * changed (its `updated` time aside, which nothing draws). Rows are objects, so a number is never a row of its own.
 *
 * Pure, no imports: the Helper, the Builder's own route and the page share it, and node tests import it straight.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
/** WALK: the feed's chats, coordinator by coordinator, then these lists of the feed, then these shelves beside it. */
const LISTS = ["iterations", "neonPrompts", "checks", "merges", "decisions"] as const;
const SHELVES = ["inbox", "tagWords", "verdicts"] as const;

/** One answer, taken apart: every row as its JSON text, in walking order. */
interface Version { tag: string; rows: string[]; feedRows: number; bones: string; at: Map<string, number> | null }
/** How many answers back a page may be and still get changes only (several tabs, a slow one). */
const KEEP = 8;

/** Row texts by the row itself: a quiet row is written out once, not on every read. */
const texts = new WeakMap<object, string>();
const textOf = (v: unknown): string => {
  if (!v || typeof v !== "object") return typeof v === "number" ? "null" : JSON.stringify(v) ?? "null";
  let t = texts.get(v);
  if (t === undefined) { t = JSON.stringify(v); texts.set(v, t); }
  return t;
};

/**
 * The feed with each row given by `row` (its text, from its place). `updated` is left out of the bones two answers are
 * compared by.
 */
function writeFeed(feed: Obj, row: (v: unknown) => string, bones: boolean): string {
  const list = (v: unknown[]) => `[${v.map(row).join(",")}]`;
  const out: string[] = [];
  const put = (o: string[], k: string, text: string | undefined) => { if (text !== undefined) o.push(`${JSON.stringify(k)}:${text}`); };
  /* The chats are walked first whatever order the keys come in, so both sides count alike. */
  const coordinators = Array.isArray(feed.coordinators) ? `[${feed.coordinators.map((c) => {
    if (!isObj(c)) return JSON.stringify(c) ?? "null";
    const mine: string[] = [];
    for (const [k, v] of Object.entries(c)) put(mine, k, k === "chats" && Array.isArray(v) ? list(v) : JSON.stringify(v));
    return `{${mine.join(",")}}`;
  }).join(",")}]` : undefined;
  const lists = new Map<string, string>();
  for (const k of LISTS) if (Array.isArray(feed[k])) lists.set(k, list(feed[k]));
  for (const [k, v] of Object.entries(feed)) {
    if (bones && k === "updated") continue;
    put(out, k, k === "coordinators" && coordinators !== undefined ? coordinators : lists.get(k) ?? JSON.stringify(v));
  }
  return `{${out.join(",")}}`;
}

/** Every row of an answer (parsed), in walking order: what the page holds to put the numbers back. */
export function rowsOf(answer: Obj): unknown[] {
  const rows: unknown[] = [], feed = answer.feed;
  if (isObj(feed)) {
    if (Array.isArray(feed.coordinators)) for (const c of feed.coordinators) if (isObj(c) && Array.isArray(c.chats)) for (const x of c.chats) rows.push(x);
    for (const k of LISTS) { const v = feed[k]; if (Array.isArray(v)) for (const x of v) rows.push(x); }
  }
  for (const k of SHELVES) if (answer[k] && typeof answer[k] === "object") rows.push(answer[k]);
  return rows;
}

/** Keeps the last few answers of one board and writes each new one against the one the page holds. */
export class LanesWriter {
  private kept: Version[] = [];
  private n = 0;
  /** Different on every start, so a tag from before a restart is never taken for one of ours. */
  private readonly boot = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  write(answer: Obj, have: string): string {
    const feed = isObj(answer.feed) ? answer.feed : null;
    const rows: string[] = [];
    const bones = feed ? writeFeed(feed, (v) => { rows.push(textOf(v)); return "0"; }, true) : "null";
    const feedRows = rows.length;
    for (const k of SHELVES) if (answer[k] && typeof answer[k] === "object") rows.push(textOf(answer[k]));
    const shelves = SHELVES.filter((k) => answer[k] && typeof answer[k] === "object").join();

    const last = this.kept[this.kept.length - 1];
    let now: Version;
    if (last && last.bones === `${shelves}|${bones}` && last.rows.length === rows.length && rows.every((t, i) => t === last.rows[i])) now = last;
    else {
      now = { tag: `${this.boot}.${++this.n}`, rows, feedRows, bones: `${shelves}|${bones}`, at: null };
      this.kept.push(now);
      if (this.kept.length > KEEP) this.kept.shift();
    }
    const base = this.kept.find((v) => v.tag === have) ?? null;
    if (base && !base.at) { base.at = new Map(); for (const [i, t] of base.rows.entries()) if (!base.at.has(t)) base.at.set(t, i); }

    let i = 0;
    const next = () => { const t = rows[i++]!, at = base?.at!.get(t); return at === undefined ? t : String(at); };
    const sameFeed = !!base && !!feed && base.feedRows === feedRows && base.bones.slice(base.bones.indexOf("|")) === `|${bones}` && rows.slice(0, feedRows).every((t, k) => t === base.rows[k]);
    const out: string[] = [];
    if (sameFeed) { out.push(`"feed":true`); i = feedRows; }
    else out.push(`"feed":${feed ? writeFeed(feed, next, false) : "null"}`);
    out.push(`"beats":${JSON.stringify(answer.beats ?? [])}`, `"now":${JSON.stringify(answer.now ?? 0)}`);
    for (const k of SHELVES) if (answer[k] && typeof answer[k] === "object") out.push(`"${k}":${next()}`);
    if (base) out.push(`"base":"${base.tag}"`);
    out.push(`"tag":"${now.tag}"`);
    return `{${out.join(",")}}`;
  }
}

/** What the page holds: the last tagged answer, its feed, and its rows in walking order. */
export interface Held { tag: string; feed: unknown; rows: unknown[] }

/**
 * A tagged answer put back together, and what to hold for the next one. Rows that did not change are the very same
 * objects as before, so whoever read them once need not again. Null: it was written against an answer the page does not
 * hold (ask again with `have=new`).
 */
export function readTagged(answer: Obj, held: Held | null): { answer: Obj; held: Held } | null {
  if (typeof answer.tag !== "string") return null;
  const out: Obj = { ...answer };
  if (answer.base !== undefined) {
    if (!held || held.tag !== answer.base) return null;
    let ok = true;
    const row = (v: unknown) => { if (typeof v !== "number") return v; if (!(v in held.rows)) { ok = false; return null; } return held.rows[v]; };
    if (answer.feed === true) out.feed = held.feed;
    else if (isObj(answer.feed)) {
      const feed: Obj = { ...answer.feed };
      if (Array.isArray(feed.coordinators)) feed.coordinators = feed.coordinators.map((c) => (isObj(c) && Array.isArray(c.chats) ? { ...c, chats: c.chats.map(row) } : c));
      for (const k of LISTS) { const v = feed[k]; if (Array.isArray(v)) feed[k] = v.map(row); }
      out.feed = feed;
    }
    for (const k of SHELVES) if (k in out) out[k] = row(out[k]);
    if (!ok) return null;
  }
  delete out.base;
  return { answer: out, held: { tag: answer.tag, feed: out.feed, rows: rowsOf(out) } };
}

/** `?have=` as a server takes it: a tag, `new`, or null when the Builder did not say (then it gets the plain answer). */
export const haveOf = (url: string | undefined): string | null => {
  const m = /[?&]have=([\w.]{1,60})(?:&|$)/.exec(url ?? "");
  return m ? m[1]! : null;
};
