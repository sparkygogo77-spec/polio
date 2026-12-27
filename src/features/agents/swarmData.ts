/**
 * The swarm, read: what `agents/neon/run-opus-swarm.mjs` writes to `handovers/open/opus-swarm/` (state.json, with
 * STATUS.md as the plain copy), turned into one tidy snapshot and one honest word for how it is doing.
 *
 * Also here: what comes first (priority.json, which the runner reads again before each new lane) and which finished
 * lanes of handovers/lanes.json may be put away.
 *
 * Pure and import-free: the route (`src/app/api/swarm/route.ts`), the panel (`SwarmPanel.tsx`) and
 * `tests/swarm-panel.mjs` all read through here. Nothing in the files is trusted to have the right shape.
 *
 * What the STOP file really does: the runner starts nothing new, lets running work finish, then CLOSES. Taking the
 * file away before it closes carries on; after that somebody has to start the swarm again. The words say so.
 */

export const STALL_MS = 15 * 60_000;

export type SwarmDomain = {
  id: string; label: string; wave: number | null;
  activeWorkers: number; activeCodes: string[]; unmergedCodes: string[]; queuedLanes: number;
  /** Finished lanes waiting for a review, and lanes not merged yet. */
  pendingReview: number; unmergedLanes: number;
  planning: boolean; reviewing: boolean;
};

export type SwarmState = {
  perpetual: boolean; coordMode: string | null; pid: number | null; maxWorkers: number | null;
  heartbeatAt: number | null; quotaWakeAt: number | null; stopAt: number | null;
  integrated: number; dropped: number;
  /** What the workers run on, and how often Fable looks (0: never). null: the runner did not say. */
  workerModel: string | null; workerEffort: string | null; fableEvery: number | null; fableEffort: string | null;
  /** The order the runner last used: stands in while there is no priority.json. */
  priorityOrder: string[];
  domains: SwarmDomain[];
};

/** priority.json: `order` is first to last; a `strictLast` one starts only when nothing above it has work left. */
export type SwarmPriority = { order: string[]; strictLast: string[] };

/** What `GET /api/swarm` answers. Times are ms since 1970 on the PC's clock; `readAt` is that clock at the answer. */
export type SwarmSnapshot = {
  /** False where there is no swarm folder: the public site, or a PC that never ran one. */
  available: boolean;
  state: SwarmState | null;
  priority: SwarmPriority;
  /** The STOP file is there. */
  stop: boolean;
  /** Is the runner's process there? null: could not tell. */
  alive: boolean | null;
  /** The newest sign of life: the heartbeat, the log or the state file. */
  activityAt: number | null;
  /** This visitor may press Pause and Resume. */
  canControl: boolean;
  readAt: number;
};

const LABELS: Record<string, string> = { builder: "Builder", learn: "Learn", modsys: "Minecraft", systems: "Workshop" };
export const labelOf = (id: string) => (Object.hasOwn(LABELS, id) ? LABELS[id]! : id.charAt(0).toUpperCase() + id.slice(1));

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
const wordOf = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : null);
const wordsOf = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))] : []);
const orNull = (v: unknown): number | null => count(v) || null;
/** A time as the runner writes it: ms, or an ISO string. */
const timeOf = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** state.json, parsed. null when it is not a swarm's state at all. */
export function parseSwarmState(raw: unknown): SwarmState | null {
  if (!isObj(raw) || !isObj(raw.domains)) return null;
  const domains = Object.entries(raw.domains).filter((e): e is [string, Raw] => isObj(e[1])).map(([id, d]): SwarmDomain => {
    const next = count(d.nextPlanWave);
    return {
      id, label: labelOf(id), wave: next > 1 ? next - 1 : null,
      activeWorkers: count(d.activeWorkers),
      activeCodes: Array.isArray(d.activeCodes) ? d.activeCodes.filter((c): c is string => typeof c === "string" && c !== "").map((c) => c.slice(0, 80)) : [],
      unmergedCodes: Array.isArray(d.unmergedCodes) ? d.unmergedCodes.filter((c): c is string => typeof c === "string" && c !== "").map((c) => c.slice(0, 80)) : [],
      queuedLanes: count(d.queuedLanes), pendingReview: count(d.pendingReview), unmergedLanes: count(d.unmergedLanes),
      planning: d.planning === true, reviewing: d.reviewing === true,
    };
  });
  return {
    perpetual: raw.perpetual === true, coordMode: typeof raw.coordMode === "string" ? raw.coordMode : null,
    pid: orNull(raw.pid), maxWorkers: orNull(raw.maxWorkers),
    heartbeatAt: timeOf(raw.heartbeatAt), quotaWakeAt: timeOf(raw.quotaWakeAt), stopAt: timeOf(raw.stopAt),
    integrated: count(raw.totalIntegrated), dropped: count(raw.totalDropped),
    workerModel: wordOf(raw.workerModel), workerEffort: wordOf(raw.workerEffort),
    fableEvery: typeof raw.fableEvery === "number" ? count(raw.fableEvery) : null, fableEffort: wordOf(raw.fableEffort),
    priorityOrder: wordsOf(raw.priorityOrder), domains,
  };
}

