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

/**
 * The one switch for Ask Opus (the panel's line, Alt+I and the door in helper/claude/local.ts). Off, C131, 23 Dec 2026: the door
 * starts a paid Claude run for the Builder page without the pairing token. Before this is true, move the route into the
 * Helper behind the pairing-token check, count it against the daily token cap, log it, add a cooldown, find claude.exe
 * with helper/agents/find-claude.ts, and run it in an empty temp folder with no setting sources.
 */
export const ASK_OPUS_ON: boolean = false;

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
    const coded = parts.length > 1 && /^[A-Z][A-Z0-9_-]{1,47}$/.test(last);
    out.push({ at, iso: h.at, area, code: coded ? last : area, emoji: coded ? parts.slice(0, -1).join(" ") : "", status: m[2] as WorkStatus, detail: cleanStatus(m[3]!.trim()) || m[2]! });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** What an agent is doing about its brief, as the pane draws it. */
export type Phase = "queued" | "saved" | "active" | "waiting" | "test" | "returned" | "open" | "stopped" | "check";
export const PHASES: readonly Phase[] = ["active", "test", "waiting", "open", "stopped", "check", "queued", "saved", "returned"];
export const PHASE_WORD: Record<Phase, string> = {
  queued: "Queued", saved: "Saved, not started", active: "Active", waiting: "Waiting", test: "Testing", returned: "Finished", open: "Open: needs an answer",
  stopped: "Stopped early", check: "Ready to check",
};
/** A Working line older than this with nothing live behind it is waiting, not running. */
export const QUIET_MS = 15 * 60_000;

