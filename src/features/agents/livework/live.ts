/**
 * 👾 LIVEWORK (J, 28 Nov: "so i can see what im physically waiting on in the work space"): a chat's cursor on the
 * very part J sent it, while it is changing that part, with the change rendering in there.
 *
 * 👾 LIVEWORK 2 (J, 28 Nov, after #590: "these cursors and tabs are useless I dont want to see them unless im watching
 * them working on what i submitted to them live"): no cursor for work that is not on his screen (no stack of PR
 * bodies, notes or scripts at the right), nothing in a corner. A cursor shows only while a chat is changing a part J
 * marked with Mark up, on that part.
 *
 * Where it comes from: Pleo's hook writes one line per change a chat makes (`agents/hooks/livework.mjs`); the Helper
 * hands the Builder the last half hour of those and the parts J marked in the last three days (GET /lanes/live:
 * `events` and `asks`). A change is on J's part when its file is the source file his mark names, or its new lines
 * name the part's data attribute. Read every 2 s while the Helper answers and the tab shows; nothing is written back.
 */
import { create } from "zustand";
import type { LaneChat, LanesFeed } from "../lanes";

export type LiveKind = "edit" | "write" | "run";
export interface LiveEvent { at: string; chat: string; kind: LiveKind; file: string; folder: string; add: string; lines: number; gone: number }
/** A part J marked: what finds it on screen (board node id, data attribute, owner pane, name) and its source file. */
export interface AskPart { at: string; n: number; nodeId: string; attr: string; owner: string; name: string; file: string }

/** One chat at work on one of J's parts, now. */
export interface Working {
  chat: string;
  code: string;
  emoji: string;
  colour: string;
  part: AskPart;
  /** The change: its file, the first new lines, lines in and out, when. */
  file: string;
  add: string;
  lines: number;
  gone: number;
  at: number;
  /** What it is running now when that came after the change ("Run the type check"), else "". */
  doing: string;
}

/** A change counts as live this long; after it the cursor goes (J: "live"). */
export const LIVE_NOW_MS = 2 * 60_000;
export const POLL_LIVE_MS = 2000;

