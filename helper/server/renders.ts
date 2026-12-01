/**
 * 🎬 LIVE RENDERS (J, 1 Dec: "can you make the render live viewable and happening through the helper visually into my
 * builder workspace?"): the newest frame or viewport preview each modelling chat's Blender job writes, for the
 * Builder's "Live renders" tile (GET /lanes/renders, GET /lanes/renders/<LANE>.png).
 *
 * The convention a modelling job follows (kit-modelling-lane): while it runs it keeps two files in
 * `<Pleo>/agents/running/render/<LANE>/`:
 *   latest.png     the newest frame or viewport preview (overwritten, never a series)
 *   progress.json  { "what": "spider web spin, 8 takes", "frame": 12, "frames": 48, "startedAt": "<iso>" }
 * A folder whose progress.json or picture changed in the last RUNNING_MS is running; `"done": true` ends it at once.
 * The PC-wide heavy lock (`agents/heavy.lock`, and `heavy-<k>.lock` for J's extra slots) names what its holder is
 * making when progress.json does not.
 *
 * What leaves this PC: the lane's code word, the plain words of `what`, numbers and times. Never a path or a key.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/** A job whose files have not changed for this long is not running any more. */
export const RUNNING_MS = 2 * 60_000;
/** At most this many jobs are listed. */
export const RENDERS_MAX = 8;
/** A picture larger than this is not served. */
export const PICTURE_MAX = 8 << 20;
/** A lane folder name: the chat's code word. */
export const LANE_RE = /^[A-Za-z0-9_-]{1,40}$/;

export type RenderRow = {
  lane: string; what: string; frame: number | null; frames: number | null;
  /** Minutes since the job started (from progress.json, else the heavy lock, else the folder's first file). */
  minutes: number;
  /** When the picture last changed (ms), or null with no picture yet: the Builder refetches the picture when it moves. */
  v: number | null;
  /** When anything in the folder last changed (ms). */
  updated: number;
};
export type RendersRead = { ok: true; now: number; renders: RenderRow[] };

export const renderDirFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "running", "render");
export const heavyLockFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "heavy.lock");

const KEY_SHAPED = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|vc[pk]_[A-Za-z0-9]{20,}|Bearer\s+\S{10,})/g;
/** Plain words: one line, no paths (anything with a drive or slash is dropped), no keys. */
export const plainWords = (v: unknown, max = 120): string => {
  if (typeof v !== "string") return "";
  const s = v.replace(/[\u0000-\u001f]/g, " ").replace(KEY_SHAPED, "•••").trim();
  const out = s.split(/\s+/).filter((w) => !/[\\/]|^[A-Za-z]:/.test(w)).join(" ");
  return out.slice(0, max);
};
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), 1_000_000) : null);
const timeOf = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? Date.parse(v) : typeof v === "number" && Number.isFinite(v) ? v : null);
const json = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return null; } };
const mtime = (file: string) => { try { return statSync(file).mtimeMs; } catch { return null; } };

/** Every heavy-lock slot's holder (slot 1 `heavy.lock`, slot k `heavy-<k>.lock`): lane → { what, since }. */
export function lockHolders(lockFile: string | null): Map<string, { what: string; since: number | null }> {
  const out = new Map<string, { what: string; since: number | null }>();
  if (!lockFile) return out;
  const slots = [lockFile];
  try { for (const n of readdirSync(dirname(lockFile))) if (/^heavy-\d{1,2}\.lock$/.test(n)) slots.push(join(dirname(lockFile), n)); } catch { /* no folder */ }
  for (const l of slots.map(json)) {
    if (!l || typeof l !== "object") continue;
    const r = l as Record<string, unknown>;
    if (typeof r.lane === "string" && LANE_RE.test(r.lane)) out.set(r.lane.toUpperCase(), { what: plainWords(r.what), since: timeOf(r.since) });
  }
  return out;
}

/** Every running job, newest change first. A missing folder is an empty list. */
export function readRenders(dir: string, now = Date.now(), lockFile: string | null = null): RendersRead {
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => LANE_RE.test(n)); } catch { return { ok: true, now, renders: [] }; }
  const locks = lockHolders(lockFile);
  const rows: RenderRow[] = [];
  for (const lane of names) {
    const at = join(dir, lane);
    const pic = join(at, "latest.png"), prog = join(at, "progress.json");
    const v = mtime(pic), pm = mtime(prog);
    const updated = Math.max(v ?? 0, pm ?? 0);
    if (!updated || now - updated > RUNNING_MS) continue;
    const p = (json(prog) ?? {}) as Record<string, unknown>;
    if (p.done === true) continue;
    const lock = locks.get(lane.toUpperCase());
    const started = timeOf(p.startedAt) ?? lock?.since ?? Math.min(v ?? updated, pm ?? updated);
    const frames = count(p.frames), frame = count(p.frame);
    rows.push({
      lane: lane.toUpperCase(), what: plainWords(p.what) || lock?.what || "", frame, frames: frames || null,
      minutes: Math.max(0, Math.floor((now - started) / 60_000)), v: v === null ? null : Math.round(v), updated: Math.round(updated),
    });
  }
  rows.sort((a, b) => b.updated - a.updated);
  return { ok: true, now, renders: rows.slice(0, RENDERS_MAX) };
}

/** The picture a running lane may show, or null (unknown lane, nothing there, too big, or not running). */
export function renderPictureAt(dir: string, lane: string, now = Date.now()): { file: string; size: number } | null {
  if (!LANE_RE.test(lane)) return null;
  let real: string | undefined;
  try { real = readdirSync(dir).find((n) => n.toUpperCase() === lane.toUpperCase() && LANE_RE.test(n)); } catch { return null; }
  if (!real) return null;
  const file = join(dir, real, "latest.png");
  if (!existsSync(file)) return null;
  try {
    const s = statSync(file);
    // running = the picture or progress.json changed lately (a slow frame keeps its last picture while progress ticks)
    const last = Math.max(s.mtimeMs, mtime(join(dir, real, "progress.json")) ?? 0);
    if (!s.isFile() || s.size > PICTURE_MAX || now - last > RUNNING_MS) return null;
    return { file, size: s.size };
  } catch { return null; }
}
