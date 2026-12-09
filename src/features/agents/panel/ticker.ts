/**
 * 📟 TICKER (J, 29 Nov 2026, Builder send 05:39): what each chat pane says, worked out with no imports so a node test
 * can run it straight (`tests/ticker-*.mjs`).
 *  - `timersOf`: the two timers at the right end of the info line: how long the chat has run, and the time since its
 *    most recent message ("the 2minute count is good move that furhtest align right on the chat aside another timer
 *    of its most recent message").
 *  - `tokenParts`: the one token picture on hover ("on hover of one icon should i be shown the token count context and
 *    input output and total token cache read all that one infograph on hover per chat"), replacing "wrote".
 */

export interface SpentParts { total: number; out: number; in?: number; cacheRead?: number; cacheMade?: number }
export interface TimerRow { begun?: number; lastSeen?: string; messages?: { at: string }[]; history?: { at: string }[] }

/** "45s", "4m", "2h", "3d": the same short span the line used before. */
export function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** When the chat last said something: its newest message, else its last step. */
export function lastSaidAt(row: TimerRow): number | null {
  /* 🖥 CPANEL5c (J, 6 Dec 21:55: "the uptime is wrong about the chats"): the newest sign of life, not only the newest message: a chat that works on quietly (steps, a heartbeat) was read as "4h ago" from its last words. */
  const ts = [...(row.messages ?? []), ...(row.history ?? [])].map((m) => Date.parse(m.at)).filter(Number.isFinite);
  const seen = Date.parse(row.lastSeen ?? "");
  if (Number.isFinite(seen)) ts.push(seen);
  return ts.length ? Math.max(...ts) : null;
}

/** The two timers, each null when the row cannot say it. */
export function timersOf(row: TimerRow, now: number): { ran: string | null; since: string | null } {
  const ran = typeof row.begun === "number" && row.begun > 0 && row.begun <= now ? span(now - row.begun) : null;
  const at = lastSaidAt(row);
  return { ran, since: at !== null && at <= now + 60_000 ? span(Math.max(0, now - at)) : null };
}

export interface TokenPart { key: "input" | "cacheMade" | "cacheRead" | "output"; words: string; n: number; colour: string }
export interface TokenPicture { total: number; parts: TokenPart[]; context: { n: number | null; pct: number | null }; known: boolean }

/** The four kinds of tokens the total is made of, and the context now. `known`: the Helper said the parts (newer Helper). */
export function tokenParts(spent: SpentParts | null, ctx: { contextTokens?: number; contextPct?: number }): TokenPicture {
  const total = spent?.total ?? 0, out = spent?.out ?? 0;
  const known = typeof spent?.in === "number" || typeof spent?.cacheRead === "number" || typeof spent?.cacheMade === "number";
  const parts: TokenPart[] = known
    ? [
        { key: "input", words: "Input (new words read)", n: spent!.in ?? 0, colour: "#7fd6ff" },
        { key: "cacheMade", words: "Cache written", n: spent!.cacheMade ?? 0, colour: "#c79bff" },
        { key: "cacheRead", words: "Cache read (re-read)", n: spent!.cacheRead ?? 0, colour: "#5f7ea8" },
        { key: "output", words: "Output (it wrote)", n: out, colour: "#3dffae" },
      ]
    : [
        { key: "input", words: "Input and cache (read)", n: Math.max(0, total - out), colour: "#7fd6ff" },
        { key: "output", words: "Output (it wrote)", n: out, colour: "#3dffae" },
      ];
  const pct = typeof ctx.contextPct === "number" ? Math.round(ctx.contextPct) : null;
  return { total, parts, context: { n: typeof ctx.contextTokens === "number" ? ctx.contextTokens : null, pct }, known };
}

/*
 * 📟 TICKER2 items 4 and 5 (J, 29 Nov 2026, the same Builder send): "I need the chat terminal line to expand a little
 * more on what it needs me to do in its responses per chat and that should be one of the lines that is displayed and i
 * need a rotating news line in this activity line every chat automatically has open, make the color distinct so i know
 * what type of code the chat is trying to tell me".
 *  - `needLine`: what the chat needs J to do, in words (its open question, pictures to look at, a reply, or its report
 *    when it is done), or null when it needs nothing.
 *  - `newsOf`: the rotating news line: the need line first, then its newest real steps, each with a kind and a colour:
 *    red = a question for J, white = ordinary edits or thinking, blue = working on what J queued, green = done.
 */

export type NewsKind = "ask" | "edit" | "queued" | "done";
export const NEWS_INK: Record<NewsKind, string> = { ask: "#ff6b6b", edit: "#f6f1ff", queued: "#6fb8ff", done: "#4ee08a" };
export const NEWS_WORDS: Record<NewsKind, string> = { ask: "a question for you", edit: "edits or thinking", queued: "working on what you sent", done: "done, wants to tell you" };
export interface NewsItem { kind: NewsKind; words: string }
export interface NewsRow { state: string; toMerge?: boolean; sentAt?: number | null; report?: string; last?: string }
export interface NeedIn { question?: string; pictures?: number }
export interface NewsStep { at: number | string; text: string }

