/**
 * 💬 COORDCHAT: the plain rules behind the coordinator's live chat (no imports, so tests/coordchat.mjs runs them under
 * Node): what it says and does now, where a sent note is, what `^` points at, and what a rating tells it.
 */

export type PlanState = "pending" | "in_progress" | "completed";
export interface LivePlan { at: number; items: { content: string; status: PlanState }[]; done: boolean }
export interface LiveChat {
  id: string; at: number;
  steps: { at: number; what: string; kind: string }[];
  plan?: LivePlan;
  live?: { said: string; saidAt: number; doing: string; doingAt: number; turnAt: number; busy: boolean };
}

/* ------------------------------------------------------------ what it is doing now */

const VERB: Record<string, string> = {
  Read: "Reading", Edit: "Changing", Write: "Writing", NotebookEdit: "Changing", Grep: "Searching for", Glob: "Looking for",
  Agent: "Asking a helper:", Skill: "Opening the skill", start_session: "Starting the chat", WebSearch: "Searching the web for",
};
const WHOLE: Record<string, string> = {
  think: "Thinking", SendMessage: "Messaging another chat", send_message: "Messaging another chat", detach_session: "Letting a chat run on its own",
  list_sessions: "Looking at the chats", list_events: "Reading a chat", WebFetch: "Reading a page", ScheduleWakeup: "Waiting",
};
/** "Read: lanes.json" → "Reading lanes.json"; a command keeps the chat's own words for it. */
export function doingWords(doing: string): string {
  const d = doing.replace(/ \+ \d+ more$/, "").trim();
  if (!d || d.startsWith("said: ")) return "";
  const at = d.indexOf(": "), tool = at < 0 ? d : d.slice(0, at), rest = at < 0 ? "" : d.slice(at + 2).trim();
  if (WHOLE[tool]) return WHOLE[tool]!;
  if (VERB[tool]) return rest ? `${VERB[tool]} ${rest}` : VERB[tool]!.replace(/:$/, "");
  return rest || (tool === "Bash" || tool === "PowerShell" ? "Running a command" : tool.replace(/_/g, " "));
}

export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export interface NowView { busy: boolean; said: string; doing: string; since: number; plan: LivePlan | null }
/** A turn with nothing new for this long has stopped, whatever its last line says (a closed app writes no ending). */
export const QUIET_MS = 15 * 60_000;
/** How long a finished task list stays, folded to one line. */
export const PLAN_KEEP_MS = 20 * 60_000;

/** The coordinator now. A Helper older than `live` still gives the newest step and the list. */
export function nowOf(c: LiveChat | null | undefined, now: number): NowView | null {
  if (!c) return null;
  const last = c.steps.at(-1), l = c.live;
  const newest = Math.max(l?.doingAt ?? 0, last?.at ?? 0);
  const busy = now - newest < QUIET_MS && (l ? l.busy : !!c.plan && !c.plan.done);
  const plan = c.plan && c.plan.items.length && (c.plan.done ? now - c.plan.at < PLAN_KEEP_MS : busy || now - c.plan.at < PLAN_KEEP_MS) ? c.plan : null;
  if (!busy && !plan) return null;
  return {
    busy, plan,
    said: busy ? l?.said && l.saidAt >= l.turnAt ? l.said : !l && last?.what.startsWith("said: ") ? last.what.slice(6) : "" : "",
    doing: busy ? doingWords(l ? l.doing : last?.kind === "think" ? "think" : last?.what ?? "") || "Thinking" : "",
    since: l?.turnAt || newest,
  };
}

export interface StepLine { at: number; words: string }
/** The steps of the turn running now, oldest first, each in plain words; the same words twice in a row are one line. */
export function stepsOf(c: LiveChat | null | undefined, since: number, max = 40): StepLine[] {
  const out: StepLine[] = [];
  for (const s of c?.steps ?? []) {
    if (s.at < since) continue;
    const words = s.what.startsWith("said: ") ? s.what.slice(6) : doingWords(s.what) || (s.kind === "think" ? "Thinking" : "");
    if (words && out.at(-1)?.words !== words) out.push({ at: s.at, words });
  }
  return out.slice(-max);
}

