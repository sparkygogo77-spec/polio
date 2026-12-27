/**
 * Shared Coordinator Group Chat & Status-Line Box API (handovers/coord-groupchat.json).
 * Lets J and every coordinator (Astra C96, Fable C97, Neon, Opus, Dot) read and post messages,
 * quoted replies, reactions, work/audit refs, and active status-line layout inside the C-Panel.
 */
import { picturesOf } from "./ext.ts";
import { mkdirSync, existsSync, readFileSync, renameSync, unlinkSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { retryBusy, withFileLock } from "./fileLock.ts";
import { safeDesktopTitle, readAllDesktopTitles, type DesktopTitleDirs, type DesktopTitleMap } from "./desktopTitles.ts";

export type CoordRef = { kind: string; id: string; label: string };
export type CoordReaction = { by: string; emoji: string };
export type CoordProfile = {
  id: string;
  seat: string;
  code: string;
  name: string;
  /** Exact verbatim title from Antigravity / Claude Desktop / Codex Desktop when resolved. */
  desktopTitle?: string;
  icon: string;
  colour: string;
  model: string;
  role: string;
  state: string;
  statusLine: string;
  questions: number;
  updatedAt?: string;
};
export type GroupMessage = {
  id: string;
  at: string;
  fromId: string;
  to: string;
  replyTo: string | null;
  text: string;
  refs: CoordRef[];
  reactions: CoordReaction[];
  /** The coordinator's whole report, in markdown: the C-Panel opens it under the one-line message. */
  fullReport?: string;
  model?: string;
  effort?: string;
  task?: string;
  tokens?: number;
  /** What J asked for that this answers, as the sender gave it: his words, a note's id, or both. */
  originRequest?: OriginLink;
  ideaRef?: OriginLink;
};
export type OriginLink = string | { kind?: string; id?: string; label?: string; text?: string; quote?: string };
export type GroupChatState = {
  version: number;
  updated: string;
  layout: "pills" | "kanban" | "orbital" | "ticker";
  coordinators: CoordProfile[];
  messages: GroupMessage[];
};

/** The longest full report a message can carry. */
export const REPORT_MAX = 24_000;
const plainText = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "");
const shortText = (v: unknown, max: number) => plainText(v).replace(/\s+/g, " ").slice(0, max);

/** The longest words of J's a message can carry, and the longest id (a chat's own is 42 characters). */
const ORIGIN_MAX = 1600, ID_MAX = 64;
/** A link to what J asked for, cleaned; undefined when it says nothing. */
function originLink(v: unknown): OriginLink | undefined {
  const words = (x: unknown, max: number) => shortText(typeof x === "number" ? String(x) : x, max);
  if (!v || typeof v !== "object") return words(v, ORIGIN_MAX) || undefined;
  if (Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>, out: Exclude<OriginLink, string> = {};
  for (const [key, max] of [["kind", 20], ["id", 80], ["label", 60], ["text", ORIGIN_MAX], ["quote", ORIGIN_MAX]] as const) {
    const said = words(o[key], max);
    if (said) out[key] = said;
  }
  return out.id || out.label || out.text || out.quote ? out : undefined;
}

const VALID_LAYOUTS = new Set(["pills", "kanban", "orbital", "ticker"]);

export function groupChatFileFor(lanesFile: string): string {
  return join(dirname(lanesFile), "coord-groupchat.json");
}

function emptyState(): GroupChatState {
  return { version: 1, updated: new Date().toISOString(), layout: "pills", coordinators: [], messages: [] };
}

export function readGroupChat(file: string): GroupChatState {
  if (!existsSync(file)) return emptyState();
  try { return stateOf(JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Partial<GroupChatState>); }
  catch { return emptyState(); }
}

/** The read a write starts from: no file is an empty chat; one that is there but is not a whole chat throws, so nothing is written over it. */
function readForWrite(file: string): GroupChatState {
  let text: string;
  try { text = readFileSync(file, "utf8"); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return emptyState(); throw e; }
  const raw = JSON.parse(text.replace(/^\uFEFF/, "")) as Partial<GroupChatState> | null;
  const listOrNone = (v: unknown) => v === undefined || Array.isArray(v);
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !listOrNone(raw.messages) || !listOrNone(raw.coordinators)) throw new Error("not a group chat");
  return stateOf(raw);
}