const NEWS_CHARS = 140;
const firstLine = (s: string | undefined) => (s ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
const clip = (s: string, n = NEWS_CHARS) => {
  const w = s.replace(/\s+/g, " ").trim();
  if (w.length <= n) return w;
  const sp = w.lastIndexOf(" ", n - 1);
  return `${w.slice(0, sp > n * 0.6 ? sp : n - 1)}…`;
};

/** What the chat needs J to do now, or null. Its words say the step first ("Answer:", "Look at", "Reply:", "Done:"). */
export function needLine(row: NewsRow, need: NeedIn = {}): NewsItem | null {
  const q = firstLine(need.question);
  if (q) return { kind: "ask", words: clip(`Answer its question: ${q}`) };
  const n = need.pictures ?? 0;
  if (n > 0) return { kind: "ask", words: `Look at ${n} ${n === 1 ? "picture" : "pictures"} it made and pick` };
  const said = firstLine(row.report) || firstLine(row.last);
  if (row.state === "need") return { kind: "ask", words: clip(said ? `Reply to it: ${said}` : "It waits for your reply") };
  if (row.state === "done" || row.toMerge) return { kind: "done", words: clip(said ? `Done: ${said}` : "Done: read its report") };
  /* A chat that stopped (its turn over, "rest") with a report has finished and wants to tell J; finished chats leave
     the column, so this is where the green shows most. */
  const rep = firstLine(row.report);
  if (row.state === "rest" && rep) return { kind: "done", words: clip(`Done: ${rep}`) };
  return null;
}

/**
 * The news line, newest first: the need line, then up to `max` steps (housekeeping left out by `quiet`). A step after
 * J's newest send, while the chat works, is blue (working on what he queued); any other step is white.
 */
export function newsOf(row: NewsRow, need: NeedIn, steps: NewsStep[], opts: { max?: number; quiet?: (text: string) => boolean; plain?: (text: string) => string } = {}): NewsItem[] {
  const { max = 4, quiet = () => false, plain = (t: string) => t } = opts;
  const out: NewsItem[] = [];
  const head = needLine(row, need);
  if (head) out.push(head);
  const sent = typeof row.sentAt === "number" && row.sentAt > 0 ? row.sentAt : null;
  const seen = new Set(out.map((o) => o.words));
  const list = [...steps].map((s) => ({ at: typeof s.at === "number" ? s.at : Date.parse(s.at), text: clip(plain(firstLine(s.text))) }))
    .filter((s) => s.text && !quiet(s.text)).sort((a, b) => b.at - a.at);
  for (const s of list) {
    if (out.length >= max + (head ? 1 : 0)) break;
    if (seen.has(s.text) || (head && head.words.includes(s.text))) continue;
    seen.add(s.text);
    out.push({ kind: row.state === "work" && sent !== null && s.at >= sent ? "queued" : "edit", words: s.text });
  }
  return out;
}

/*
 * 🪧 PANESTATUS (J, 7 Dec 2026: "CLAUDE DESKTOP HAS ONE AND EXPANDS ON HOVER IT NEEDS BE THAT ONE"; "put a proper one
 * next to the name of the chat on the right side"): the ONE status sentence on a pane's head. What J must do first
 * (its question, pictures, a reply, its report), else its newest real step, else its job, else its state in words.
 * One line on the head; the whole sentence on hover.
 */
export interface StatusRow extends NewsRow { note?: string }
const STATE_SENTENCE: Record<string, string> = { work: "Working", need: "Waits on you", done: "Finished", park: "Parked", rest: "Idle, waiting for its next turn" };
export function statusSentence(row: StatusRow, need: NeedIn, steps: NewsStep[], opts: { quiet?: (text: string) => boolean; plain?: (text: string) => string } = {}): NewsItem {
  const first = newsOf(row, need, steps, { ...opts, max: 1 })[0];
  if (first) return first;
  const job = firstLine(opts.plain ? opts.plain(row.note ?? "") : row.note);
  if (job && !(opts.quiet ?? (() => false))(job)) return { kind: "edit", words: clip(job, 400) };
  return { kind: row.state === "done" ? "done" : row.state === "need" ? "ask" : "edit", words: STATE_SENTENCE[row.state] ?? "No news yet" };
}

/** How long one pass of the news takes: about 7 characters a second, never under 8 s. */
export const newsSeconds = (items: NewsItem[]): number => Math.max(8, Math.round(items.reduce((a, i) => a + i.words.length + 4, 0) / 7));