/** One agent as the panel knows it before the line reads its events. */
export interface AgentIn {
  /** `shown`: the name J knows it by; `code` stays what its lines and events are matched on. */
  id: string; code: string; shown?: string; label: string; emoji: string; colour: string;
  kind: "coordinator" | "lane"; pending?: boolean; model?: string; effort?: string;
  /** From the token feed: a turn is running now, what it does (plain words), since when. */
  busy?: boolean; doing?: string; since?: number;
  /** From the token feed: every token it used, and the share it wrote (the rest is reading, cached reads included). */
  tokens?: number; out?: number;
  /** Its latest line from the lanes feed, when it has no Work line. */
  last?: string; lastAt?: number;
  /** Its row in the lanes feed: the state its coordinator wrote, when it was last heard, when it began, its job, who runs it. */
  tasks?: { title: string; done: boolean }[]; toolStatus?: string; status?: string;
  committed?: boolean; state?: string; seen?: number; started?: number; title?: string; runBy?: string;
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

export function cleanStatus(text = "") {
  return text.replace(/\bExit\s+null\b/gi, "").trim();
}

export function hasCommit(text = "") {
  return /\b(?:committed|commit(?: sha)?[: ]+[` ]*[a-f0-9]{7,40})\b/i.test(text) && !/(?:\b(?:not|never|nothing|isn['’]t|aren['’]t|wasn['’]t|hasn['’]t|haven['’]t)(?: been| yet| been yet| yet been)?|\bun-?) ?committed\b/i.test(text);
}

/** A lane marked working with no word for this long has stopped: every worker is cut off at 20 minutes. */
export const LOST_MS = 25 * 60_000;
const STOPPED_LINE = /^(Exit \S+$|Stopped before reporting|NEEDS ATTENTION)/;
const DONE_STATE = /^(done|merge|finished|completed?|committed)$/i, WORK_STATE = /^(work|running|working|busy)$/i;
/** What the row's own state says. A commit does not finish a lane that is asking something. Null when it says nothing the line can use (then the Work lines and the live turn do). */
export function statePhase(a: Pick<AgentIn, "state" | "last" | "seen" | "committed" | "status">, now: number): Phase | null {
  const last = a.last ?? "";
  if (DONE_STATE.test(a.state ?? "")) return "returned";
  const working = WORK_STATE.test(a.state ?? "");
  if (working && (!a.seen || now - a.seen <= LOST_MS)) return "active";
  if (a.state === "need" && /^READY FOR/i.test(last)) return "check";
  const asks = a.state === "need" && (last.includes("?") || (!!cleanStatus(last) && !hasCommit(last) && !STOPPED_LINE.test(last)));
  if (!asks && (a.committed || hasCommit(last) || hasCommit(a.status))) return "returned";
  if (working) return "stopped";
  if (a.state === "need") return STOPPED_LINE.test(last) ? "stopped" : "open";
  if (a.state === "park" || a.state === "rest") return "waiting";
  return null;
}

/** 🧟 C128: a line that is only a dead run's exit ("Exit null", "exited with code 1"). A report that mentions an exit code is a report. */
const EXIT_LINE = /^\W*(?:(?:error|failed|process|command)\b[\s:,]*)?exit(?:ed)?(?:\s+with)?(?:\s+(?:exit\s+)?(?:code|status))?[\s:]*(?:null|undefined|-?[1-9]\d*)\W*$/i;
export const isExitLine = (last: string | undefined): boolean => EXIT_LINE.test(last ?? "");
/** The line a dispatcher writes when it starts a run; only the run's end replaces it. */
export const isRunningLine = (last: string | undefined): boolean => /^\W*Running\b/i.test(last ?? "");
/** Nothing runs and nothing was heard for QUIET_MS (a line with no time counts as old). */
export const isQuiet = (a: Pick<AgentIn, "busy" | "lastAt">, now: number): boolean => !a.busy && now - (a.lastAt ?? 0) >= QUIET_MS;
/** The same for a "Running …" line: a row marked working gets LOST_MS, as its run writes nothing until it ends. */
export const isRunQuiet = (a: Pick<AgentIn, "busy" | "lastAt" | "state">, now: number): boolean =>
  !a.busy && now - (a.lastAt ?? 0) >= (WORK_STATE.test(a.state ?? "") ? LOST_MS : QUIET_MS);
/** A dead run with nothing to show for it: an old exit line, no turn, no tokens, no Work line. */
export const isZombie = (a: Pick<AgentIn, "busy" | "last" | "lastAt" | "tokens">, hasWork: boolean, now: number): boolean =>
  !hasWork && !((a.tokens ?? 0) > 0) && isExitLine(a.last) && isQuiet(a, now);
/** What a run that went quiet says in place of "Running …". */
export const QUIET_WORDS = "No update for a while; it may have stopped";

/** A chat as the lanes feed has it, the parts `keepAgent` reads. */
export interface ChatIn { id: string; name: string; code?: string; runBy?: string; archived?: boolean; hidden?: boolean; last?: string; lastSeen?: string; state?: string; history?: readonly { at: string }[] }
/** When a chat was last heard from: its newest step or its last-seen time (a dispatched run has only that). */
export function heardAt(x: Pick<ChatIn, "lastSeen" | "history">): number | undefined {
  return Math.max(Date.parse(x.history?.at(-1)?.at ?? "") || 0, Date.parse(x.lastSeen ?? "") || 0) || undefined;
}
/** Which chats the line lists: the coordinator's own unfinished ones, any its Work lines name, and any other heard from in the last 12 hours; never a zombie. */
export function keepAgent(x: ChatIn, codes: ReadonlySet<string>, runBy: string, now: number, used: Pick<AgentIn, "busy" | "tokens"> = {}): boolean {
  if (x.archived || x.hidden) return false;
  const named = codes.has((x.code || x.name).toUpperCase());
  if (isZombie({ ...used, last: x.last, lastAt: heardAt(x) }, named, now)) return false;
  if ((x.runBy === runBy && x.state !== "done") || named) return true;
  const seen = Date.parse(x.lastSeen ?? "");
  return Number.isFinite(seen) && now - seen < 12 * 3600_000;
}

export function phaseOf(a: Pick<AgentIn, "pending" | "busy" | "last" | "lastAt" | "tokens" | "state" | "seen" | "started" | "committed" | "status" | "toolStatus" | "tasks">, latest: WorkEvent | null, now: number): Phase {
  if (a.busy) return latest?.status === "Test" ? "test" : "active";
  const phase = statePhase(a, now);
  if (phase === "returned" && (!latest || DONE_STATE.test(a.state ?? ""))) return phase;
  if (a.pending && !a.started && !a.tokens) return "queued";
  /* A "Running …" line nobody has touched since is not running, whatever its row says. */
  if ((!latest || (a.seen ?? 0) >= latest.at) && isRunningLine(a.last) && isRunQuiet(a, now)) return "waiting";
  /* Its newest Work line asks something: a commit does not answer it. */
  if (latest?.status === "Open" && phase === "returned") return "open";
  if (latest?.status === "Test" && phase === "returned" && now - latest.at < QUIET_MS) return "test";
  if (phase && (!latest || (a.seen ?? 0) >= latest.at)) return phase;
  if (!latest) {
    if (isExitLine(a.last)) return isQuiet(a, now) ? "returned" : "open";
    const text = a.status || a.last || "";
    if (/\b(READY FOR|completed?|merged|finished|done)\b/i.test(text)) return "returned";
    if (/^(running|working|active|testing)\b/i.test(text) || isRunningLine(text) || cleanStatus(a.toolStatus)) return "active";
    if (/^exit\s/i.test(text)) return "stopped";
    return a.tokens || a.started || a.status || a.tasks?.some(t => t.done) ? "waiting" : "saved";
  }
  if (latest.status === "Ready") return "returned";
  if (latest.status === "Open") return "open";
  if (now - latest.at < QUIET_MS) return latest.status === "Test" ? "test" : "active";
  return phase === "returned" ? phase : "waiting";
}

const RANK: Record<Phase, number> = { active: 0, test: 1, open: 2, stopped: 3, check: 4, waiting: 5, queued: 6, saved: 7, returned: 8 };

/**
 * Every agent once: the ones the panel lists, and any the Work lines name that it does not (a code with no chat yet).
 * Running first, then by their newest line; the coordinator always leads.
 */
export function lineAgents(agents: readonly AgentIn[], events: readonly WorkEvent[], dirs: readonly Direction[] | undefined, now: number): LineAgent[] {
  const byCode = new Map<string, WorkEvent[]>();
  for (const e of events) { const k = e.code.toUpperCase(); (byCode.get(k) ?? byCode.set(k, []).get(k)!).push(e); }
  const seen = new Set<string>();
  const out: LineAgent[] = [];
  for (const x of agents) {
    /* Every Neon coordinator's row carries the one code NEON: its number is its code here, or only the first would be kept. */
    const no = x.kind === "coordinator" && x.code === "NEON" ? coordNo(x) : null, a = no === null ? x : { ...x, code: `C${no}` };
    const k = a.code.toUpperCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const ev = byCode.get(k) ?? [], latest = ev[ev.length - 1] ?? null;
    out.push({ ...a, last: isRunningLine(a.last) && isRunQuiet(a, now) ? QUIET_WORDS : a.last, phase: phaseOf(a, latest, now), events: ev, latest, steer: steerMarks(dirs, a.code), at: Math.max(latest?.at ?? 0, a.lastAt ?? 0, a.seen ?? 0, a.busy ? a.since ?? 0 : 0) });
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

/* ------------------------------------------------------------ lanes under their coordinators */

/** "⚡ Neon Drift (C114)" → 114. */
/** What a line calls its chat: its own name, else its code (a seat's number when "NEON" is all it says). */
export const shownAs = (a: { code: string; shown?: string }): string => (!a.shown || /^neon$/i.test(a.shown) ? a.code : a.shown);
export function coordNo(a: Pick<AgentIn, "code" | "label">): number | null {
  const m = /^C(\d+)$/i.exec(a.code) ?? /\bC(\d+)\b/.exec(a.label);
  return m ? Number(m[1]) : null;
}
/** Whose lane it is: its code's own number first (every Neon worker is filed under one row), then who the row says runs it. */
export function laneNo(a: Pick<AgentIn, "code" | "runBy">): number | null {
  const m = /^C(\d+)[_-]/i.exec(a.code) ?? /^C(\d+)$/i.exec(a.runBy ?? "");
  return m ? Number(m[1]) : null;
}
/** "Opus 5.6 Low — Final Sign-Off" → "Final Sign-Off": the model has its own chip. */
export function jobWords(a: Pick<AgentIn, "title" | "code">): string {
  const t = (a.title ?? "").replace(/^Neon → .*$/, "").replace(/^(Opus|Sonnet|Haiku|Fable|Astra)\s*[\d.]*\s*((Extra\/)?(Low|Med(ium)?|X?High|Max)\b)?\s*[—–:-]*\s*/i, "").replace(/\s*\(\d{6,}\)$/, "").trim();
  return t || a.code.replace(/^C\d+[_-]/, "").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}
/** "O5.6L": the model's letter, its version, its effort's letter. */
export function modelChip(a: Pick<AgentIn, "model" | "effort" | "title">): string {
  const m = /(Opus|Sonnet|Haiku|Fable|Astra|Helium|Neon)\D{0,3}([\d.]*)/i.exec((a.model ?? "").replace(/^claude-([a-z]+)-(\d+)-(\d+).*/i, "$1 $2.$3"));
  if (!m) return "";
  const v = m[2] || /([\d.]+)\s+Astra/i.exec(a.model ?? "")?.[1] || "";
  const e = a.effort || /\b(Low|Medium|Med|XHigh|High|Max)\b/i.exec(a.title ?? "")?.[1] || "";
  return `${m[1]![0]!.toUpperCase()}${v}${/^xhigh/i.test(e) ? "XH" : /^max/i.test(e) ? "Max" : e ? e[0]!.toUpperCase() : ""}`;
}
/** Its last words as plain text: no marks, none of the relay's own wording. */
export function plainLast(a: Pick<AgentIn, "last">): string {
  const s = (a.last ?? "").replace(/^(READY FOR NEON REVIEW|NEEDS ATTENTION) · /, "").replace(/[*`#]+/g, "").replace(/\s+/g, " ").trim();
  return /^Exit \S+$/.test(s) ? "Cut off before it reported back" : /^Running .* via Antigravity Neon/.test(s) ? "" : s;
}
/** The verdict an audit ended on, when it gave one. */
export function verdictOf(a: Pick<AgentIn, "last">): "PASS" | "BLOCK" | null {
  return (/\bVerdict:?\W{0,6}(PASS|BLOCK)\b/i.exec(a.last ?? "")?.[1]?.toUpperCase() as "PASS" | "BLOCK" | undefined) ?? null;
}

export interface LaneGroup {
  key: string; no: number | null; coord: LineAgent | null;
  running: LineAgent[]; look: LineAgent[]; later: LineAgent[]; done: LineAgent[];
  /** A stopped lane whose same job was started again: the newer lane's code. */
  again: Map<string, string>;
  heard: number;
}
/** A coordinator with nothing on and no word for this long is not running now. */
export const GONE_MS = 24 * 3600_000;
/** Finished lanes older than this leave the view. */
export const DONE_MS = 12 * 3600_000;
/** Every live coordinator with its own lanes, the busiest first; lanes of coordinators no longer here come last, together. */
export function groupLanes(agents: readonly LineAgent[], now: number): LaneGroup[] {
  const make = (key: string, no: number | null, coord: LineAgent | null): LaneGroup => ({ key, no, coord, running: [], look: [], later: [], done: [], again: new Map(), heard: coord?.at ?? 0 });
  const groups = agents.filter((a) => a.kind === "coordinator").map((a) => make(a.id, coordNo(a), a));
  const rest = make("earlier", null, null);
  const of = new Map<LaneGroup, LineAgent[]>();
  for (const a of agents) {
    if (a.kind === "coordinator") continue;
    const no = laneNo(a);
    const g = (no !== null ? groups.find((x) => x.no === no) : groups.find((x) => x.key === a.runBy && !!a.runBy && !/^antigravity-/.test(a.runBy))) ?? rest;
    (of.get(g) ?? of.set(g, []).get(g)!).push(a);
  }
  for (const [g, rows] of of) {
    for (const a of rows) {
      g.heard = Math.max(g.heard, a.at);
      const begun = (x: LineAgent) => x.started ?? x.at;
      const quiet = a.phase === "waiting" && a.last === QUIET_WORDS;
      const next = (a.phase === "stopped" || quiet) && a.title ? rows.filter((x) => x !== a && x.title === a.title && begun(x) > begun(a)).sort((x, y) => begun(y) - begun(x))[0] : undefined;
      if (next) g.again.set(a.id, next.code);
      if (a.phase === "active" || a.phase === "test") g.running.push(a);
      else if (a.phase === "returned" || next) { if (now - a.at < DONE_MS) g.done.push(a); }
      else if (a.phase === "stopped" || a.phase === "check" || a.phase === "open" || quiet) g.look.push(a);
      else g.later.push(a);
    }
    for (const k of ["look", "later", "done"] as const) g[k].sort((x, y) => y.at - x.at);
    g.running.sort((x, y) => (y.started ?? y.at) - (x.started ?? x.at));
  }
  const here = groups.filter((g) => g.running.length + g.look.length + g.later.length + g.done.length > 0 || !g.heard || now - g.heard < GONE_MS);
  if (here.length) groups.splice(0, groups.length, ...here);
  groups.sort((a, b) => b.running.length - a.running.length || b.heard - a.heard);
  return of.has(rest) && rest.running.length + rest.look.length + rest.later.length + rest.done.length ? [...groups, rest] : groups;
}

/* ------------------------------------------------------------ the three looks */

export type Look = "compact" | "expanded" | "timeline";
export const LOOKS: readonly Look[] = ["compact", "expanded", "timeline"];
export const LOOK_WORD: Record<Look, string> = { compact: "One rolling line", expanded: "Lanes under each coordinator", timeline: "Timeline" };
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
export function lineWords(a: Pick<LineAgent, "busy" | "doing" | "latest" | "last" | "seen" | "lastAt">): { words: string; live: boolean } {
  if (a.busy && a.doing) return { words: cleanStatus(a.doing), live: true };
  const last = cleanStatus(a.last);
  const newer = Math.max(a.seen ?? 0, a.lastAt ?? 0);
  return { words: a.latest && (!last || a.latest.at > newer) ? cleanStatus(a.latest.detail) : last, live: false };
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

const PANE_KEYS = { KeyJ: "next", KeyK: "previous", KeyA: "active", KeyN: "needs", KeyI: "input", KeyT: "toggle" } as const;
export function paneKey(e: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "code" | "repeat" | "defaultPrevented">, target: HTMLElement) {
  if (e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
      target.isContentEditable || target.closest("input,textarea,select,[contenteditable],[role=textbox],[role=slider],video,audio,canvas,[data-play],[data-play-controls],[data-play-hotbar],[data-play-inventory]")) return;
  return PANE_KEYS[e.code as keyof typeof PANE_KEYS];
}

/** "needs" goes by what stands under "Needs a look" in `groups`: a quiet lane does, a stopped one that was started again does not. */
export function nextLane(rows: LineAgent[], id: string | undefined, action: "next" | "previous" | "active" | "needs", groups: readonly LaneGroup[] = groupLanes(rows, Date.now())) {
  const lanes = rows.filter(a => a.kind === "lane");
  const at = lanes.findIndex(a => a.id === id);
  const order = [...lanes.slice(at + 1), ...lanes.slice(0, at + 1)];
  if (action === "previous") return lanes[(at <= 0 ? lanes.length : at) - 1];
  if (action === "active") return order.find(a => ["active", "test"].includes(a.phase));
  if (action === "needs") return order.find(a => groups.some(g => g.look.some(x => x.id === a.id)));
  return order[0];
}