/** STATUS.md, for the moment state.json is half written. It does not name the lanes, only counts them. */
export function parseSwarmStatus(md: string): SwarmState | null {
  const field = (name: string) => new RegExp(`^- ${name}:[ \\t]*(.+?)[ \\t]*$`, "m").exec(md)?.[1] ?? null;
  const updated = timeOf(field("Updated"));
  if (updated === null) return null;
  const domains: SwarmDomain[] = [];
  for (const m of md.matchAll(/^- \*\*([\w-]+):\*\* wave (\d+) · active workers=(\d+) · queued=(\d+) · planning=(\w+)[^·\n]*· reviewing=(\w+)/gm)) {
    domains.push({
      id: m[1]!, label: labelOf(m[1]!), wave: orNull(m[2]), activeWorkers: count(m[3]), activeCodes: [], unmergedCodes: [], queuedLanes: count(m[4]),
      pendingReview: 0, unmergedLanes: 0, planning: m[5] === "yes", reviewing: m[6] === "yes",
    });
  }
  const coord = field("Coordinator Mode"), every = /fableEvery=(\d+)/.exec(coord ?? "")?.[1], worker = /^(\S+)(?: \((\w+)\))?/.exec(field("Worker Spec") ?? "");
  return {
    perpetual: /^PERPETUAL/.test(field("Mode") ?? ""), coordMode: coord?.split(" ")[0] ?? null,
    pid: orNull(field("PID")), maxWorkers: orNull(field("Max Concurrent Opus Low Lanes")?.split(" ")[0]),
    heartbeatAt: updated, quotaWakeAt: timeOf(field("Quota Paused Until")), stopAt: timeOf(field("Stop-At")?.split(" ")[0]),
    integrated: count(field("Total Lanes Integrated")), dropped: count(field("Total Lanes Dropped")),
    workerModel: worker?.[1] ?? null, workerEffort: worker?.[2] ?? null,
    fableEvery: every === undefined ? null : count(every), fableEffort: /fableEffort=(\w+)/.exec(coord ?? "")?.[1] ?? null,
    priorityOrder: (field("Priority Order") ?? "").split(" > ").filter((d) => /^[\w-]+$/.test(d)), domains,
  };
}

/** Both files' text to one state: state.json first, STATUS.md when that cannot be read. */
export function readSwarmFiles(json: string | null, md: string | null): SwarmState | null {
  if (json) { try { const s = parseSwarmState(JSON.parse(json)); if (s) return s; } catch { /* half written: the other copy */ } }
  return md ? parseSwarmStatus(md) : null;
}

/**
 *   none      no swarm on this computer
 *   running   working
 *   quota     waiting for Claude's usage limit to reset
 *   stalled   it has work and is not waiting for the limit, but 15 minutes passed without a sign of life
 *   pausing   STOP is there; running work is finishing
 *   paused    STOP is there and the runner has closed
 *   off       the runner has closed on its own
 */
export type SwarmPhase = "none" | "running" | "quota" | "stalled" | "pausing" | "paused" | "off";
export type SwarmHealth = {
  phase: SwarmPhase;
  /** Can be true while pausing too: the last work may hang. */
  stalled: boolean;
  /** How long since the last sign of life; null when none was ever seen. */
  quietMs: number | null;
  /** Until the usage limit resets; 0 when not waiting for it. */
  quotaLeftMs: number;
  workers: number; queued: number;
};

