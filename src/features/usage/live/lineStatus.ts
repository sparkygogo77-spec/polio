/**
 * 📊 USAGELINES (J, 12 Dec 2026: "the status line thinking lengths should be represented by lengths of the line being
 * alternatively colored by the color of the font and match the status lines that are in the chat panes, lets make models or
 * blender modeling a light orange, pick some good colors for the rest"): what a step was spent on, and the stretches a
 * chat's steps make. Pure, so tests/usagelines.mjs reads it with no page.
 *
 * A status the panes have too takes the panes' own word and ink (`FEED_KINDS`), and J's recolour of it (`line:<status>`)
 * counts in both places. Research, documents, modelling and restructuring are the graph's own.
 */
import { FEED_KINDS } from "../../agents/panel/oneFeed.ts";
import type { FactStep } from "../usageFacts.ts";

export type LineStatus = "read" | "research" | "doc" | "edit" | "model" | "tidy" | "run" | "test" | "build" | "picture" | "merge" | "helper" | "message" | "plan" | "lock";
const pane = (k: keyof typeof FEED_KINDS) => ({ word: FEED_KINDS[k].word, ink: FEED_KINDS[k].ink });
export const STATUS: Record<LineStatus, { word: string; ink: string }> = {
  plan: pane("plan"), read: pane("read"), research: { word: "Researching", ink: "#4d8dff" }, edit: { word: "Changing code", ink: FEED_KINDS.edit.ink },
  doc: { word: "Writing a document", ink: "#d4f04a" }, model: { word: "Modelling", ink: "#ffc08a" }, tidy: { word: "Restructuring", ink: "#ff7d6b" },
  run: pane("run"), test: pane("test"), build: pane("build"), picture: pane("picture"), merge: pane("merge"), helper: pane("helper"), message: pane("message"), lock: pane("lock"),
};
export const STATUS_ORDER = Object.keys(STATUS) as LineStatus[];

const MODELLING = /\bblender\b|\blantern_|\.blend\b|\.glb\b|\bmodell?ing\b|\bmesh(?:es)?\b|\brigg?(?:ed|ing)?\b|\bsculpt|\bvoxel|\bviewport\b/i;
const TIDY = /\brefactor|\brestructur|\brenam(?:e|ing)\b|\bsplit out\b|\bmove\b.*\b(?:files?|folders?)\b|\btidy\b/i;
/** A command, by the words the chat gave it. The first that fits wins. */
const BY_WORDS: [RegExp, LineStatus][] = [
  [MODELLING, "model"], [TIDY, "tidy"],
  [/\b(?:push|merge|commit|rebase|pull request|PR)\b/i, "merge"],
  [/\b(?:tests?|type ?-?check|typecheck|tsc|lint|verify)\b/i, "test"],
  [/\b(?:build|compile)\b/i, "build"],
  [/\b(?:screenshot|pictures?|shoot|capture)\b/i, "picture"],
  [/^(?:wait|poll|sleep)\b/i, "lock"],
  [/^(?:edit|patch|replace|apply|write|update|fix|insert|add|change)\b/i, "edit"],
  [/^(?:list|show|read|find|search|look|print|view|count|inspect|grep|check|see)\b/i, "read"],
];

