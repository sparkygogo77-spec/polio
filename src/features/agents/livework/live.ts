/**
 * 👾 LIVEWORK (J, 28 Nov: "so i can see what im physically waiting on in the work space"): each working chat as its
 * own cursor in the workspace, at the part or file it is touching now, with its latest change rendering in.
 *
 * Where it comes from: every chat's tool calls go through Pleo's hooks; `agents/hooks/livework.mjs` writes one line
 * per change (the file, the first lines of new text, lines in and out) and the Helper hands the last half hour to the
 * Builder (GET /lanes/live). This file reads that every 2 s while the Helper answers and the tab shows, joins each
 * change to its chat's row in the lanes feed (emoji, code word, colour), and works out where on the board it lands.
 * Nothing is uploaded by J and nothing is written back.
 */
import { create } from "zustand";
import type { LaneChat, LanesFeed } from "../lanes";

export type LiveKind = "edit" | "write" | "run";
export interface LiveEvent { at: string; chat: string; kind: LiveKind; file: string; folder: string; add: string; lines: number; gone: number }

/** One chat's cursor: who it is, the change it made last, and the file it is on. */
export interface Cursor {
  chat: string;
  code: string;
  emoji: string;
  colour: string;
  /** The latest change to a file (a run leaves the cursor where its last file was). */
  file: string;
  folder: string;
  kind: LiveKind;
  add: string;
  lines: number;
  gone: number;
  at: number;
  /** What it is doing at this moment when that is a command ("Build the Builder"), else "". */
  doing: string;
  /** How many changes it made in the window, for the ghost's fill. */
  changes: number;
}

/** A cursor stays while its chat changed something this recently. */
export const SHOW_MS = 10 * 60_000;
export const POLL_LIVE_MS = 2000;
/** The looks of the first picture round (rule: real alternatives). */
export const LOOKS = ["swarm", "render", "ghost"] as const;
export type Look = (typeof LOOKS)[number];
/** The look this lane picked; J's pick in the round replaces it. */
export const PICK: Look = "render";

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

/** The cursors to draw now: one per chat that changed something in the last `SHOW_MS`, newest change last. */
export function cursorsOf(events: readonly LiveEvent[], chats: Map<string, LaneChat>, now = Date.now()): Cursor[] {
  const by = new Map<string, Cursor>();
  for (const e of events) {
    const at = Date.parse(e.at);
    if (!Number.isFinite(at) || now - at > SHOW_MS) continue;
    const row = chats.get(e.chat);
    if (!row || row.archived || row.hidden) continue;
    const was = by.get(e.chat);
    const base: Cursor = was ?? { chat: e.chat, code: row.code || row.name, emoji: row.emoji || "", colour: colourFor(e.chat, row.colour), file: "", folder: "", kind: e.kind, add: "", lines: 0, gone: 0, at, doing: "", changes: 0 };
    if (e.kind === "run") { by.set(e.chat, { ...base, doing: e.add, at: Math.max(base.at, at) }); continue; }
    by.set(e.chat, { ...base, file: e.file, folder: e.folder, kind: e.kind, add: e.add, lines: e.lines, gone: e.gone, at, doing: "", changes: base.changes + 1 });
  }
  return [...by.values()].filter((c) => c.file || c.doing).sort((a, b) => a.at - b.at);
}

/**
 * Which part of the Builder a file belongs to, as a selector for the part J sees, or null for "a file card in the
 * workspace" (tests, the Helper, notes, Pleo's own files). First match wins.
 */