const hasWork = (d: SwarmDomain) => d.activeWorkers > 0 || d.queuedLanes > 0 || d.pendingReview > 0 || d.unmergedLanes > 0 || d.planning || d.reviewing;

export function swarmHealth(snap: SwarmSnapshot, now: number): SwarmHealth {
  const s = snap.state;
  const sum = (f: (d: SwarmDomain) => number) => (s?.domains ?? []).reduce((n, d) => n + f(d), 0);
  const quotaLeftMs = s?.quotaWakeAt ? Math.max(0, s.quotaWakeAt - now) : 0;
  /* Hours asleep on the limit are not silence: the count starts when the limit ends. */
  const seen = Math.max(snap.activityAt ?? 0, s?.heartbeatAt ?? 0, s?.quotaWakeAt && s.quotaWakeAt <= now ? s.quotaWakeAt : 0);
  const quietMs = seen > 0 ? Math.max(0, now - seen) : null;
  const up = snap.alive !== false;
  const stalled = !!s && up && quotaLeftMs === 0 && s.domains.some(hasWork) && quietMs !== null && quietMs > STALL_MS;
  const phase: SwarmPhase = !snap.available || (!s && !snap.stop) ? "none"
    : snap.stop ? (s && up ? "pausing" : "paused")
    : !up ? "off" : quotaLeftMs > 0 ? "quota" : stalled ? "stalled" : "running";
  return { phase, stalled, quietMs, quotaLeftMs, workers: sum((d) => d.activeWorkers), queued: sum((d) => d.queuedLanes) };
}

/** "2 h 05 m", "4 m 09 s", "12 s". */
export function spanWords(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h} h ${two(m)} m` : m ? `${m} m ${two(s % 60)} s` : `${s} s`;
}

export const PHASE_WORDS: Record<SwarmPhase, string> = {
  none: "No swarm", running: "Running", quota: "Waiting for limit", stalled: "Stalled", pausing: "Pausing", paused: "Paused", off: "Not running",
};

/** The one line under the title: what is happening and, where something is up to J, what to do. */
export function phaseLine(h: SwarmHealth): string {
  switch (h.phase) {
    case "none": return "No swarm has run on this computer.";
    case "running": return `${h.workers} working, ${h.queued} waiting their turn.`;
    case "quota": return "Claude's usage limit was reached. It carries on by itself.";
    case "stalled": return `No sign of life for ${Math.floor((h.quietMs ?? 0) / 60_000)} minutes. Check the swarm's window.`;
    case "pausing": return `Nothing new starts. ${h.workers} still finishing, then the swarm closes.`;
    case "paused": return "Everything finished and the swarm closed. Press Resume, then start the swarm again.";
    case "off": return "The swarm has closed. Start it again to carry on.";
  }
}

