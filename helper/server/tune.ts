/**
 * 🎛 LIVETUNE: the door from a chat to J's Builder, through the Helper.
 *
 * A chat on this PC cannot reach J's browser. It writes an ask (set / reset / undo / redo / list) into
 * `handovers/tune/asks.json` (`scripts/tune.mjs` does it). The Builder, while a sandbox is in view, reads the asks it
 * has not done yet (GET /lanes/tune?after=<id>), does them through its registry (clamped, logged with the chat's
 * name, undoable by J) and posts what happened (POST /lanes/tune → `handovers/tune/state.json`), which the chat reads.
 *
 * The Helper only carries the two small files: it changes no setting itself.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type TuneAsk = { id: number; at: number; who: string; op: "set" | "reset" | "resetAll" | "undo" | "redo" | "list"; key?: string; value?: number | boolean | string };
const OPS = ["set", "reset", "resetAll", "undo", "redo", "list"];
const MOST_ASKS = 200;
const MOST_STATE = 400_000;

export const tuneDirFor = (lanesFile: string) => join(lanesFile, "..", "tune");

function readJson(file: string): unknown {
  try { return JSON.parse(readFileSync(file, "utf8")) as unknown; } catch { return null; }
}

/** The asks kept (never throws; a malformed file reads as none). */
export function readTuneAsks(dir: string): TuneAsk[] {
  const j = readJson(join(dir, "asks.json")) as { asks?: unknown } | null;
  if (!j || !Array.isArray(j.asks)) return [];
  return (j.asks as TuneAsk[]).filter((a) => a && Number.isFinite(a.id) && OPS.includes(a.op) && typeof a.who === "string");
}

/** GET /lanes/tune?after=<id>: the asks newer than `after`, oldest first, and the newest id there is. */
export function tuneAsksAfter(dir: string, after: number) {
  const asks = readTuneAsks(dir);
  const last = asks.reduce((m, a) => Math.max(m, a.id), 0);
  return { ok: true as const, last, asks: asks.filter((a) => a.id > (Number.isFinite(after) ? after : 0)).sort((a, b) => a.id - b.id) };
}

/** A chat's ask added to the file (used by scripts/tune.mjs through the same code, and by tests). Hands back its id. */
export function addTuneAsk(dir: string, ask: Omit<TuneAsk, "id" | "at">, now = Date.now()): TuneAsk {
  const asks = readTuneAsks(dir);
  const id = asks.reduce((m, a) => Math.max(m, a.id), 0) + 1;
  const row: TuneAsk = { id, at: now, who: String(ask.who || "chat").slice(0, 40), op: ask.op, ...(ask.key !== undefined ? { key: String(ask.key).slice(0, 80) } : {}), ...(ask.value !== undefined ? { value: ask.value } : {}) };
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "asks.json"), JSON.stringify({ asks: [...asks, row].slice(-MOST_ASKS) }, null, 1));
  return row;
}

/** POST /lanes/tune: what the Builder did ({ done, results, settings, changed, log, scope }), kept for the chats to read. */
export function tuneReply(dir: string, b: unknown, now = Date.now()): { ok: true } | { ok: false; status: number; error: string } {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, status: 400, error: "the Builder's tune state is one object" };
  const o = b as Record<string, unknown>;
  if (!Number.isFinite(o.done)) return { ok: false, status: 400, error: "done (the last ask's id) is a number" };
  const was = (readJson(join(dir, "state.json")) ?? {}) as { results?: Record<string, unknown> };
  const results = { ...(was.results && typeof was.results === "object" ? was.results : {}), ...(o.results && typeof o.results === "object" && !Array.isArray(o.results) ? (o.results as Record<string, unknown>) : {}) };
  const keys = Object.keys(results).map(Number).filter(Number.isFinite).sort((a, b2) => a - b2);
  for (const k of keys.slice(0, Math.max(0, keys.length - 50))) delete results[String(k)];
  const text = JSON.stringify({ at: now, done: o.done, scope: typeof o.scope === "string" ? o.scope : null, results, changed: Array.isArray(o.changed) ? o.changed : [], log: Array.isArray(o.log) ? o.log.slice(-50) : [], settings: Array.isArray(o.settings) ? o.settings : [] }, null, 1);
  if (text.length > MOST_STATE) return { ok: false, status: 413, error: "the tune state is too big" };
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "state.json"), text);
  return { ok: true };
}