export function statusOf(s: Pick<FactStep, "kind" | "what">): LineStatus {
  const what = (s.what || "").replace(/ \+ \d+ more$/, "");
  if (!what) return s.kind === "reply" ? "message" : "plan";
  if (what.startsWith("said: ")) return "message";
  const cut = what.indexOf(":"), tool = (cut < 0 ? what : what.slice(0, cut)).trim(), words = cut < 0 ? "" : what.slice(cut + 1).trim();
  if (/^(?:Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return /\.(?:md|txt|docx?|pdf)$/i.test(words) ? "doc" : "edit";
  if (/^(?:Read|Grep|Glob|LS|Skill)$/.test(tool)) return "read";
  if (/^(?:WebSearch|WebFetch|get_page_text|read_page|navigate|find)$/.test(tool)) return "research";
  if (/^(?:Agent|Task|Workflow|SendMessage|start_session|send_message)$/.test(tool)) return "helper";
  if (/^(?:ScheduleWakeup|TaskStop|Monitor|TaskOutput)$/.test(tool)) return "lock";
  if (/^(?:update_plan|wrap_up|TodoWrite|ToolSearch|mark_chapter|ExitPlanMode|EnterPlanMode)$/.test(tool)) return "plan";
  if (/^(?:SendUserFile|AskUserQuestion)$/.test(tool)) return "message";
  if (/^(?:computer|screenshot|browser_batch|app_screenshot)$/.test(tool)) return "picture";
  if (/^(?:publish_version|publish_files|edit_version|show_widget)$/.test(tool)) return "doc";
  if (MODELLING.test(tool)) return "model";
  return BY_WORDS.find(([re]) => re.test(words))?.[1] ?? "run";
}

/** "7 turns · 2.3M a turn": a chat's turns and what one cost on average. */
export function turnFacts(c: { steps: Pick<FactStep, "tokens" | "turn">[]; turns: { n: number }[] }): { turns: number; avg: number; nth: (turn: number) => number } {
  const ns = (c.turns.length ? c.turns.map((t) => t.n) : [...new Set(c.steps.map((s) => s.turn))]).sort((a, b) => a - b);
  const total = c.steps.reduce((a, s) => a + s.tokens, 0);
  return { turns: ns.length, avg: ns.length ? total / ns.length : 0, nth: (turn) => ns.filter((n) => n <= turn).length };
}

export interface Stretch {
  status: LineStatus; from: number; to: number; ms: number; tokens: number; steps: number;
  files: { f: string; add: number; gone: number }[]; words: string[];
  /** The other statuses folded into it, so a summary hides nothing. */
  also: LineStatus[];
  /** Tokens a minute against the chat's own pace: 2 is twice as steep as the whole line. */
  steep: number;
}
/** A gap longer than this is a rest, not time spent (liveMath's RUN_MS). */
const REST_MS = 3 * 60_000;
const wordsOf = (s: Pick<FactStep, "what">) => { const w = (s.what || "").replace(/ \+ \d+ more$/, ""), i = w.indexOf(":"); return i < 0 ? "" : w.slice(i + 1).trim(); };
const addFiles = (a: Stretch["files"], b: Stretch["files"]) => { for (const x of b) { const had = a.find((y) => y.f === x.f); if (had) { had.add += x.add; had.gone += x.gone; } else a.push({ ...x }); } };

/**
 * What a chat did, in the order of its line: neighbouring steps of one status are one stretch, then the cheapest stretch
 * goes into the neighbour that cost more until `max` are left. Every changed file and every token stays in the list.
 */
export function summaryOf(steps: FactStep[], max = 24): Stretch[] {
  const out: Stretch[] = [];
  const join = (a: Stretch, b: Stretch): Stretch => {
    const big = b.tokens > a.tokens ? b : a, small = big === a ? b : a, files = a.files.map((x) => ({ ...x }));
    addFiles(files, b.files);
    return {
      status: big.status, from: a.from, to: b.to, ms: a.ms + b.ms, tokens: a.tokens + b.tokens, steps: a.steps + b.steps, files,
      words: [...new Set([...big.words, ...(small.status === big.status ? small.words : [])])].slice(0, 3),
      also: [...new Set([...big.also, small.status, ...small.also])].filter((k) => k !== big.status), steep: 0,
    };
  };
  let prev = steps[0]?.at ?? 0;
  for (const s of steps) {
    const status = statusOf(s), gap = s.at - prev, w = wordsOf(s);
    prev = s.at;
    const one: Stretch = { status, from: s.at, to: s.at, ms: gap > REST_MS || gap <= 0 ? 15_000 : gap, tokens: s.tokens, steps: 1, files: [], words: w ? [w] : [], also: [], steep: 0 };
    addFiles(one.files, s.files ?? []);
    const last = out[out.length - 1];
    if (last && last.status === status) out[out.length - 1] = join(last, one); else out.push(one);
  }
  while (out.length > Math.max(1, max)) {
    let k = 0;
    for (let i = 1; i < out.length; i++) if (out[i]!.tokens < out[k]!.tokens) k = i;
    const left = out[k - 1], right = out[k + 1], to = !left ? k : !right || left.tokens >= right.tokens ? k - 1 : k;
    out.splice(to, 2, join(out[to]!, out[to + 1]!));
    /* Two of one status now side by side are one stretch. */
    for (let i = out.length - 1; i > 0; i--) if (out[i]!.status === out[i - 1]!.status) out.splice(i - 1, 2, join(out[i - 1]!, out[i]!));
  }
  const ms = out.reduce((a, s) => a + s.ms, 0), tokens = out.reduce((a, s) => a + s.tokens, 0);
  for (const s of out) s.steep = tokens && ms ? s.tokens / s.ms / (tokens / ms) : 0;
  return out;
}
/** From this steepness a stretch is pointed out. */
export const STEEP = 1.6;
/** "now", "40 s", "12 min", "2 h 5 min". */
export const spanOf = (ms: number) => { const s = Math.round(ms / 1000), m = Math.round(s / 60); return s < 60 ? `${s} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