/** Named coordinator colours as they show on the nebula (vibrant, contrasting: taste rule 5). */
const NAMED: Record<string, string> = { green: "#3dffae", blue: "#4da3ff", yellow: "#ffe14d", red: "#ff5d6c", purple: "#c07bff", amber: "#ffb547", pink: "#ff7ad9", cyan: "#35e8ff", orange: "#ff8a3d" };
const SWARM = ["#ff7ad9", "#35e8ff", "#ffe14d", "#3dffae", "#c07bff", "#ff8a3d", "#4da3ff", "#ff5d6c"];
export const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** A chat's colour: its own when its row has one, else a steady one of the swarm's, by its id. */
export function colourFor(chat: string, own?: string): string {
  const o = (own || "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(o)) return o;
  if (NAMED[o]) return NAMED[o];
  return SWARM[hashOf(chat) % SWARM.length]!;
}

/** Every chat in the feed by its id. */
export function chatsById(feed: LanesFeed | null): Map<string, LaneChat> {
  const m = new Map<string, LaneChat>();
  for (const c of feed?.coordinators ?? []) for (const x of c.chats ?? []) m.set(x.id, x);
  return m;
}

/** The data attribute's name alone ("data-molten" of "data-molten=1"). */
const attrName = (a: string) => a.split("=")[0] ?? "";

/** The Builder's own source (what draws his parts), not tests, notes, scripts or the Helper. */
export const isSource = (file: string) => /(^|\/)src\/.+\.(tsx?|css)$/.test(file.replace(/\\/g, "/"));

/** Does this change touch this part? Its file is the mark's source file, or its new lines name the part's attribute. */
export function touches(e: Pick<LiveEvent, "file" | "add">, p: AskPart): boolean {
  if (!e.file) return false;
  if (p.file && e.file === p.file) return true;
  /* 🧭 WORKSPACE3 (J, 29 Nov ~22:00: "the workspace cursor is also messing with my thing"): a test, note, script or
     PR body that only names the part's attribute (a test reading [data-manager-column-body]) is not work on it; only
     the Builder's own source can be. */
  if (!isSource(e.file)) return false;
  const a = attrName(p.attr);
  return a.length > 6 && e.add.includes(a);
}

/**
 * The chats at work on J's parts now: one per chat, its newest change of the last `LIVE_NOW_MS` that touches a part
 * he marked (the newest mark first when two fit). A chat writing anything else (a PR body, a note, a script, a file of
 * no part of his) draws nothing.
 */
export function workingOf(events: readonly LiveEvent[], asks: readonly AskPart[], chats: Map<string, LaneChat>, now = Date.now()): Working[] {
  const newestFirst = [...asks].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const by = new Map<string, Working>();
  for (const e of events) {
    const at = Date.parse(e.at);
    if (!Number.isFinite(at) || now - at > LIVE_NOW_MS) continue;
    const was = by.get(e.chat);
    if (e.kind === "run") { if (was && at >= was.at) by.set(e.chat, { ...was, doing: e.add }); continue; }
    const part = newestFirst.find((p) => touches(e, p));
    if (!part) continue;
    const row = chats.get(e.chat);
    if (!row || row.archived || row.hidden) continue;
    by.set(e.chat, { chat: e.chat, code: row.code || row.name, emoji: row.emoji || "", colour: colourFor(e.chat, row.colour), part, file: e.file, add: e.add, lines: e.lines, gone: e.gone, at, doing: "" });
  }
  return [...by.values()].sort((a, b) => a.at - b.at);
}

/** CSS for an attribute as the mark wrote it: `data-x` or `data-x=value`. */
export function attrSelector(a: string): string {
  const m = /^(data-[a-z0-9-]+)(?:=(.*))?$/i.exec(a);
  if (!m) return "";
  return m[2] === undefined ? `[${m[1]}]` : `[${m[1]}="${m[2].replace(/["\\]/g, "\\$&")}"]`;
}
/** The ways to find a marked part on screen, surest first: its board node, its attribute inside its owner pane, its attribute, its label. */
export function selectorsFor(p: AskPart): string[] {
  const out: string[] = [];
  if (p.nodeId) out.push(`[data-node-id="${p.nodeId}"]`);
  const a = attrSelector(p.attr), o = attrSelector(p.owner);
  if (a && o) out.push(`${o} ${a}`, `${o}${a}`);
  if (a) out.push(a);
  if (p.name) { const n = p.name.replace(/["\\]/g, "\\$&"); out.push(`[aria-label="${n}"]`, `[title="${n}"]`); }
  return out;
}

/** The file as J reads it: its name. */
export const fileName = (file: string) => file.split("/").filter(Boolean).pop() ?? "";

/* ------------------------------------------------------------ reading */

interface LiveState { events: LiveEvent[]; asks: AskPart[]; readAt: number; demo: boolean }
export const useLiveWork = create<LiveState>(() => ({ events: [], asks: [], readAt: 0, demo: false }));

const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const listOf = (raw: unknown, key: string): unknown[] => (raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>)[key]) ? (raw as Record<string, unknown[]>)[key]! : []);

/** Plain fields only, as the Helper sends them; anything else is dropped. */
export function readEvents(raw: unknown): LiveEvent[] {
  return listOf(raw, "events").flatMap((x): LiveEvent[] => {
    if (!x || typeof x !== "object") return [];
    const r = x as Record<string, unknown>;
    const kind = r.kind === "edit" || r.kind === "write" || r.kind === "run" ? r.kind : null;
    if (!kind || typeof r.chat !== "string" || typeof r.at !== "string") return [];
    return [{ at: r.at, chat: r.chat, kind, file: str(r.file, 200), folder: str(r.folder, 64), add: str(r.add, 600), lines: num(r.lines), gone: num(r.gone) }];
  });
}
export function readAsks(raw: unknown): AskPart[] {
  return listOf(raw, "asks").flatMap((x): AskPart[] => {
    if (!x || typeof x !== "object") return [];
    const r = x as Record<string, unknown>;
    if (typeof r.at !== "string") return [];
    const p: AskPart = { at: r.at, n: num(r.n), nodeId: str(r.nodeId, 64), attr: str(r.attr, 160), owner: str(r.owner, 160), name: str(r.name, 120), file: str(r.file, 200) };
    return p.nodeId || p.attr || p.name ? [p] : [];
  });
}

let timer: ReturnType<typeof setTimeout> | null = null;
let users = 0;
async function readOnce(origin: string) {
  if (useLiveWork.getState().demo) return;
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 2500);
  try {
    const r = await fetch(`${origin}/lanes/live`, { cache: "no-store", signal: stop.signal });
    if (!r.ok) return;
    const j = (await r.json()) as unknown;
    useLiveWork.setState({ events: readEvents(j), asks: readAsks(j), readAt: Date.now() });
  } catch { /* no Helper: nothing to draw */ } finally { clearTimeout(t); }
}
/** Read while a layer shows; returns the stop. `ask()` says whether to ask now (the Helper answers, the tab shows). */
export function watchLive(origin: string, ask: () => boolean): () => void {
  users++;
  const tick = () => { timer = setTimeout(async () => { if (ask()) await readOnce(origin); if (users > 0) tick(); }, POLL_LIVE_MS); };
  if (users === 1) { if (ask()) void readOnce(origin); tick(); }
  return () => { users--; if (users <= 0 && timer) { clearTimeout(timer); timer = null; } };
}

/* ------------------------------------------------------------ the sample (`?livework=demo`, for pictures and checks) */

/**
 * J marked the Mark up button and the tool picker; one chat changes the Mark up button's file, one writes its PR
 * body (drawn: nothing), one changes the tool picker (its new lines name the picker's attribute).
 */
export function sampleAsks(now = Date.now()): AskPart[] {
  const at = new Date(now - 3600_000).toISOString();
  return [
    { at, n: 1, nodeId: "", attr: "data-markup-button", owner: "", name: "Mark up", file: "src/features/markup/MarkupButton.tsx" },
    { at, n: 2, nodeId: "", attr: "data-tool-picker", owner: "", name: "", file: "" },
  ];
}
export function sampleEvents(now = Date.now()): LiveEvent[] {
  const at = (s: number) => new Date(now - s * 1000).toISOString();
  return [
    { at: at(40), chat: "local_demo-icons", kind: "edit", file: "src/features/markup/MarkupButton.tsx", folder: "work-icons", add: "<Pencil className=\"size-4\" />\n<span>Mark up</span>", lines: 2, gone: 1 },
    { at: at(25), chat: "local_demo-console", kind: "write", file: "handovers/open/console3-pr-body.md", folder: "", add: "P2 · generality 5\n# CONSOLE3", lines: 2, gone: 0 },
    { at: at(8), chat: "local_demo-tests", kind: "edit", file: "src/features/console/ControlConsole.tsx", folder: "work-inbox", add: "<div data-tool-picker=\"\" role=\"group\"\n  className=\"flex gap-3 rounded-xl\">", lines: 2, gone: 2 },
    { at: at(3), chat: "local_demo-tests", kind: "run", file: "", folder: "", add: "Run the type check", lines: 0, gone: 0 },
  ];
}
export function sampleChats(): Map<string, LaneChat> {
  const row = (id: string, code: string, emoji: string, colour?: string): LaneChat => ({ id, name: code, code, emoji, lane: code.toLowerCase(), state: "work", sentAt: null, lastSeen: "", history: [], helper: false, kind: "lane", ...(colour ? { colour } : {}) });
  return new Map<string, LaneChat>([
    ["local_demo-icons", row("local_demo-icons", "ICONS", "🎨", "pink")],
    ["local_demo-console", row("local_demo-console", "CONSOLE3", "🖥️", "cyan")],
    ["local_demo-tests", row("local_demo-tests", "LIVEWORK", "👾", "yellow")],
  ]);
}
