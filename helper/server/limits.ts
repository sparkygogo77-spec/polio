/**
 * 🎚️ CHATS (J, 22 Nov): the chat limit, `chatSlots` in Pleo's `agents/limits.json`, read and set from the Builder.
 *
 * The file sits beside `handovers/` (the folder `lanes.json` is in), so the Helper finds it from the lanes file it
 * already knows. GET /limits answers `{ok, chatSlots, min, max}`; POST /limits takes `{chatSlots: n}` (a whole number,
 * MIN to MAX) and changes that one key: every other key (heavySlots, testLevel, …) is kept as it was, `updated` and
 * `by` say when and that it was J's slider, and the file is written to a temp name and renamed, so a reader never
 * catches it half written.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const CHAT_SLOTS_MIN = 1;
/** 🚨 STUCK (J, 28 Nov: "if 5 is the limit make it so no need to be able to drag past"): the app runs 5 chats at once. */
export const CHAT_SLOTS_MAX = 5;
/** What `chatSlots` is while the file has none. */
export const CHAT_SLOTS_DEFAULT = 5;
export const SLIDER_BY = "J, Builder slider";

export type LimitsResult = { ok: true; chatSlots: number; min: number; max: number } | { ok: false; status: number; error: string };

/** `<Pleo>/agents/limits.json`, from `<Pleo>/handovers/lanes.json`. */
export const limitsFileFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "limits.json");

function readRaw(file: string): Record<string, unknown> | null {
  if (!existsSync(file)) return {};
  try {
    const v = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch { return null; }
}

const slotsOf = (raw: Record<string, unknown>) => {
  const n = raw.chatSlots;
  return typeof n === "number" && Number.isInteger(n) && n >= CHAT_SLOTS_MIN ? Math.min(n, CHAT_SLOTS_MAX) : CHAT_SLOTS_DEFAULT; // a file saying more reads as 5
};
const ok = (chatSlots: number): LimitsResult => ({ ok: true, chatSlots, min: CHAT_SLOTS_MIN, max: CHAT_SLOTS_MAX });

export function readLimits(file: string): LimitsResult {
  const raw = readRaw(file);
  if (!raw) return { ok: false, status: 500, error: "limits.json isn't readable JSON" };
  return ok(slotsOf(raw));
}

export function setChatSlots(file: string, body: unknown, now = new Date()): LimitsResult {
  const n = (body as { chatSlots?: unknown } | null)?.chatSlots;
  if (typeof n !== "number" || !Number.isInteger(n) || n < CHAT_SLOTS_MIN || n > CHAT_SLOTS_MAX) {
    return { ok: false, status: 400, error: `chatSlots must be a whole number from ${CHAT_SLOTS_MIN} to ${CHAT_SLOTS_MAX}` };
  }
  const raw = readRaw(file);
  if (!raw) return { ok: false, status: 500, error: "limits.json isn't readable JSON: not changed" };
  const next = { ...raw, chatSlots: n, updated: now.toISOString().slice(0, 10), by: SLIDER_BY };
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(next, null, 1) + "\n");
    renameSync(tmp, file);
  } catch (e) { return { ok: false, status: 500, error: `limits.json not written: ${(e as Error).message}` }; }
  return ok(n);
}
