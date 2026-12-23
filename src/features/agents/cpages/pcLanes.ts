/**
 * 🖥 C117 wave 6: every lane on this PC, for the C-Panel's All-PC Lanes box. Pure words and rules, plus the asks to the Helper.
 *
 * Two doors: GET /lanes/all-pc and POST /lanes/all-pc/control (every kind of lane; Stop, Pause, Wake, Stop idle) need the
 * coordinator key. The Helper answers them only to its own dock and to local programs, never to a web page. So without the
 * key, or when that door refuses, the box reads GET /lanes/chats, and its Stop is POST /lanes/chats/stop, the one the
 * "Running on this PC" list uses. Pause and Wake have no second door, so they stay off there.
 */
import { HELPER_ORIGIN } from "../context";
import { RESTED_MIN, isCoordName } from "../running/running";

export type PcLane = {
  pid: number; kind: string; name: string; status: string; idleMin: number; mb: number; port: number | null; owner: number | null;
  /** Safe for Stop idle: the Helper's own word, or the same rule on the plain list. */
  idle: boolean; coord: boolean; blocked: boolean;
  /** When the program began: sent with a press, so a number Windows gave to another program is never touched. */
  startMs: number | null;
};
export type LaneAction = "stop" | "pause" | "wake";
export type LaneDoor = "full" | "basic";
export type LaneRead = { door: LaneDoor; lanes: PcLane[]; /** why it is not the full door */ note: string } | { door: "off"; lanes: PcLane[]; note: string };

export const NO_KEY_WORDS = "Read-only basics: Claude chats and their jobs. Add the coordinator key for every lane.";
export const REFUSED_WORDS = "The Helper keeps full control to its own dock and the command line (helper/cli/pc-lanes.mjs), so this shows the basic list.";
export const OFF_WORDS = "Polio Helper is not answering. Start it to see what runs on this PC.";

const KIND_NAMES: Record<string, string> = {
  claude: "Claude", codex: "Codex / Astra", "dispatch-opus": "Opus run", "dispatch-codex": "Codex run", antigravity: "Antigravity",
  gradle: "Gradle", java: "Java", server: "next server", build: "Build", browser: "Test browser", bash: "Shell",
};
export const kindName = (kind: string) => KIND_NAMES[kind] ?? (kind || "Program");

type Raw = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const id = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === "object" && id((x as Raw).pid) !== null) : []);
/* A chat and its job can share a number in an old file: the first row wins, so no key is drawn twice. */
const once = (list: PcLane[]) => [...new Map([...list].reverse().map((l) => [l.pid, l])).values()].reverse();

/** GET /lanes/all-pc. Null when it is not that list. */
export function readAllPc(raw: unknown): PcLane[] | null {
  const r = raw as Raw | null;
  if (!r || r.ok !== true || !Array.isArray(r.lanes)) return null;
  return once(rows(r.lanes).map((x) => ({
    pid: id(x.pid)!, kind: text(x.kind), name: text(x.name) || kindName(text(x.kind)), status: text(x.status) || "unknown", idleMin: Math.floor(num(x.idleMin)),
    mb: num(x.mb), port: id(x.port), owner: id(x.owner), idle: x.idle === true, coord: x.coord === true, blocked: x.blocked === true, startMs: id(x.startMs),
  })));
}

/** GET /lanes/chats: the chat programs, then their jobs. An old file has test servers and no jobs. */
export function readBasic(raw: unknown): PcLane[] | null {
  const r = raw as Raw | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.chats)) return null;
  const jobs = Array.isArray(r.jobs) ? rows(r.jobs) : rows(r.servers).map((x) => ({ ...x, kind: "server" }) as Raw);
  const chats = rows(r.chats).map((x): PcLane => {
    const pid = id(x.pid)!, status = text(x.status) || "unknown", idleMin = Math.floor(num(x.idleMin));
    const coord = x.coord === true || isCoordName(text(x.name));
    const owns = (Array.isArray(x.background) && x.background.length > 0) || jobs.some((j) => j.owner === pid);
    return { pid, kind: text(x.kind) || "claude", name: text(x.name) || "(unnamed)", status, idleMin, mb: num(x.mb), port: null, owner: null,
      idle: status === "idle" && idleMin >= RESTED_MIN && !coord && !owns, coord, blocked: false, startMs: null };
  });
  return once([...chats, ...jobs.map((x): PcLane => ({
    pid: id(x.pid)!, kind: text(x.kind), name: kindName(text(x.kind)), status: "running", idleMin: 0, mb: num(x.mb), port: id(x.port), owner: id(x.owner),
    idle: false, coord: false, blocked: false, startMs: null,
  }))]);
}

/** Working first, then paused, then idle; the heaviest first in each. */
export function orderLanes(list: readonly PcLane[]): PcLane[] {
  const rank = (l: PcLane) => (l.status === "paused" ? 1 : l.status === "idle" ? 2 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b) || b.mb - a.mb || a.pid - b.pid);
}

