/**
 * 📡 FEEDLINE (J, 26 Nov: "collapsed or not i should always see a line from the terminal describing its work and
 * adding to this line for each update but remaining succinct … a checklist … of every possible data feed"). Pure: no
 * page, no store.
 *
 *   · `runningLine`: the chat's terminal (its messages, timeline and steps, as `terminalOf` reads them) as one line,
 *     newest at the right end. Each new step adds to the right; older words drop off the left. Plain words: no paths,
 *     ids, links or markdown.
 *   · `FEEDS`: every feed a chat card can show that the Builder can really read off the chat's row (or the Helper's
 *     watch read). The ones the row does not carry are in `LEFT_OUT`, with why.
 */
import type { LaneChat } from "../lanes.ts";
import { terminalOf } from "../watch/watch.ts";

/** How many of the newest terminal lines make the line, and how long it may get before the oldest words go. */
export const LINE_ENTRIES = 6;
export const LINE_CHARS = 220;
const ENTRY_CHARS = 90;
export const LINE_JOIN = " › ";

/** One terminal line in plain words: no markdown, links, file paths, chat ids or long hex ids. */
export function plainWords(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*|__|^#+\s*/g, "")
    .replace(/\blocal_[0-9a-f-]{8,}\b/gi, "")
    .replace(/\b[0-9a-f]{12,}\b/gi, "")
    /* A path (has a slash or backslash) keeps only its last part's name: "src/a/Header.tsx" → "Header.tsx". */
    .replace(/(?:[A-Za-z]:)?(?:[\w.@~-]*[\\/])+([\w.@-]+)/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .trim();
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, s.lastIndexOf(" ", n - 1) > n * 0.6 ? s.lastIndexOf(" ", n - 1) : n - 1)}…` : s);

/**
 * The running line, oldest words first, newest at the end. Repeats in a row are said once. The row's `last` and
 * `report` count as its newest message when the terminal has nothing newer. Empty: nothing written yet.
 */
export function runningLine(chat: Pick<LaneChat, "messages" | "history" | "whole" | "last" | "report">): string {
  const lines = terminalOf(chat).map((t) => plainWords(t.text.split("\n")[0] ?? "")).filter(Boolean);
  const tail = plainWords((chat.report || chat.last || "").split("\n")[0] ?? "");
  if (tail && lines[lines.length - 1] !== tail && !lines.includes(tail)) lines.push(tail);
  const kept: string[] = [];
  for (const l of lines) if (kept[kept.length - 1] !== l) kept.push(l);
  const words = kept.slice(-LINE_ENTRIES).map((l) => cut(l, ENTRY_CHARS)).join(LINE_JOIN);
  if (words.length <= LINE_CHARS) return words;
  /* The oldest words go first, cut at a word, so the line always ends on the newest. */
  const from = words.length - LINE_CHARS;
  const sp = words.indexOf(" ", from);
  return `…${words.slice(sp > 0 && sp < from + 30 ? sp + 1 : from)}`;
}

/** A feed J can tick on or off for every chat card. `shown`: on the card today, so on until J says no. */
export interface Feed { key: FeedKey; words: string; shown: boolean }
export type FeedKey = "line" | "context" | "steps" | "model" | "questions" | "pictures" | "age" | "spent" | "compacted" | "turns" | "coordinator" | "files" | "made" | "merge" | "state";

/**
 * 📡 FEEDLINE 2 (J, 26 Nov): the running line is always on ("One good line at all times is always a must"), and
 * context left the card ("The context is redundant info we have it at the bottom": the steps row still shows it), so
 * neither is on the list any more. Their keys stay so an old saved pick still reads.
 */
export const FEEDS: readonly Feed[] = [
  { key: "steps", words: "Steps taken of its budget", shown: true },
  { key: "model", words: "Model and effort", shown: true },
  { key: "questions", words: "Questions waiting for you", shown: true },
  { key: "pictures", words: "Pictures to look at", shown: true },
  { key: "age", words: "Time since its last step", shown: true },
  { key: "spent", words: "Tokens spent so far", shown: true },
  { key: "compacted", words: "Times its context was compacted", shown: true },
  { key: "state", words: "How it stands (working, waits, done)", shown: false },
  { key: "turns", words: "Turns taken", shown: false },
  { key: "coordinator", words: "Its coordinator", shown: false },
  { key: "files", words: "Files it finished for you", shown: false },
  { key: "made", words: "Things it made before", shown: false },
  { key: "merge", words: "Ready to merge", shown: false },
];

/** Feeds the brief named that the Builder cannot read off a chat's row today, so they are not on the list. */
export const LEFT_OUT: readonly { words: string; why: string }[] = [
  { words: "Its folder", why: "the row does not carry it and the Helper does not send it" },
  { words: "Files it changed", why: "only the files it finished for you are on the row, not its edits" },
  { words: "Tests passing", why: "no chat writes its test results on its row" },
  { words: "Its branch", why: "the Helper hides branch names on purpose" },
];

export type FeedPicks = Record<FeedKey, boolean>;
export const DEFAULT_PICKS: FeedPicks = { line: true, context: false, ...Object.fromEntries(FEEDS.map((f) => [f.key, f.shown])) } as FeedPicks;

/** A saved pick laid over the defaults: unknown keys go, missing keys take their default. */
export function readPicks(raw: unknown): FeedPicks {
  const out = { ...DEFAULT_PICKS };
  if (raw && typeof raw === "object") for (const f of FEEDS) { const v = (raw as Record<string, unknown>)[f.key]; if (typeof v === "boolean") out[f.key] = v; }
  return out;
}

const STATE_WORDS: Record<string, string> = { work: "working", need: "waits on you", done: "finished", park: "parked" };

/** The extra feeds (off the card today) J ticked on, as short words for one small row. */
export function extrasOf(chat: Pick<LaneChat, "state" | "turns" | "runBy" | "files" | "products" | "toMerge">, picks: FeedPicks, coordName: (id: string) => string = () => ""): { key: FeedKey; words: string }[] {
  const out: { key: FeedKey; words: string }[] = [];
  if (picks.state) out.push({ key: "state", words: STATE_WORDS[chat.state] ?? chat.state });
  if (picks.turns && typeof chat.turns === "number") out.push({ key: "turns", words: `${chat.turns} ${chat.turns === 1 ? "turn" : "turns"}` });
  if (picks.coordinator && chat.runBy) { const n = coordName(chat.runBy); if (n) out.push({ key: "coordinator", words: `from ${n}` }); }
  if (picks.files && chat.files?.length) out.push({ key: "files", words: `${chat.files.length} ${chat.files.length === 1 ? "file" : "files"} for you` });
  if (picks.made && chat.products?.length) out.push({ key: "made", words: `made ${chat.products.length} before` });
  if (picks.merge && chat.toMerge) out.push({ key: "merge", words: "ready to merge" });
  return out;
}