const flat = (s: string) => s.replace(/[\s*`#]+/g, " ").trim().slice(0, 60);
/** Whether its newest words already stand in the chat as a message of their own. */
export const alreadySaid = (said: string, messages: readonly string[]) => !!said && messages.some((m) => flat(m) === flat(said));

/* ------------------------------------------------------------ where a sent note is */

/** 📝 NOTEANSWER: what a chat made of the note (`helper/feeds/notesRead.ts`); `said` from its last words, `working` still at it. */
export interface NoteLed { code: string; words: string; state: "live" | "built" | "doc" | "said" | "working"; at?: string; doc?: string; pr?: number }
export interface NoteRead { at: string; readAt?: string; took: string[]; led?: NoteLed[] }
export type NoteStage = "sent" | "read" | "taken";
/** ⭐ RATEPANEL: the coordinator's numbered answer to a note (handovers/note-answers.json, through the Helper's feed). */
export interface NoteAnswer { n: number; at: string; kind: string; target?: string; option?: string; words: string; chats: string[]; /** Under handovers/. */ picture?: string; done: boolean }
/** Match the send first. A nearby rating or a reply to the previous send cannot stand in for an unanswered note. */
function pressAt(at: string, rows: readonly { at: string }[]): string | undefined {
  const t = Date.parse(at);
  let hit: string | undefined;
  for (const row of rows) {
    const p = Date.parse(row.at);
    if (p === t) return row.at;
    if (p >= t - 25_000 && p < t && (!hit || p > Date.parse(hit))) hit = row.at;
  }
  return hit;
}
export function answerOf(at: string, answers: readonly NoteAnswer[] | undefined, notes?: readonly NoteRead[]): NoteAnswer | null {
  if (!answers?.length) return null;
  const stamp = pressAt(at, notes ?? []);
  const match = stamp ?? pressAt(at, answers.filter(a => a.kind !== "verdict"));
  return answers.find(a => a.at === match && a.kind !== "verdict") ?? null;
}
/** Where the Helper serves an answer's picture. */
export const answerPictureUrl = (origin: string, rel: string) => `${origin}/lanes/file/${rel.split("/").map(encodeURIComponent).join("/")}`;

export interface NoteWhere { stage: NoteStage; readAt: string; took: string[]; led?: NoteLed[]; /** The Helper follows its press. */ known?: true }

/**
 * The press a note went as: the Helper stamps it just before the browser keeps the note (a send with pictures may take
 * 20 s), so it is the newest press from shortly before the note up to it (never the next send).
 */
export function noteWhere(at: string, notes: readonly NoteRead[] | undefined): NoteWhere {
  const stamp = pressAt(at, notes ?? []);
  const hit = notes?.find(n => n.at === stamp);
  if (!hit) return { stage: "sent", readAt: "", took: [] };
  return { stage: hit.took.length ? "taken" : hit.readAt ? "read" : "sent", readAt: hit.readAt ?? "", took: hit.took, known: true, ...(hit.led?.length ? { led: hit.led } : {}) };
}
type LedChat = { code?: string; state?: string; report?: string; last?: string; messages?: readonly { text?: string }[] };
const bareCode = (s: string | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const youGet = (t: string | undefined) => /You get\b[*\s:·-]*([\s\S]+?)(?=\n|\*{0,2}Look at\b|$)/i.exec(t ?? "")?.[1]?.replace(/[*`#]+/g, "").replace(/\s+/g, " ").trim().slice(0, 300) ?? "";
/**
 * One line per chat that took the note: the Helper's closing line, else the chat's own "You get" in the feed (an older
 * Helper sends none), else what was kept before, else that it is still at it and its newest words.
 */
export function ledOf(w: NoteWhere, chats: readonly LedChat[], kept: readonly NoteLed[] = []): NoteLed[] {
  const codes = [...new Set([...w.took, ...kept.map((k) => k.code)])];
  return codes.map((code): NoteLed => {
    const have = w.led?.find((l) => bareCode(l.code) === bareCode(code));
    if (have) return have;
    const c = chats.find((x) => bareCode(x.code) === bareCode(code));
    const said = youGet(c?.report) || [...(c?.messages ?? [])].reverse().map((m) => youGet(m.text)).find(Boolean) || "";
    if (said) return { code, words: said, state: "said" };
    const was = kept.find((k) => bareCode(k.code) === bareCode(code));
    return was ?? { code, words: (c?.last ?? "").replace(/\s+/g, " ").trim().slice(0, 200), state: "working" };
  });
}
export const LED_WORD: Record<NoteLed["state"], string> = { live: "live", built: "built, waiting to go live", doc: "written", said: "finished", working: "working on it" };
/**
 * Whether a sent note still waits for the coordinator (a piece of the note mass): its press is neither read nor taken. A
 * note with no press in the feed waits only for the moment it takes the feed to bring it.
 */
export function noteWaits(at: string, notes: readonly NoteRead[], now: number): boolean {
  const t = Date.parse(at), w = noteWhere(at, notes);
  return notes.some((n) => { const p = Date.parse(n.at); return p >= t - 25_000 && p <= t + 250; }) ? w.stage === "sent" : now - t < 120_000;
}
export function whereWords(w: NoteWhere, clock: (at: string) => string): string {
  const read = w.readAt ? `read ${clock(w.readAt)}` : "not read yet";
  return w.took.length ? `Sent, ${read}, taken by ${w.took.join(", ")}` : `Sent, ${read}`;
}

/* ------------------------------------------------------------ ^ */

export interface Pointed { text: string; caret: number; token: string; words: string }
/**
 * J, 11 Dec: "^ should connect me to the previous note instead of forward". A `^` typed on its own (at a start or after
 * a space) becomes the chip of the note before the one being written (`place`, 0 = N1); each `^` right after that chip
 * goes one note further back. A `^` inside a word ("x^2") stays.
 */
export function pointBack(before: string, next: string, caret: number, place: number, stack: readonly { i: number; words: string }[]): Pointed | null {
  if (next.length !== before.length + 1 || next[caret - 1] !== "^" || next.slice(0, caret - 1) + next.slice(caret) !== before) return null;
  const head = next.slice(0, caret - 1), tail = next.slice(caret);
  const chip = /\[note (\d+)\] ?$/.exec(head);
  if (!chip && head && !/\s$/.test(head)) return null;
  const limit = chip ? Number(chip[1]) - 1 : place;
  const to = stack.filter((s) => s.i < limit && s.words.trim()).sort((a, b) => b.i - a.i)[0];
  if (!to) return null;
  const token = `[note ${to.i + 1}]`, start = chip ? head.slice(0, chip.index) : head;
  const put = `${start}${token}${tail.startsWith(" ") ? "" : " "}`;
  return { text: put + tail, caret: start.length + token.length + 1, token, words: to.words.replace(/\[pic \d+\]\s*/g, "").replace(/\s+/g, " ").trim().slice(0, 240) };
}

/* ------------------------------------------------------------ ratings */

/** What a rating tells the coordinator, so its next replies follow it. */
export function rateWords(n: number, at: string, text: string, why = ""): string {
  const head = text.replace(/\s+/g, " ").trim().slice(0, 140);
  const guide = n >= 8 ? "Write more replies like it." : n >= 5 ? "Middling: keep what works and tighten the rest." : "Do not write replies like it.";
  return `J rated your reply ${n}/10 (${at.slice(0, 16)}Z, it starts "${head}"). ${guide}${why.trim() ? ` J's words on it: ${why.trim()}` : ""}`;
}
/** Alt+1 to Alt+9, and Alt+0 for 10; null for any other key. */
export function altScore(e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; code: string }): number | null {
  const m = e.altKey && !e.ctrlKey && !e.metaKey ? /^(?:Digit|Numpad)(\d)$/.exec(e.code) : null;
  return m ? Number(m[1]) || 10 : null;
}