function stateOf(raw: Partial<GroupChatState>): GroupChatState {
  return {
    version: typeof raw.version === "number" ? raw.version : 1,
    updated: typeof raw.updated === "string" ? raw.updated : new Date().toISOString(),
    layout: VALID_LAYOUTS.has(String(raw.layout)) ? (raw.layout as GroupChatState["layout"]) : "pills",
    coordinators: Array.isArray(raw.coordinators) ? raw.coordinators.filter((c) => typeof c?.id === "string" && c.id.trim()) : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
  };
}

/** Enrich coordinator profiles with live verbatim Desktop titles (Antigravity, Claude, Codex). */
export function enrichGroupChatTitles(
  state: GroupChatState,
  handoversDir: string,
  desktopDirs?: Partial<DesktopTitleDirs>,
  preloaded?: DesktopTitleMap,
): { state: GroupChatState; stamp: string } {
  const titles = preloaded ?? readAllDesktopTitles(handoversDir, desktopDirs);
  if (!state.coordinators.length) return { state, stamp: titles.stamp };
  let changed = false;
  const coordinators = state.coordinators.map((c) => {
    const dt = titles.resolve(c.id) || safeDesktopTitle(c.desktopTitle);
    if (!dt && c.desktopTitle === undefined) return c;
    if (dt && c.desktopTitle === dt && c.name === dt) return c;
    changed = true;
    return { ...c, desktopTitle: dt || undefined, name: dt || c.name };
  });
  return { state: changed ? { ...state, coordinators } : state, stamp: titles.stamp };
}

/** ⚡ ROWSONLY: the answer as text, made once per write of the file: it is asked for every 2.5 s and was read, parsed and written out each time. */
let kept: { file: string; mtimeMs: number; size: number; titleStamp: string; text: string } | null = null;
export function groupChatText(file: string, desktopDirs?: Partial<DesktopTitleDirs>): string {
  let st: { mtimeMs: number; size: number } | null = null;
  try { st = statSync(file); } catch { /* not there yet */ }
  const titles = readAllDesktopTitles(dirname(file), desktopDirs);
  if (st && kept && kept.file === file && kept.mtimeMs === st.mtimeMs && kept.size === st.size && kept.titleStamp === titles.stamp) return kept.text;
  const { state } = enrichGroupChatTitles(readGroupChat(file), dirname(file), desktopDirs, titles);
  const text = JSON.stringify({ ok: true, ...state });
  /* A file caught mid-write reads as an empty chat: it is looked at again next time, never kept. */
  kept = st && st.size > 0 && !text.includes('"coordinators":[],"messages":[]') ? { file, mtimeMs: st.mtimeMs, size: st.size, titleStamp: titles.stamp, text } : null;
  return text;
}

function writeAtomic(file: string, data: GroupChatState): void {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
    retryBusy(() => renameSync(tmp, file));
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* never made */ }
    throw e;
  }
}

export type GroupPost = { ok: true; state: GroupChatState; message?: GroupMessage } | { ok: false; status: number; error: string };
/** One post: read, change and write under the file's lock, the same `<file>.lock` agents/neon/groupchat.mjs takes, so no post is lost. */
export function postGroupChat(file: string, rawBody: unknown, waitMs?: number): GroupPost {
  try {
    return withFileLock(file, () => {
      let cur: GroupChatState;
      try { cur = readForWrite(file); }
      catch { return { ok: false, status: 503, error: "the group chat file could not be read, so it was left alone: try again" }; }
      return applyPost(file, cur, rawBody);
    }, waitMs);
  } catch (e) {
    console.error(`Group chat post not saved: ${(e as Error).message}`);
    return { ok: false, status: 503, error: "the group chat is busy: try again" };
  }
}