/** "claude-opus-5-6" → "Opus 5.6"; anything else as it is. */
export function modelWords(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{6,})?$/.exec(id);
  return m ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ""}` : id;
}
const everyWords = (n: number) => (n === 1 ? "every wave" : `every ${n} waves`);

/** Who builds and who plans and checks, one line each. The second follows the runner's `resolveCoordinatorSpec`. */
export function specLines(s: SwarmState): { name: string; words: string }[] {
  const out: { name: string; words: string }[] = [];
  if (s.workerModel) out.push({ name: "Workers", words: `${modelWords(s.workerModel)}${s.workerEffort ? `, ${s.workerEffort} effort` : ""}` });
  const mode = s.coordMode ?? "", n = s.fableEvery;
  if (mode === "fable-mix") out.push({ name: "Planning", words: `Fable, low effort${n ? `; medium for the review ${everyWords(n)}` : ""}` });
  else if (mode.startsWith("fable")) out.push({ name: "Planning", words: `Fable, ${mode === "fable-med" ? "medium" : "low"} effort` });
  else {
    if (mode) out.push({ name: "Planning", words: "Opus, medium effort" });
    if (n !== null) out.push({ name: "Fable check", words: n ? `${everyWords(n)}${s.fableEffort ? `, ${s.fableEffort} effort` : ""}` : "off" });
  }
  return out;
}

const SPELL: Record<string, string> = { CPANEL: "C-Panel", MC: "Minecraft", OCMAP: "OC map", WEBGL: "WebGL", PCGUARD: "PC guard", BLOCKCAR: "block car" };
const KEEP = /^(?:UI|UX|API|FPS|QA|AI|PC|OC|US|CSS|ADS|\d+D|[A-Z])$/;
/** "OPUS_B18_HARNESS_CONTROL" → "Harness control". A code with nothing else in it stays as it is. */
export function laneWords(code: string): string {
  const parts = code.replace(/^OPUS_/, "").replace(/^[A-Z]{1,2}\d+_/, "").split(/[_\s]+/).filter(Boolean);
  const said = parts.map((p) => (Object.hasOwn(SPELL, p) ? SPELL[p]! : KEEP.test(p) ? p : p.toLowerCase())).join(" ");
  return said ? said.charAt(0).toUpperCase() + said.slice(1) : code;
}

/* ------------------------------------------------------------------ what comes first */

const knownDomains = (state: SwarmState | null) => new Set([...Object.keys(LABELS), ...(state?.domains ?? []).map((d) => d.id)]);
const fileLists = (raw: unknown, known: Set<string>): SwarmPriority => ({
  order: wordsOf(Array.isArray(raw) ? raw : isObj(raw) ? raw.order : null).filter((d) => known.has(d)),
  strictLast: wordsOf(isObj(raw) ? raw.strictLast : null).filter((d) => known.has(d)),
});

/** priority.json as the runner takes it: only the domains it runs, the unlisted ones after the listed. */
export function readPriority(raw: unknown, state: SwarmState | null): SwarmPriority {
  const { order, strictLast } = fileLists(raw, knownDomains(state));
  if (!state?.domains.length) return { order, strictLast };
  const runs = state.domains.map((d) => d.id);
  return { order: [...new Set([...order, ...state.priorityOrder, ...runs])].filter((d) => runs.includes(d)), strictLast };
}

/** Kept-last domains go below all others: the runner makes one wait only for what is above it. */
const settle = (p: SwarmPriority): SwarmPriority => {
  const last = (d: string) => p.strictLast.includes(d);
  return { order: [...p.order.filter((d) => !last(d)), ...p.order.filter(last)], strictLast: p.strictLast };
};

/** One step up (-1) or down (1); null where it cannot go: an end, or across the kept-last line. */
export function movePriority(p: SwarmPriority, id: string, step: -1 | 1): SwarmPriority | null {
  const { order, strictLast } = settle(p);
  const i = order.indexOf(id), other = order[i + step];
  if (i < 0 || other === undefined || strictLast.includes(id) !== strictLast.includes(other)) return null;
  order[i] = other; order[i + step] = id;
  return { order, strictLast };
}
export const keepLast = (p: SwarmPriority, id: string, on: boolean): SwarmPriority =>
  settle({ order: p.order, strictLast: on ? [...new Set([...p.strictLast, id])] : p.strictLast.filter((d) => d !== id) });

/** What a reorder writes, or why not. Domains the file ranks and the request leaves out keep their place at the end. */
export function checkReorder(cmd: { order: unknown; strictLast?: unknown }, file: unknown, state: SwarmState | null): SwarmPriority | string {
  const known = knownDomains(state), had = fileLists(file, known);
  const bad = (v: unknown) => !Array.isArray(v) || v.length > known.size || new Set(v).size !== v.length || !v.every((d) => typeof d === "string" && known.has(d));
  if (bad(cmd.order) || !(cmd.order as string[]).length) return "The order must list the swarm's own areas, each once.";
  if (cmd.strictLast !== undefined && bad(cmd.strictLast)) return "Keep last must list the swarm's own areas, each once.";
  return settle({ order: [...new Set([...(cmd.order as string[]), ...had.order])], strictLast: cmd.strictLast === undefined ? had.strictLast : (cmd.strictLast as string[]) });
}

/* ------------------------------------------------------------------ putting finished lanes away */

/** A lane that finished less than this ago may still be read or merged. */
export const TIDY_AFTER_MS = 60 * 60_000;
const bare = (v: unknown) => (typeof v === "string" ? v.replace(/^neon:/i, "").toUpperCase() : "");
const said = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== "" && v !== false);

/**
 * Marks the stale finished `neon:*` panes of a parsed lanes.json archived and hidden (nothing is deleted) and returns
 * their codes. Left alone: anything not "done", a coordinator or its planning and review chats, a lane the swarm has
 * at work (`busy`), one with a question still open, and one whose last sign of life is recent or unknown.
 */
export function tidyLanes(lanes: unknown, now: number, busy: readonly string[] = []): string[] {
  if (!isObj(lanes)) return [];
  const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObj) : []);
  const keep = new Set(busy.map(bare));
  for (const q of [...list(lanes.decisions), ...list(lanes.iterations), ...list(lanes.rounds)]) {
    const open = q.archived !== true && (q.status === "open" || ![q.chosen, q.answer, q.answerText, q.closedAt, q.closedBy].some(said));
    if (open) for (const who of [q.lane, q.askedBy, q.by]) keep.add(bare(who));
  }
  const out: string[] = [];
  for (const pane of list(lanes.coordinators).flatMap((c) => list(c.chats))) {
    if (typeof pane.id !== "string" || !pane.id.startsWith("neon:") || pane.state !== "done" || pane.archived === true) continue;
    const names = [bare(pane.id), bare(pane.code)];
    if (pane.kind === "coordinator" || said(pane.seat) || names.some((n) => keep.has(n) && n !== "" || /(?:^|_)COORD(?:_|$)/.test(n))) continue;
    const seen = Math.max(...[pane.lastSeen, pane.endedAt, pane.updatedAt, pane.statusAt].map((t) => timeOf(t) ?? 0));
    if (!seen || now - seen < TIDY_AFTER_MS) continue;
    Object.assign(pane, { archived: true, hidden: true, archivedAt: new Date(now).toISOString() });
    out.push(names[1] || names[0]!);
  }
  return out;
}

/* ------------------------------------------------------------------ starting a new chat */

/** The two J picks between, and the model each one runs. */
export const LAUNCH_MODELS = { opus: "claude-opus-5-6", fable: "claude-fable-5-2" } as const;
export const LAUNCH_EFFORTS = ["low", "medium"] as const;
export const LAUNCH_TITLE_MAX = 80, LAUNCH_PROMPT_MAX = 20_000;
export type SwarmLaunch = { model: keyof typeof LAUNCH_MODELS; effort: (typeof LAUNCH_EFFORTS)[number]; title: string; prompt: string };
/** What a start answers with: the lane's code is how the C-Panel will name the chat. */
export type SwarmLaunched = { id: string; code: string; title: string };

/** A start request, trimmed, or in words why it cannot start. Nothing else in the request is carried on. */
export function checkLaunch(body: unknown): SwarmLaunch | string {
  if (!isObj(body)) return "Send a model, an effort, a title and a prompt.";
  const { model, effort } = body;
  if (typeof model !== "string" || !Object.hasOwn(LAUNCH_MODELS, model)) return "The model is opus or fable.";
  if (typeof effort !== "string" || !LAUNCH_EFFORTS.some((e) => e === effort)) return "The effort is low or medium.";
  const title = typeof body.title === "string" ? body.title.replace(/\s+/g, " ").trim() : "";
  if (!title) return "Give the chat a title.";
  if (title.length > LAUNCH_TITLE_MAX) return `The title is at most ${LAUNCH_TITLE_MAX} characters.`;
  /* The starter reads "--word" as one of its own options, and a control character has no place in a name. */
  if (title.startsWith("-") || /[\u0000-\u001f\u007f]/.test(title)) return "The title cannot start with a dash.";
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return "Write what the chat should do.";
  if (prompt.length > LAUNCH_PROMPT_MAX) return `The prompt is at most ${LAUNCH_PROMPT_MAX} characters.`;
  return { model: model as SwarmLaunch["model"], effort: effort as SwarmLaunch["effort"], title, prompt };
}

/** "Fix the water shader", "m4k2x9" → "FIX_THE_WATER_SHADER_M4K2X9": the title in a lane's letters, and never twice the same. */
export function launchCode(title: string, id: string): string {
  const words = title.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32).replace(/_+$/, "");
  return `${words || "CHAT"}_${id.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-6)}`;
}

/** What node is given to start the chat. The prompt travels as a file: no shell, no quoting, any length. */
export function launchArgs(script: string, cmd: SwarmLaunch, code: string, promptFile: string): string[] {
  return [
    script, "--code", code, "--role", cmd.title, "--model", LAUNCH_MODELS[cmd.model], "--effort", cmd.effort,
    "--prompt-file", promptFile, "--allowedTools", "Read,Write,Edit,Glob,Grep,Bash", "--force-long",
  ];
}

export type SpawnOptions = { cwd: string; detached: true; stdio: "ignore"; windowsHide: true };
export type SpawnFn = (command: string, args: string[], options: SpawnOptions) => { unref?: () => void; on?: (event: "error", fn: (e: unknown) => void) => unknown };
export type LaunchIo = {
  id: string;
  /** node itself, the starter script, the folder it runs in, and where this chat's prompt is kept. */
  node: string; script: string; cwd: string; promptFile: string;
  write: (file: string, text: string) => void;
  /** `child_process.spawn` in the route; a recorder in tests, so a test never starts a real chat. */
  spawnFn: SpawnFn;
};

/** Writes the prompt, then starts the chat on its own: it outlives the request and the Builder. Throws what `write` or `spawnFn` throw. */
export function launchChat(cmd: SwarmLaunch, io: LaunchIo): SwarmLaunched {
  const code = launchCode(cmd.title, io.id);
  io.write(io.promptFile, `${cmd.prompt}\n`);
  const child = io.spawnFn(io.node, launchArgs(io.script, cmd, code, io.promptFile), { cwd: io.cwd, detached: true, stdio: "ignore", windowsHide: true });
  child.on?.("error", () => { /* it could not start: the lane never shows, and the Builder stays up */ });
  child.unref?.();
  return { id: io.id, code, title: cmd.title };
}

/* ------------------------------------------------------------------ who may press */

export type SwarmCommand = { action: "pause" | "resume" | "tidy" } | ({ action: "reorder" } & SwarmPriority) | ({ action: "launch" } & SwarmLaunch);
const ACTIONS = ["pause", "resume", "reorder", "tidy", "launch"] as const;
export const actionOf = (body: unknown): SwarmCommand["action"] | null => (isObj(body) && ACTIONS.find((a) => a === body.action)) || null;

const LOOPBACK_IP = /^(?:127(?:\.\d{1,3}){3}|::1|::ffff:127(?:\.\d{1,3}){3})$/i;
const LOOPBACK_HOST = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d{1,5})?$/i;

/**
 * Why this request is not from this PC's own Builder, or null when it is. Everything must agree: the address asked
 * for (so a public name pointed at 127.0.0.1 fails), the caller's address (Next writes it into `x-forwarded-for`
 * from the socket when nobody else has), and the page that sent it (so another website open in J's browser fails).
 * Missing caller address: refused.
 *
 * The limit: Next keeps an `x-forwarded-for` the caller wrote, and a route cannot see the socket. A hand-written
 * request from J's own network could lie in both headers; only serving on 127.0.0.1 (`next dev -H 127.0.0.1`) shuts that.
 */
export function remoteReason(headers: { get(name: string): string | null }): string | null {
  const host = headers.get("host")?.trim() ?? "";
  if (!LOOPBACK_HOST.test(host)) return "not asked for on localhost";
  const asked = headers.get("x-forwarded-host");
  if (asked !== null && !asked.split(",").every((h) => LOOPBACK_HOST.test(h.trim()))) return "came through another host";
  const from = headers.get("x-forwarded-for");
  if (!from || !from.split(",").every((ip) => LOOPBACK_IP.test(ip.trim()))) return "not from this computer";
  if (headers.get("forwarded") !== null) return "came through a proxy";
  const origin = headers.get("origin");
  if (origin !== null && origin.toLowerCase() !== `http://${host}`.toLowerCase() && origin.toLowerCase() !== `https://${host}`.toLowerCase()) return "sent by another page";
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") return "sent by another page";
  return null;
}
