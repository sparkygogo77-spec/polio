/**
 * 🎚️ CHATS (J, 22 Nov): the chat limit, `chatSlots` in Pleo's `agents/limits.json`, read and set from the Builder.
 *
 * The file sits beside `handovers/` (the folder `lanes.json` is in), so the Helper finds it from the lanes file it
 * already knows. GET /limits answers `{ok, chatSlots, min, max}`; POST /limits takes `{chatSlots: n}` (a whole number,
 * MIN to MAX) and changes that one key: every other key (heavySlots, testLevel, …) is kept as it was, `updated` and
 * `by` say when and that it was J's slider, and the file is written to a temp name and renamed, so a reader never
 * catches it half written.
 *
 * 🎚 USAGELIVE (J, 11 Dec: "if i lower the setting to 2 … the 1st one that finishes should wait again until the one of 2
 * slots frees up, make this the slider in my c panel", "its the browser runs"): `browserSlots` the same way, 1 to 4, and
 * the line itself: who runs a test browser now and who waits, read from agents/browser-queue (shared/pw-args.mjs writes it).
 */
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const CHAT_SLOTS_MIN = 1;
/** 💬 QHUB4 (J, 29 Nov: "since 5 is the max make that the max allowed on the slide bar"): a saved value above it reads as it. */
export const CHAT_SLOTS_MAX = 5;
/** What `chatSlots` is while the file has none. */
export const CHAT_SLOTS_DEFAULT = 5;
export const SLIDER_BY = "J, Builder slider";

export const BROWSER_SLOTS_MIN = 1;
export const BROWSER_SLOTS_MAX = 4;
/** What shared/pw-args.mjs runs while the file has no (or a broken) `browserSlots`. */
export const BROWSER_SLOTS_DEFAULT = 1;

export type BrowserRun = { lane: string; what: string; forMin: number };
export type BrowserLine = { slots: number; min: number; max: number; running: BrowserRun[]; waiting: BrowserRun[] };
export type LimitsResult = { ok: true; chatSlots: number; min: number; max: number; browser: BrowserLine } | { ok: false; status: number; error: string };

/** `<Pleo>/agents/limits.json`, from `<Pleo>/handovers/lanes.json`. */
export const limitsFileFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "limits.json");

/** Only the numeric values used by the Builder's chat size controls. */
export function readUsageLimits(lanesFile: string) {
  const raw = readRaw(join(dirname(limitsFileFor(lanesFile)), "usage-limits.json"));
  if (!raw) return { ok: false, error: "usage limits are unreadable" };
  const values: Record<string, number> = {};
  for (const key of ["warnTokens", "handoverTokens", "coordinatorWarnTokens", "coordinatorHandoverTokens", "baselineTokens"]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) values[key] = value;
  }
  return { ok: true, ...values };
}

function readRaw(file: string): Record<string, unknown> | null {
  if (!existsSync(file)) return {};
  try {
    const v = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch { return null; }
}

const slotsOf = (raw: Record<string, unknown>) => {
  const n = raw.chatSlots;
  return typeof n === "number" && Number.isInteger(n) && n >= CHAT_SLOTS_MIN ? Math.min(n, CHAT_SLOTS_MAX) : CHAT_SLOTS_DEFAULT;
};
const browserSlotsOf = (raw: Record<string, unknown>) => {
  const n = Math.round(Number(raw.browserSlots));
  return n >= BROWSER_SLOTS_MIN && n <= BROWSER_SLOTS_MAX ? n : BROWSER_SLOTS_DEFAULT;
};

const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } };
const word = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");

/** The tickets in agents/browser-queue, oldest first: one with `since` runs, one without waits. A dead test's ticket is not shown. */
export function readBrowserLine(file: string, slots: number, now = Date.now()): BrowserLine {
  const line: BrowserLine = { slots, min: BROWSER_SLOTS_MIN, max: BROWSER_SLOTS_MAX, running: [], waiting: [] };
  const dir = join(dirname(file), "browser-queue");
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => /^\d+-\d+\.json$/.test(n)).sort(); } catch { return line; }
  for (const n of names) {
    if (!alive(Number(n.split("-")[1]!.replace(".json", "")))) continue;
    let t: { lane?: unknown; what?: unknown; since?: unknown; joined?: unknown };
    try { t = JSON.parse(readFileSync(join(dir, n), "utf8")) as typeof t; } catch { continue; }
    const runs = typeof t.since === "number";
    const from = runs ? (t.since as number) : typeof t.joined === "number" ? t.joined : now;
    (runs ? line.running : line.waiting).push({ lane: word(t.lane, 40) || "A TEST", what: word(t.what, 120), forMin: Math.max(0, Math.floor((now - from) / 60_000)) });
  }
  return line;
}

const ok = (file: string, raw: Record<string, unknown>): LimitsResult => ({ ok: true, chatSlots: slotsOf(raw), min: CHAT_SLOTS_MIN, max: CHAT_SLOTS_MAX, browser: readBrowserLine(file, browserSlotsOf(raw)) });

export function readLimits(file: string): LimitsResult {
  const raw = readRaw(file);
  if (!raw) return { ok: false, status: 500, error: "limits.json isn't readable JSON" };
  return ok(file, raw);
}

/** One key a call: `{chatSlots: n}` or `{browserSlots: n}`. */
export function setLimit(file: string, body: unknown, now = new Date()): LimitsResult {
  const b = (body ?? {}) as { chatSlots?: unknown; browserSlots?: unknown };
  const key = b.browserSlots !== undefined && b.chatSlots === undefined ? "browserSlots" : "chatSlots";
  const [min, max] = key === "browserSlots" ? [BROWSER_SLOTS_MIN, BROWSER_SLOTS_MAX] : [CHAT_SLOTS_MIN, CHAT_SLOTS_MAX];
  const n = b[key];
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    return { ok: false, status: 400, error: `${key} must be a whole number from ${min} to ${max}` };
  }
  const raw = readRaw(file);
  if (!raw) return { ok: false, status: 500, error: "limits.json isn't readable JSON: not changed" };
  const next = { ...raw, [key]: n, updated: now.toISOString().slice(0, 10), by: SLIDER_BY };
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(next, null, 1) + "\n");
    renameSync(tmp, file);
  } catch (e) { return { ok: false, status: 500, error: `limits.json not written: ${(e as Error).message}` }; }
  return ok(file, next);
}
