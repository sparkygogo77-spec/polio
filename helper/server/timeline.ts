/**
 * 🎛 STUDIO, the live timeline (J, 10 Dec: "i need to see Why an gent is debugging my browser live form the builder, im too
 * in the dark and need a live pane option that gives me every new anything from the builder in sequential timeline feed
 * order in the coordinator part of the panel, i need to see every command ran by every chat shown there dynamically").
 *
 * Every chat's steps are already written by the Pleo hooks (agents/hooks/echo.mjs) to `handovers/logs/<chat id>.json`:
 * `{ id, messages: [{at, text}], log: [{at, text, kind}] }`, kind run (a command's own description: why it runs), edit,
 * chat, browser (the browser pane, Chrome or the screen: what was opened or done there). GET /lanes/timeline merges them
 * into one list, oldest first, for the C-Panel's Live pane; `?after=<ms>` gives only what is newer.
 *
 * What leaves this PC: chat ids, times, kinds and the lines as the hooks wrote them (file names, never folders), with
 * key-shaped text blanked. Only files changed in the last WINDOW_MS are read, and each is cached by its change time.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

export const TIMELINE_WINDOW_MS = 6 * 60 * 60_000;
export const TIMELINE_MAX = 400;
const ID_RE = /^[A-Za-z0-9_-]{1,80}\.json$/;
const KINDS = new Set(["run", "edit", "chat", "browser", "say"]);
const KEY_SHAPED = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|vc[pk]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}|Bearer\s+\S{10,})/g;

export type TimelineEntry = { at: number; chat: string; kind: string; text: string };
export type TimelineRead = { ok: true; now: number; entries: TimelineEntry[] };

export const logsDirFor = (lanesFile: string) => join(dirname(lanesFile), "logs");

const clean = (v: unknown) => String(v).replace(/[\u0000-\u001f]/g, " ").replace(KEY_SHAPED, "•••").trim().slice(0, 240);
const cache = new Map<string, { mtime: number; entries: TimelineEntry[] }>();

function entriesOf(file: string, mtime: number): TimelineEntry[] {
  const hit = cache.get(file);
  if (hit && hit.mtime === mtime) return hit.entries;
  let j: { id?: unknown; messages?: unknown; log?: unknown } = {};
  try { j = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return hit?.entries ?? []; }
  const chat = typeof j.id === "string" ? j.id.slice(0, 80) : "";
  const out: TimelineEntry[] = [];
  const add = (x: unknown, kind: string | null) => {
    if (!x || typeof x !== "object") return;
    const r = x as { at?: unknown; text?: unknown; kind?: unknown };
    const at = typeof r.at === "string" ? Date.parse(r.at) : typeof r.at === "number" ? r.at : NaN;
    const k = kind ?? (typeof r.kind === "string" && KINDS.has(r.kind) ? r.kind : "run");
    if (!Number.isFinite(at) || typeof r.text !== "string" || !r.text.trim()) return;
    out.push({ at, chat, kind: k, text: clean(r.text) });
  };
  for (const x of Array.isArray(j.log) ? j.log : []) add(x, null);
  for (const x of Array.isArray(j.messages) ? j.messages : []) add(x, "say");
  cache.set(file, { mtime, entries: out });
  return out;
}

/** Every chat's steps newer than `after` (and inside the window), oldest first, at most TIMELINE_MAX (the newest). */
export function readTimeline(dir: string, after = 0, now = Date.now()): TimelineRead {
  const from = Math.max(after, now - TIMELINE_WINDOW_MS);
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => ID_RE.test(n)); } catch { return { ok: true, now, entries: [] }; }
  const all: TimelineEntry[] = [];
  for (const n of names) {
    const file = join(dir, n);
    let m = 0;
    try { m = statSync(file).mtimeMs; } catch { continue; }
    if (m <= from) continue;
    for (const e of entriesOf(file, m)) if (e.at > from) all.push(e);
  }
  all.sort((a, b) => a.at - b.at || a.chat.localeCompare(b.chat));
  return { ok: true, now, entries: all.slice(-TIMELINE_MAX) };
}
