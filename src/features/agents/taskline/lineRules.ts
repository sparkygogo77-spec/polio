/**
 * 📊 PANEL96 (J, note 2388, 17 Dec 2026 20:40: "all of these should be one dynamic status line interface if the lines roll
 * make it obvious by color which model is doing it … i need some more looks for the box than this … and i need the most
 * frequent updates and thinking you can get me and running commands and all that"; chat: "the work shown in the one pane
 * with ALL of my agents using the same c panel task status line in the top panel … use icons, create iterations").
 *
 * The rules behind the one task line, pure (no imports) so tests/taskline.mjs runs them under Node:
 * - `parseWork`: the coordinator's "[Work] 📊 PANEL96 | Working | …" lines (Astra96/relay/status.mjs writes them).
 * - `lineAgents`: every agent once, each with its phase: queued, saved, active, waiting, test, returned, open.
 * - `steerMarks`: RELAY96's directions (handovers/open/relay96/directions.json, Astra96/relay/steer.mjs): saved, read,
 *   acknowledged, tested, read as they are written there, never redefined here.
 * - The three looks (compact, expanded, timeline) and the arithmetic each one draws with.
 */

export type WorkStatus = "Working" | "Test" | "Ready" | "Open";
export const WORK_STATUSES: readonly WorkStatus[] = ["Working", "Test", "Ready", "Open"];
export interface WorkEvent { at: number; iso: string; area: string; code: string; emoji: string; status: WorkStatus; detail: string }