function applyPost(file: string, cur: GroupChatState, rawBody: unknown): GroupPost {
  const b = (rawBody && typeof rawBody === "object" ? rawBody : null) as Record<string, unknown> | null;
  if (!b) return { ok: false, status: 400, error: "expected a JSON object" };

  const now = new Date().toISOString();
  const action = typeof b.action === "string" ? b.action : "message";

  if (action === "layout") {
    const layout = String(b.layout ?? "");
    if (!VALID_LAYOUTS.has(layout)) return { ok: false, status: 400, error: "layout must be pills, kanban, orbital, or ticker" };
    cur.layout = layout as GroupChatState["layout"];
    cur.updated = now;
    writeAtomic(file, cur);
    return { ok: true, state: cur };
  }

  if (action === "react") {
    const msgId = typeof b.messageId === "string" ? b.messageId.trim() : "";
    const emoji = typeof b.emoji === "string" ? b.emoji.trim().slice(0, 8) : "";
    const by = typeof b.by === "string" && b.by.trim() ? b.by.trim().toLowerCase().slice(0, 24) : "j";
    const msg = cur.messages.find((m) => m.id === msgId);
    if (!msg || !emoji) return { ok: false, status: 400, error: "valid messageId and emoji required" };
    msg.reactions = Array.isArray(msg.reactions) ? msg.reactions : [];
    const exists = msg.reactions.findIndex((r) => r.by === by && r.emoji === emoji);
    if (exists >= 0) msg.reactions.splice(exists, 1);
    else msg.reactions.push({ by, emoji });
    cur.updated = now;
    writeAtomic(file, cur);
    return { ok: true, state: cur, message: msg };
  }

  if (action === "status") {
    const fromId = typeof b.fromId === "string" ? b.fromId.trim().toLowerCase() : "";
    const c = cur.coordinators.find((x) => x.id === fromId || x.code.toLowerCase() === fromId);
    if (!c) return { ok: false, status: 404, error: "unknown coordinator" };
    if (typeof b.state === "string" && b.state.trim()) c.state = b.state.trim().slice(0, 20);
    if (typeof b.statusLine === "string") c.statusLine = b.statusLine.trim().slice(0, 160);
    if (typeof b.questions === "number" && Number.isFinite(b.questions)) c.questions = Math.max(0, Math.round(b.questions));
    c.updatedAt = now;
    cur.updated = now;
    writeAtomic(file, cur);
    return { ok: true, state: cur };
  }

  const text = plainText(b.text);
  if (!text) return { ok: false, status: 400, error: "message text is required" };
  if (text.length > 1600) return { ok: false, status: 400, error: "message is at most 1600 characters" };
  const fullReport = plainText(b.fullReport);
  if (fullReport.length > REPORT_MAX) return { ok: false, status: 400, error: `fullReport is at most ${REPORT_MAX} characters` };
  const model = shortText(b.model, 60), effort = shortText(b.effort, 20), task = shortText(b.task, 80);
  const tokens = typeof b.tokens === "number" && Number.isFinite(b.tokens) && b.tokens >= 0 ? Math.round(b.tokens) : null;

  const fromId = typeof b.fromId === "string" && b.fromId.trim() ? b.fromId.trim().toLowerCase().slice(0, ID_MAX) : "j";
  const to = typeof b.to === "string" && b.to.trim() ? b.to.trim().toLowerCase().slice(0, ID_MAX) : "all";
  const replyTo = typeof b.replyTo === "string" && b.replyTo.trim() ? b.replyTo.trim().slice(0, 64) : null;
  const refs: CoordRef[] = Array.isArray(b.refs)
    ? b.refs
        .slice(0, 6)
        .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
        .map((r) => ({
          kind: String(r.kind ?? "ref").slice(0, 20),
          id: String(r.id ?? "").slice(0, 80),
          label: String(r.label ?? r.id ?? "").slice(0, 60),
        }))
        .filter((r) => !!r.id)
    : [];

  const originRequest = originLink(b.originRequest), ideaRef = originLink(b.ideaRef);
  const pictures = picturesOf(b.pictures);
  if (typeof pictures === "string") return { ok: false, status: 400, error: pictures };
  const msg: GroupMessage = {
    id: `gc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: now,
    fromId,
    to,
    replyTo,
    text,
    refs,
    reactions: [],
    ...(fullReport ? { fullReport } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(task ? { task } : {}),
    ...(tokens !== null ? { tokens } : {}),
    ...(originRequest ? { originRequest } : {}),
    ...(ideaRef ? { ideaRef } : {}),
  };
  // Keep binary data out of the chat history. Coordinators can open the relative paths directly.
  if (pictures.length) {
    const dir = join(dirname(file), "open", "groupchat", "refs");
    mkdirSync(dir, { recursive: true });
    pictures.forEach((pic, i) => {
      const name = `${msg.id}-${i + 1}.${pic.ext}`;
      writeFileSync(join(dir, name), pic.data, { flag: "wx" });
      const path = `handovers/open/groupchat/refs/${name}`;
      msg.refs.push({ kind: "picture", id: path, label: `Picture ${i + 1}` });
      msg.text += `\nPicture ${i + 1} — ${path}`;
    });
  }
  cur.messages.push(msg);
  if (cur.messages.length > 250) cur.messages = cur.messages.slice(-250);
  cur.updated = now;
  writeAtomic(file, cur);
  return { ok: true, state: cur, message: msg };
}
