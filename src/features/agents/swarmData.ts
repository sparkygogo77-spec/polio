/**
 * The swarm, read: what `agents/neon/run-opus-swarm.mjs` writes to `handovers/open/opus-swarm/` (state.json, with
 * STATUS.md as the plain copy), turned into one tidy snapshot and one honest word for how it is doing.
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
  activeWorkers: number; activeCodes: string[]; queuedLanes: number;
  /** Finished lanes waiting for a review, and lanes not merged yet. */
  pendingReview: number; unmergedLanes: number;
  planning: boolean; reviewing: boolean;
};

export type SwarmState = {
  perpetual: boolean; coordMode: string | null; pid: number | null; maxWorkers: number | null;
  heartbeatAt: number | null; quotaWakeAt: number | null; stopAt: number | null;
  integrated: number; dropped: number;
  domains: SwarmDomain[];
};

/** What `GET /api/swarm` answers. Times are ms since 1970 on the PC's clock; `readAt` is that clock at the answer. */
export type SwarmSnapshot = {
  /** False where there is no swarm folder: the public site, or a PC that never ran one. */
  available: boolean;
  state: SwarmState | null;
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

const LABELS: Record<string, string> = { builder: "Builder", learn: "Learn", modsys: "Mods", systems: "Systems" };
const labelOf = (id: string) => (Object.hasOwn(LABELS, id) ? LABELS[id]! : id.charAt(0).toUpperCase() + id.slice(1));

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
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
      queuedLanes: count(d.queuedLanes), pendingReview: count(d.pendingReview), unmergedLanes: count(d.unmergedLanes),
      planning: d.planning === true, reviewing: d.reviewing === true,
    };
  });
  return {
    perpetual: raw.perpetual === true, coordMode: typeof raw.coordMode === "string" ? raw.coordMode : null,
    pid: orNull(raw.pid), maxWorkers: orNull(raw.maxWorkers),
    heartbeatAt: timeOf(raw.heartbeatAt), quotaWakeAt: timeOf(raw.quotaWakeAt), stopAt: timeOf(raw.stopAt),
    integrated: count(raw.totalIntegrated), dropped: count(raw.totalDropped), domains,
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
      id: m[1]!, label: labelOf(m[1]!), wave: orNull(m[2]), activeWorkers: count(m[3]), activeCodes: [], queuedLanes: count(m[4]),
      pendingReview: 0, unmergedLanes: 0, planning: m[5] === "yes", reviewing: m[6] === "yes",
    });
  }
  return {
    perpetual: /^PERPETUAL/.test(field("Mode") ?? ""), coordMode: field("Coordinator Mode")?.split(" ")[0] ?? null,
    pid: orNull(field("PID")), maxWorkers: orNull(field("Max Concurrent Opus Low Lanes")?.split(" ")[0]),
    heartbeatAt: updated, quotaWakeAt: timeOf(field("Quota Paused Until")), stopAt: timeOf(field("Stop-At")?.split(" ")[0]),
    integrated: count(field("Total Lanes Integrated")), dropped: count(field("Total Lanes Dropped")), domains,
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

export const coordWords = (mode: string | null): string | null =>
  mode === "fable-mix" ? "Fable and Opus plan" : mode?.startsWith("fable") ? "Fable plans" : mode?.startsWith("opus") ? "Opus plans" : null;

/* ------------------------------------------------------------------ who may press */

export type SwarmAction = "pause" | "resume";
export const actionOf = (body: unknown): SwarmAction | null =>
  isObj(body) && (body.action === "pause" || body.action === "resume") ? body.action : null;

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