/** "[Work] 📊 PANEL96 | Working | detail" → one event; anything else (or a private line) is not one. Oldest first. */
export function parseWork(history: readonly { at: string; text: string; public?: boolean }[] | undefined): WorkEvent[] {
  const out: WorkEvent[] = [];
  for (const h of history ?? []) {
    if (h.public === false) continue;
    const m = /^\[Work\] ([^|]{1,48}) \| (Ready|Working|Test|Open) \| ([\s\S]+)$/.exec(h.text);
    const at = Date.parse(h.at);
    if (!m || !Number.isFinite(at)) continue;
    const area = m[1]!.trim(), parts = area.split(/\s+/), last = parts[parts.length - 1]!;
    const coded = parts.length > 1 && /^[A-Z][A-Z0-9-]{1,23}$/.test(last);
    out.push({ at, iso: h.at, area, code: coded ? last : area, emoji: coded ? parts.slice(0, -1).join(" ") : "", status: m[2] as WorkStatus, detail: m[3]!.trim() });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** What an agent is doing about its brief, as the pane draws it. */
export type Phase = "queued" | "saved" | "active" | "waiting" | "test" | "returned" | "open";
export const PHASES: readonly Phase[] = ["active", "test", "waiting", "open", "queued", "saved", "returned"];
export const PHASE_WORD: Record<Phase, string> = {
  queued: "Queued", saved: "Saved, not started", active: "Active", waiting: "Waiting", test: "Testing", returned: "Returned", open: "Open: needs an answer",
};
/** A Working line older than this with nothing live behind it is waiting, not running. */
export const QUIET_MS = 15 * 60_000;

/** One agent as the panel knows it before the line reads its events. */
export interface AgentIn {
  id: string; code: string; label: string; emoji: string; colour: string;
  kind: "coordinator" | "lane"; pending?: boolean; model?: string; effort?: string;
  /** From the token feed: a turn is running now, what it does (plain words), since when. */
  busy?: boolean; doing?: string; since?: number;
  /** From the token feed: every token it used, and the share it wrote (the rest is reading, cached reads included). */
  tokens?: number; out?: number;
  /** Its latest line from the lanes feed, when it has no Work line. */
  last?: string; lastAt?: number;
}

/** RELAY96's direction file, as Astra96/relay/steer.mjs writes it. */
export interface DirState { savedAt?: string; seenAt?: string; ackAt?: string; ackText?: string; testedAt?: string; testedText?: string }
export interface Direction { id: string; to: string[]; text: string; savedAt?: string; by?: string; state: Record<string, DirState> }
export type SteerMark = "saved" | "read" | "acknowledged" | "tested";
export const STEER_WORD: Record<SteerMark, string> = { saved: "Saved for it", read: "Read by it", acknowledged: "Acknowledged", tested: "Tested" };
export interface Steer { id: string; mark: SteerMark; at: string; text: string; effect?: string }

/** The furthest a direction got with one agent: saved → read → acknowledged → tested. */
export function steerMark(s: DirState): { mark: SteerMark; at: string } | null {
  if (s.testedAt) return { mark: "tested", at: s.testedAt };
  if (s.ackAt) return { mark: "acknowledged", at: s.ackAt };
  if (s.seenAt) return { mark: "read", at: s.seenAt };
  if (s.savedAt) return { mark: "saved", at: s.savedAt };
  return null;
}
export function steerMarks(dirs: readonly Direction[] | undefined, code: string): Steer[] {
  const out: Steer[] = [];
  for (const d of dirs ?? []) {
    const s = d.state?.[code];
    const m = s ? steerMark(s) : null;
    if (m) out.push({ id: d.id, mark: m.mark, at: m.at, text: d.text, effect: s!.testedText ?? s!.ackText });
  }
  return out;
}

export interface LineAgent extends AgentIn { phase: Phase; events: WorkEvent[]; latest: WorkEvent | null; steer: Steer[]; at: number }

/** 🧟 C128: a line that is only a dead run's exit ("Exit null", "exited with code 1"). A report that mentions an exit code is a report. */
const EXIT_LINE = /^\W*(?:(?:error|failed|process|command)\b[\s:,]*)?exit(?:ed)?(?:\s+with)?(?:\s+(?:exit\s+)?(?:code|status))?[\s:]*(?:null|undefined|-?[1-9]\d*)\W*$/i;
export const isExitLine = (last: string | undefined): boolean => EXIT_LINE.test(last ?? "");
/** The line a dispatcher writes when it starts a run; only the run's end replaces it. */
export const isRunningLine = (last: string | undefined): boolean => /^\W*Running\b/i.test(last ?? "");
/** Nothing runs and nothing was heard for QUIET_MS (a line with no time counts as old). */
export const isQuiet = (a: Pick<AgentIn, "busy" | "lastAt">, now: number): boolean => !a.busy && now - (a.lastAt ?? 0) >= QUIET_MS;
/** A dead run with nothing to show for it: an old exit line, no turn, no tokens, no Work line. */
export const isZombie = (a: Pick<AgentIn, "busy" | "last" | "lastAt" | "tokens">, hasWork: boolean, now: number): boolean =>
  !hasWork && !((a.tokens ?? 0) > 0) && isExitLine(a.last) && isQuiet(a, now);
/** What a run that went quiet says in place of "Running …". */
export const QUIET_WORDS = "No update for a while; it may have stopped";

/** A chat as the lanes feed has it, the parts `keepAgent` reads. */
export interface ChatIn { id: string; name: string; code?: string; runBy?: string; archived?: boolean; hidden?: boolean; last?: string; lastSeen?: string; history?: readonly { at: string }[] }
/** When a chat was last heard from: its newest step or its last-seen time (a dispatched run has only that). */
export function heardAt(x: Pick<ChatIn, "lastSeen" | "history">): number | undefined {
  return Math.max(Date.parse(x.history?.at(-1)?.at ?? "") || 0, Date.parse(x.lastSeen ?? "") || 0) || undefined;
}
/** Which chats the line lists: the coordinator's own, any its Work lines name, and any other heard from in the last 12 hours; never a zombie. */
export function keepAgent(x: ChatIn, codes: ReadonlySet<string>, runBy: string, now: number, used: Pick<AgentIn, "busy" | "tokens"> = {}): boolean {
  if (x.archived || x.hidden) return false;
  const named = codes.has((x.code || x.name).toUpperCase());
  if (isZombie({ ...used, last: x.last, lastAt: heardAt(x) }, named, now)) return false;
  if (x.runBy === runBy || named) return true;
  const seen = Date.parse(x.lastSeen ?? "");
  return Number.isFinite(seen) && now - seen < 12 * 3600_000;
}

export function phaseOf(a: Pick<AgentIn, "pending" | "busy" | "last" | "lastAt" | "tokens">, latest: WorkEvent | null, now: number): Phase {
  if (a.pending) return "queued";
  if (!latest) {
    if (a.busy) return "active";
    if (isExitLine(a.last)) return isQuiet(a, now) ? "returned" : "open";
    if (isRunningLine(a.last)) return isQuiet(a, now) ? "waiting" : "active";
    if (a.last && (/\b(READY FOR|complete|merged|finished|done)\b/i.test(a.last) || (a.tokens ?? 0) > 0)) return "returned";
    return "saved";
  }
  if (latest.status === "Ready") return a.busy ? "active" : "returned";
  if (latest.status === "Open") return "open";
  if (a.busy || now - latest.at < QUIET_MS) return latest.status === "Test" ? "test" : "active";
  return "waiting";
}

const RANK: Record<Phase, number> = { active: 0, test: 1, open: 2, waiting: 3, queued: 4, saved: 5, returned: 6 };

/**
 * Every agent once: the ones the panel lists, and any the Work lines name that it does not (a code with no chat yet).
 * Running first, then by their newest line; the coordinator always leads.
 */
export function lineAgents(agents: readonly AgentIn[], events: readonly WorkEvent[], dirs: readonly Direction[] | undefined, now: number): LineAgent[] {
  const byCode = new Map<string, WorkEvent[]>();
  for (const e of events) { const k = e.code.toUpperCase(); (byCode.get(k) ?? byCode.set(k, []).get(k)!).push(e); }
  const seen = new Set<string>();
  const out: LineAgent[] = [];
  for (const a of agents) {
    const k = a.code.toUpperCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const ev = byCode.get(k) ?? [], latest = ev[ev.length - 1] ?? null;
    out.push({ ...a, last: isRunningLine(a.last) && isQuiet(a, now) ? QUIET_WORDS : a.last, phase: phaseOf(a, latest, now), events: ev, latest, steer: steerMarks(dirs, a.code), at: Math.max(latest?.at ?? 0, a.lastAt ?? 0, a.busy ? a.since ?? 0 : 0) });
  }
  for (const [k, ev] of byCode) {
    if (seen.has(k)) continue;
    const latest = ev[ev.length - 1]!;
    out.push({ id: `code:${k}`, code: latest.code, label: latest.code, emoji: latest.emoji, colour: "", kind: "lane", phase: phaseOf({}, latest, now), events: ev, latest, steer: steerMarks(dirs, latest.code), at: latest.at });
  }
  return out.sort((a, b) => (a.kind === "coordinator" ? -1 : 0) - (b.kind === "coordinator" ? -1 : 0) || RANK[a.phase] - RANK[b.phase] || b.at - a.at);
}

/** Counts for the head of the line, one per phase that has any. */
export function tally(agents: readonly LineAgent[]): { phase: Phase; n: number }[] {
  return PHASES.map((phase) => ({ phase, n: agents.filter((a) => a.phase === phase).length })).filter((x) => x.n > 0);
}

/* ------------------------------------------------------------ the three looks */

export type Look = "compact" | "expanded" | "timeline";
export const LOOKS: readonly Look[] = ["compact", "expanded", "timeline"];
export const LOOK_WORD: Record<Look, string> = { compact: "One rolling line", expanded: "Every agent, a row each", timeline: "Timeline" };
export const LOOK_KEY = "polio.taskline.look";
export const lookOf = (v: string | null | undefined): Look => (LOOKS.includes(v as Look) ? (v as Look) : "compact");

/** Compact: which agent the rolling line shows now. Only agents with something to say roll; every `every` ms the next. */
export const ROLL_MS = 4_000;
export function rollable<T extends LineAgent>(agents: readonly T[], now = Date.now()): T[] {
  return agents.filter((a) => (a.busy || a.latest || a.last) && !isZombie(a, !!a.latest, now));
}
export function rollAt(n: number, now: number, every = ROLL_MS): number {
  return n > 0 ? Math.floor(now / every) % n : 0;
}

/** The words a row shows: live words while a turn runs, else its newest Work line, else its last line. */
export function lineWords(a: Pick<LineAgent, "busy" | "doing" | "latest" | "last">): { words: string; live: boolean } {
  if (a.busy && a.doing) return { words: a.doing, live: true };
  if (a.latest) return { words: a.latest.detail, live: false };
  return { words: a.last ?? "", live: false };
}

/** Timeline: the span it draws (at least `min`, ending now) and where a moment falls across `w`. */
export function span(events: readonly WorkEvent[], now: number, min = 30 * 60_000): { t0: number; t1: number } {
  const first = events.length ? Math.min(...events.map((e) => e.at)) : now - min;
  return { t0: Math.min(first, now - min), t1: now };
}
export const xAt = (t: number, s: { t0: number; t1: number }, w: number) => (s.t1 > s.t0 ? Math.max(0, Math.min(w, ((t - s.t0) / (s.t1 - s.t0)) * w)) : w);
/** Tick marks for the timeline's axis: about `n` of them, on whole 5, 15, 30 or 60 minutes. */
export function ticks(s: { t0: number; t1: number }, n = 4): number[] {
  const steps = [5, 15, 30, 60, 120, 240].map((m) => m * 60_000), want = (s.t1 - s.t0) / Math.max(1, n);
  const step = steps.find((x) => x >= want) ?? steps[steps.length - 1]!;
  const out: number[] = [];
  for (let t = Math.ceil(s.t0 / step) * step; t <= s.t1; t += step) out.push(t);
  return out;
}

/** Tokens in short: 950, 12.4k, 3.1M. */
export function tokWords(n: number | undefined): string {
  if (!n) return "0";
  return n < 1000 ? String(Math.round(n)) : n < 1e6 ? `${(n / 1000).toFixed(n < 1e4 ? 1 : 0)}k` : `${(n / 1e6).toFixed(1)}M`;
}

/** "Opus 5.5 · medium" from what a chat was asked to run on. */
export function modelWords(model?: string, effort?: string): string {
  if (!model && !effort) return "";
  const m = model ? (/^claude-([a-z]+)-(\d+)-(\d+)/i.exec(model) ? model.replace(/^claude-([a-z]+)-(\d+)-(\d+).*/i, (_, a: string, b: string, c: string) => `${a[0]!.toUpperCase()}${a.slice(1)} ${b}.${c}`) : model) : "";
  return [m, effort].filter(Boolean).join(" · ");
}