export const REGIONS: { test: RegExp; where: string; part: string }[] = [
  { test: /^src\/features\/agents\//, where: "[data-agents-left]", part: "the coordinator panel" },
  { test: /^src\/features\/(studio|markup|board|import|sites|look|motion)\//, where: "[data-studio-pane]", part: "the board" },
  { test: /^src\/(app|components|features)\//, where: "[data-studio-pane]", part: "the Builder" },
];
export function regionFor(file: string): { where: string; part: string } | null {
  for (const r of REGIONS) if (r.test.test(file)) return { where: r.where, part: r.part };
  return null;
}

export interface Box { x: number; y: number; w: number; h: number }
/**
 * Where a cursor sits inside its part: a steady spot by its file (the same file, the same spot), kept inside the
 * middle of the box so the card beside it stays on screen, and nudged down per chat so two on one file never overlap.
 */
export function spotIn(box: Box, file: string, nth: number): { x: number; y: number } {
  const h = hashOf(file);
  const fx = 0.12 + ((h & 0xffff) / 0xffff) * 0.5;
  const fy = 0.12 + (((h >>> 16) & 0xffff) / 0xffff) * 0.6;
  return { x: Math.round(box.x + box.w * fx), y: Math.round(box.y + Math.min(box.h - 40, box.h * fy + nth * 46)) };
}

/** The file as J reads it: its name, with the folder it sits in. */
export function fileWords(file: string): { name: string; dir: string } {
  const parts = file.split("/").filter(Boolean);
  const name = parts.pop() ?? "";
  return { name, dir: parts.slice(-2).join("/") };
}

/* ------------------------------------------------------------ reading */

interface LiveState { events: LiveEvent[]; readAt: number; reached: boolean; look: Look; demo: boolean }
export const useLiveWork = create<LiveState>(() => ({ events: [], readAt: 0, reached: false, look: PICK, demo: false }));

/** Plain fields only, as the Helper sends them; anything else is dropped. */
export function readEvents(raw: unknown): LiveEvent[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { events?: unknown }).events) ? (raw as { events: unknown[] }).events : [];
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  return list.flatMap((x): LiveEvent[] => {
    if (!x || typeof x !== "object") return [];
    const r = x as Record<string, unknown>;
    const kind = r.kind === "edit" || r.kind === "write" || r.kind === "run" ? r.kind : null;
    if (!kind || typeof r.chat !== "string" || typeof r.at !== "string") return [];
    return [{ at: r.at, chat: r.chat, kind, file: str(r.file, 200), folder: str(r.folder, 64), add: str(r.add, 600), lines: num(r.lines), gone: num(r.gone) }];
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
    if (!r.ok) { useLiveWork.setState({ reached: true }); return; }
    useLiveWork.setState({ events: readEvents(await r.json()), readAt: Date.now(), reached: true });
  } catch { /* no Helper: nothing to draw */ } finally { clearTimeout(t); }
}
/**
 * Start reading while a layer shows; returns the stop. `ask()` says whether to ask now (the Helper answers and the
 * tab shows), so a Builder that never met the Helper asks nothing.
 */
export function watchLive(origin: string, ask: () => boolean): () => void {
  users++;
  const tick = () => { timer = setTimeout(async () => { if (ask()) await readOnce(origin); if (users > 0) tick(); }, POLL_LIVE_MS); };
  if (users === 1) { if (ask()) void readOnce(origin); tick(); }
  return () => { users--; if (users <= 0 && timer) { clearTimeout(timer); timer = null; } };
}

/* ------------------------------------------------------------ the sample (for pictures and tests, `?livework=demo`) */

/** Three chats at work, as the Helper would send them, for a Builder with no Helper (pictures, checks). */
export function sampleEvents(now = Date.now()): LiveEvent[] {
  const at = (s: number) => new Date(now - s * 1000).toISOString();
  return [
    { at: at(50), chat: "local_demo-icons", kind: "edit", file: "src/features/studio/board/DesktopCanvas.tsx", folder: "work-icons", add: "const ring = useRing(part);\nreturn <Halo at={ring} glow={0.6} />;", lines: 2, gone: 1 },
    { at: at(20), chat: "local_demo-console", kind: "write", file: "src/features/agents/coordpanel/TopEdge.tsx", folder: "work-console3", add: "export function TopEdge({ tint }: { tint: string }) {\n  return <div data-top-edge style={{ borderColor: tint }} />;\n}", lines: 3, gone: 0 },
    { at: at(8), chat: "local_demo-tests", kind: "edit", file: "tests/livework.mjs", folder: "work-inbox", add: "check(\"a cursor per chat\", cursors.length === 3);", lines: 1, gone: 0 },
    { at: at(3), chat: "local_demo-tests", kind: "run", file: "", folder: "", add: "Run the type check", lines: 0, gone: 0 },
  ];
}
export function sampleChats(): Map<string, LaneChat> {
  const row = (id: string, code: string, emoji: string, colour?: string): LaneChat => ({ id, name: code, code, emoji, lane: code.toLowerCase(), state: "work", sentAt: null, lastSeen: "", history: [], helper: false, kind: "lane", ...(colour ? { colour } : {}) });
  return new Map([
    ["local_demo-icons", row("local_demo-icons", "ICONS", "🎨", "pink")],
    ["local_demo-console", row("local_demo-console", "CONSOLE3", "🖥️", "cyan")],
    ["local_demo-tests", row("local_demo-tests", "LIVEWORK", "👾", "yellow")],
  ].map(([k, v]) => [k as string, v as LaneChat]));
}
