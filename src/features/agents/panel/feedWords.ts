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
import { logOf, terminalOf, tokens, QUIET_MS } from "../watch/watch.ts";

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
export type FeedKey = "line" | "context" | "steps" | "model" | "questions" | "pictures" | "age" | "spent" | "compacted" | "turns" | "coordinator" | "files" | "made" | "merge" | "state"
  /* 📊 INFOLINE (J, 26 Nov: "give me even more options its capable of showing"): every other fact the panel reads. */
  | "pc" | "ran" | "left" | "waited" | "wrote" | "requests" | "helpers" | "jobs" | "edits" | "messages" | "quiet" | "job" | "area" | "kind" | "folder";

/**
 * 📡 FEEDLINE 2 (J, 26 Nov): the running line is always on ("One good line at all times is always a must"), and
 * context left the card ("The context is redundant info we have it at the bottom": the steps row still shows it), so
 * neither is on the list any more. Their keys stay so an old saved pick still reads.
 */
export const FEEDS: readonly Feed[] = [
  { key: "steps", words: "Steps taken of its budget", shown: true },
  { key: "model", words: "Model and effort", shown: false },
  { key: "questions", words: "Questions waiting for you", shown: true },
  { key: "pictures", words: "Pictures to look at", shown: true },
  { key: "age", words: "Time since its last step", shown: true },
  { key: "spent", words: "Tokens spent so far", shown: true },
  { key: "compacted", words: "Times its context was compacted", shown: true },
  { key: "state", words: "How it stands (working, waits, done)", shown: false },
  { key: "turns", words: "Turns taken", shown: true },
  { key: "coordinator", words: "Its coordinator", shown: false },
  { key: "files", words: "Files it finished for you", shown: false },
  { key: "made", words: "Things it made before", shown: false },
  { key: "merge", words: "Ready to merge", shown: false },
  /* 📊 INFOLINE: the new ones, all off until J ticks them (the PC bar was on the card already, so it stays on). */
  { key: "pc", words: "What it uses on your PC", shown: true },
  { key: "ran", words: "How long it has run", shown: false },
  { key: "left", words: "Steps left in its budget", shown: false },
  { key: "waited", words: "How long its oldest question has waited", shown: false },
  { key: "wrote", words: "Tokens it wrote itself", shown: false },
  { key: "requests", words: "Requests it has made", shown: false },
  { key: "helpers", words: "Helpers it has running", shown: false },
  { key: "jobs", words: "Background jobs it left running", shown: false },
  { key: "edits", words: "Files it wrote or edited", shown: false },
  { key: "messages", words: "Messages it has sent", shown: false },
  { key: "quiet", words: "A mark when it goes quiet while working", shown: false },
  { key: "job", words: "Its job in a few words", shown: false },
  { key: "area", words: "What it works on (Builder, Console…)", shown: false },
  { key: "kind", words: "Its kind (chat or coordinator)", shown: false },
  { key: "folder", words: "Its folder", shown: false },
];

/** Feeds the brief named that the Builder cannot read off a chat's row today, so they are not on the list. */
export const LEFT_OUT: readonly { words: string; why: string }[] = [
  { words: "Files it changed, by name", why: "its log counts each write (ticked as \"Files it wrote or edited\"), but paths are cut from the log on purpose" },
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

const STATE_WORDS: Record<string, string> = { work: "working", need: "waits on you", done: "finished", park: "parked", rest: "idle" };

/** 📊 INFOLINE: what a card knows beyond the chat's row: the clock, its open questions and the Helper's watch read. */
export interface FeedMore { now?: number; askedAt?: (string | number)[]; spent?: { total: number; out: number; calls: number } | null; helpers?: number; jobs?: number; coordName?: (id: string) => string }

/** "45s", "30m", "3h", "4d": a span of time as short as it reads. */
export function shortSpan(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** The newer facts J can tick on, each as a few plain words (the checklist's 📊 INFOLINE rows). Nothing to say: no row. */
export function moreOf(chat: Pick<LaneChat, "state" | "begun" | "steps" | "budget" | "lastSeen" | "whole" | "messages" | "title" | "area" | "kind" | "lane">, picks: FeedPicks, more: FeedMore = {}): { key: FeedKey; words: string }[] {
  const out: { key: FeedKey; words: string }[] = [];
  const now = more.now ?? Date.now();
  if (picks.ran && typeof chat.begun === "number" && chat.begun > 0) out.push({ key: "ran", words: `ran ${shortSpan(now - chat.begun)}` });
  if (picks.left && typeof chat.steps === "number" && typeof chat.budget === "number" && chat.budget > 0) { const n = chat.budget - chat.steps; out.push({ key: "left", words: n >= 0 ? `${n} steps left` : `${-n} steps over` }); }
  if (picks.waited && more.askedAt?.length) { const at = Math.min(...more.askedAt.map((a) => (typeof a === "number" ? a : Date.parse(a))).filter(Number.isFinite)); if (Number.isFinite(at)) out.push({ key: "waited", words: `asked ${shortSpan(now - at)} ago` }); }
  if (picks.wrote && more.spent) out.push({ key: "wrote", words: `wrote ${tokens(more.spent.out)}` });
  if (picks.requests && more.spent) out.push({ key: "requests", words: `${more.spent.calls} requests` });
  if (picks.helpers && more.helpers) out.push({ key: "helpers", words: `${more.helpers} ${more.helpers === 1 ? "helper" : "helpers"}` });
  if (picks.jobs && more.jobs) out.push({ key: "jobs", words: `${more.jobs} left running` });
  if (picks.edits) { const n = new Set(logOf(chat).filter((l) => l.kind === "edit").map((l) => l.text)).size; if (n) out.push({ key: "edits", words: `${n} ${n === 1 ? "file" : "files"} written` }); }
  if (picks.messages) { const raw = Array.isArray(chat.whole?.messages) ? (chat.whole!.messages as unknown[]).length : chat.messages?.length ?? 0; if (raw) out.push({ key: "messages", words: `${raw} ${raw === 1 ? "message" : "messages"}` }); }
  if (picks.quiet && chat.state === "work") { const at = Date.parse(chat.lastSeen); if (Number.isFinite(at) && now - at > QUIET_MS) out.push({ key: "quiet", words: `quiet ${shortSpan(now - at)}` }); }
  if (picks.job && chat.title?.trim()) out.push({ key: "job", words: cut(plainWords(chat.title), 44) });
  if (picks.area && chat.area?.trim()) out.push({ key: "area", words: chat.area.trim() });
  if (picks.kind) out.push({ key: "kind", words: chat.kind === "coordinator" ? "coordinator" : "chat" });
  if (picks.folder && chat.lane?.trim() && chat.kind !== "coordinator") out.push({ key: "folder", words: `work-${chat.lane.trim()}` });
  return out;
}

/**
 * 📊 INFOLINE (J, 26 Nov: "without these lines that always mention merging and all that is the space of it"): words
 * about the chat's own housekeeping (pushed, waits to merge, tests pass, handover) say nothing J acts on. A step of real work ("Ran the type check") is not housekeeping.
 */
export const isHousekeeping = (text: string): boolean => /\b(push(ed)?|merg(e|ed|ing)|pull request|PR body|tests? (pass|passes|green)|handover|whats-new)\b/i.test(text);

/** The running line without the housekeeping steps. Empty when nothing else was written. */
export function calmLine(chat: Pick<LaneChat, "messages" | "history" | "whole" | "last" | "report">): string {
  return runningLine(chat).split(LINE_JOIN).filter((p) => p && !isHousekeeping(p)).join(LINE_JOIN);
}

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
