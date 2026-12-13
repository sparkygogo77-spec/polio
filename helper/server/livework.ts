/**
 * 👾 LIVEWORK (J, 28 Nov: "so i can see what im physically waiting on in the work space"): what each chat is changing
 * right now, for the Builder's live cursors (GET /lanes/live).
 *
 * Pleo's PostToolUse hook (`agents/hooks/livework.mjs`, outside this repo) appends one line per change a chat makes to
 * `<Pleo>/agents/running/livework.jsonl`. This reads its tail and hands the Builder the last few changes of the last
 * half hour, each field as plain words or a number: the chat's id, what kind of change, the file from its checkout's
 * root, the checkout's name, the first lines of new text, lines in and out. Never a drive path, a command or a key.
 */
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/** Changes older than this are not live any more. */
export const LIVE_MS = 30 * 60_000;
/** At most this many changes go to the Builder. */
export const LIVE_MAX = 80;
/** Only the file's last bytes are read (the hook keeps it under 256 KB). */
const TAIL_BYTES = 128 * 1024;

export type LiveKind = "edit" | "write" | "run";
export type LiveEvent = { at: string; chat: string; kind: LiveKind; file: string; folder: string; add: string; lines: number; gone: number };
export type LiveRead = { ok: true; now: number; events: LiveEvent[]; asks?: AskPart[] };

export const liveFileFor = (lanesFile: string) => join(dirname(dirname(lanesFile)), "agents", "running", "livework.jsonl");

export const KEY_SHAPED = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|vc[pk]_[A-Za-z0-9]{20,}|Bearer\s+\S{10,})/g;
const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").slice(0, max).replace(KEY_SHAPED, "•••") : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), 1_000_000) : 0);
/** A file from a checkout's or Pleo's root: forward slashes, no drive, no climbing out. */
const fileOf = (v: unknown) => {
  const f = words(v, 200).replace(/\\/g, "/");
  return /^[A-Za-z]:|^\/|(^|\/)\.\.(\/|$)/.test(f) ? "" : f;
};

/** One line of the file as the Builder may see it, or null. */
export function eventOf(raw: unknown): LiveEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const at = typeof r.at === "string" && Number.isFinite(Date.parse(r.at)) ? r.at : null;
  const chat = typeof r.chat === "string" && /^local_[A-Za-z0-9-]{4,60}$/.test(r.chat) ? r.chat : null;
  const kind = r.kind === "edit" || r.kind === "write" || r.kind === "run" ? r.kind : null;
  if (!at || !chat || !kind) return null;
  const folder = typeof r.folder === "string" && /^(work-[A-Za-z0-9._-]{1,60})?$/.test(r.folder) ? r.folder : "";
  return { at, chat, kind, file: kind === "run" ? "" : fileOf(r.file), folder, add: words(r.add, 600), lines: num(r.lines), gone: num(r.gone) };
}

function tail(file: string): string {
  let fd: number | null = null;
  try {
    const size = statSync(file).size;
    const from = Math.max(0, size - TAIL_BYTES);
    const buf = Buffer.alloc(size - from);
    fd = openSync(file, "r");
    readSync(fd, buf, 0, buf.length, from);
    const text = buf.toString("utf8");
    return from > 0 ? text.slice(text.indexOf("\n") + 1) : text;
  } catch { return ""; } finally { if (fd !== null) try { closeSync(fd); } catch { /* closed */ } }
}

/** The last changes of the last half hour, oldest first. A missing file is an empty list. */
export function readLive(file: string, now = Date.now(), presses?: string): LiveRead {
  const events: LiveEvent[] = [];
  for (const line of tail(file).split("\n")) {
    if (!line.trim()) continue;
    let j: unknown; try { j = JSON.parse(line); } catch { continue; }
    const e = eventOf(j);
    if (e && now - Date.parse(e.at) <= LIVE_MS) events.push(e);
  }
  return { ok: true, now, events: events.slice(-LIVE_MAX), ...(presses ? { asks: readAsks(presses, now) } : {}) };
}

/* ------------------------------------------------------------ 👾 LIVEWORK 2: what J submitted */

/**
 * J, 28 Nov: "I dont want to see them unless im watching them working on what i submitted to them live". So with the
 * changes go the parts J marked with Mark up in the last three days (`handovers/console-presses.json`, kind "markup"):
 * for each part only what finds it on his screen (its board node id, its data attribute, its owner pane, its name)
 * and the source file the mark names (`[src/…/X.tsx:285]`). No words, pictures or boxes.
 */
export const ASK_MS = 3 * 24 * 60 * 60_000;
export const ASK_MAX = 60;
export type AskPart = { at: string; n: number; nodeId: string; attr: string; owner: string; name: string; file: string };
export const pressesFileFor = (lanesFile: string) => join(dirname(lanesFile), "console-presses.json");

const SOURCE_IN_WORDS = /\[((?:src|helper|mods|tests)\/[A-Za-z0-9_./-]+\.[a-z]{2,4})(?::\d+)?\]/;
/** A data attribute as `data-x` or `data-x=value`, nothing else. */
const attrOf = (v: unknown) => { const a = words(v, 160); return /^data-[a-z0-9-]{1,60}(=[A-Za-z0-9_. -]{0,100})?$/i.test(a) ? a : ""; };
const plain = (v: unknown, n: number) => words(v, n).replace(/\n/g, " ");

export function readAsks(file: string, now = Date.now()): AskPart[] {
  let raw: unknown;
  try { raw = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return []; }
  const list = Array.isArray(raw) ? raw : [];
  const out: AskPart[] = [];
  for (const p of list) {
    if (!p || typeof p !== "object" || (p as { kind?: unknown }).kind !== "markup") continue;
    const at = (p as { at?: unknown }).at;
    if (typeof at !== "string" || !Number.isFinite(Date.parse(at)) || now - Date.parse(at) > ASK_MS) continue;
    const edits = (p as { edits?: unknown }).edits;
    for (const e of Array.isArray(edits) ? edits : []) {
      if (!e || typeof e !== "object") continue;
      const ed = e as { n?: unknown; words?: unknown; targets?: unknown };
      const file = (typeof ed.words === "string" ? SOURCE_IN_WORDS.exec(ed.words)?.[1] : "") ?? "";
      for (const t of Array.isArray(ed.targets) ? ed.targets : []) {
        if (!t || typeof t !== "object") continue;
        const x = t as { nodeId?: unknown; attr?: unknown; owner?: unknown; name?: unknown };
        const o = x.owner && typeof x.owner === "object" ? (x.owner as { attr?: unknown; id?: unknown }) : null;
        const owner = o ? attrOf(`${words(o.attr, 60)}=${words(o.id, 100)}`) : "";
        const part: AskPart = { at, n: typeof ed.n === "number" ? ed.n : 0, nodeId: /^[A-Za-z0-9_-]{1,64}$/.test(words(x.nodeId, 64)) ? words(x.nodeId, 64) : "", attr: attrOf(x.attr), owner, name: plain(x.name, 120), file: fileOf(file) };
        if (part.nodeId || part.attr || part.name) out.push(part);
      }
    }
  }
  return out.slice(-ASK_MAX);
}