const isJob = (l: PcLane) => !["claude", "codex", "dispatch-opus", "dispatch-codex", "antigravity"].includes(l.kind);
/** Why a key is off, in words for its tooltip; null when it can be pressed. */
export function whyNot(l: PcLane, action: LaneAction, door: LaneDoor): string | null {
  if (l.coord) return "A coordinator: protected";
  if (l.blocked) return "Protected: the Helper or a coordinator runs under it";
  if (door === "basic") {
    if (action !== "stop") return "Pause and Wake need full control";
    return isJob(l) || l.status === "idle" ? null : "Working: stop it from its chat";
  }
  if (action === "pause" && l.status === "paused") return "Already paused";
  if (action === "wake" && l.status !== "paused") return "Not paused";
  return null;
}

export type Said = { ok: boolean; words: string };
type Ask = typeof fetch;
const NAMED: Record<LaneAction, string> = { stop: "Stopped", pause: "Paused", wake: "Woken" };
const auth = (key: string) => ({ authorization: `Bearer ${key}` });

async function getJson(ask: Ask, path: string, headers?: Record<string, string>): Promise<{ status: number; body: unknown } | null> {
  try {
    const r = await ask(`${HELPER_ORIGIN}${path}`, { cache: "no-store", redirect: "error", headers, signal: AbortSignal.timeout(20_000) });
    return { status: r.status, body: await r.json().catch(() => null) };
  } catch { return null; }
}

/** What runs now: the full list with the key, else the basic one. The full door is not knocked on without a key. */
export async function readLanes(key: string, ask: Ask = fetch): Promise<LaneRead> {
  let note = NO_KEY_WORDS;
  if (key) {
    const full = await getJson(ask, "/lanes/all-pc", auth(key));
    const lanes = full?.status === 200 ? readAllPc(full.body) : null;
    if (lanes) return { door: "full", lanes: orderLanes(lanes), note: "" };
    /* A web page cannot read the refusal itself (the browser hides it), so no answer means refused when the basic list answers. */
    note = full?.status === 401 ? "The Helper did not accept that coordinator key." : full && full.status !== 403
      ? `Full control is not ready: ${text((full.body as Raw | null)?.error) || `the Helper said ${full.status}`}` : REFUSED_WORDS;
  }
  const basic = await getJson(ask, "/lanes/chats");
  if (!basic) return { door: "off", lanes: [], note: OFF_WORDS };
  const lanes = basic.status === 200 ? readBasic(basic.body) : null;
  return lanes ? { door: "basic", lanes: orderLanes(lanes), note } : { door: "off", lanes: [], note: "This Polio Helper cannot list the PC's lanes. Update it." };
}

async function post(ask: Ask, path: string, body: unknown, key = ""): Promise<{ ok: boolean; body: Raw | null; error: string }> {
  try {
    const r = await ask(`${HELPER_ORIGIN}${path}`, { method: "POST", redirect: "error", headers: { "content-type": "application/json", ...(key ? auth(key) : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) });
    const b = (await r.json().catch(() => null)) as Raw | null;
    return { ok: r.ok && b?.ok === true, body: b, error: text(b?.error) || `the Helper said ${r.status}` };
  } catch { return { ok: false, body: null, error: "the Helper did not answer" }; }
}

/** One lane. Force is never sent: a coordinator is stopped only by name at the command line. */
export async function controlLane(l: PcLane, action: LaneAction, door: LaneDoor, key: string, ask: Ask = fetch): Promise<Said> {
  const no = whyNot(l, action, door);
  if (no) return { ok: false, words: no };
  const r = door === "full"
    ? await post(ask, "/lanes/all-pc/control", { action, pid: l.pid, ...(l.startMs ? { startMs: l.startMs } : {}) }, key)
    : await post(ask, "/lanes/chats/stop", { pid: l.pid });
  return r.ok ? { ok: true, words: `${r.body?.gone === true ? "Already gone" : NAMED[action]}: ${l.name}` } : { ok: false, words: `${l.name}: ${r.error}` };
}

/** Every idle lane at once. At the full door the Helper picks them itself, at that moment. */
export async function stopIdle(lanes: readonly PcLane[], door: LaneDoor, key: string, ask: Ask = fetch): Promise<Said> {
  const pids = lanes.filter((l) => l.idle).map((l) => l.pid);
  if (!pids.length) return { ok: true, words: "No idle lane to stop" };
  const r = door === "full" ? await post(ask, "/lanes/all-pc/control", { action: "stop-idle" }, key) : await post(ask, "/lanes/chats/stop", { pids });
  if (!r.ok) return { ok: false, words: `Stop idle: ${r.error}` };
  const n = num(r.body?.stopped), kept = door === "basic" ? pids.length - n : 0;
  return { ok: true, words: `Stopped ${n} idle ${n === 1 ? "lane" : "lanes"}${kept > 0 ? `, ${kept} kept or already gone` : ""}` };
}
