/**
 * 💬 COORDCHAT (J, 11 Dec 2026: "if possible can you indicate somehow if my notesare read live by the coordinator in my
 * coordinator panel notes and coordinator chat"): where each of J's sent notes is, for the Builder, riding on
 * GET /lanes/tokens as `notes`.
 *
 * - sent: its row is in handovers/console-presses.json;
 * - read: that row has `readAt`, which the coordinator's turn writes;
 * - taken: a lane's brief (handovers/open/<lane>-brief.md) quotes the note by its time, or the row names its lane
 *   (`routedTo`). The briefs are read, never written.
 *
 * Only times and chats' code words leave the PC, never the words of a note. Both files are read again only when changed.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface NoteRead { at: string; readAt?: string; took: string[] }

/** How long a sent note is followed. */
export const NOTES_KEEP_MS = 3 * 24 * 3600_000;
const KINDS = new Set(["say", "note", "markup", "new-chat"]);
const AT = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g;

/** A row's `routedTo` as a code word ("GODZILLA3 local_cc0815ee" → "GODZILLA3"). */
const codeOf = (v: unknown) => (typeof v === "string" ? v.trim().match(/^[A-Z][A-Z0-9-]{1,23}\b/)?.[0] ?? "" : "");

/** The notes of these press rows, oldest first, each with the code words of the briefs that quote its time. */
export function notesOf(rows: readonly unknown[], briefs: ReadonlyMap<string, ReadonlySet<string>>, now: number): NoteRead[] {
  const out: NoteRead[] = [];
  for (const x of rows) {
    const r = (x ?? {}) as Record<string, unknown>;
    if (typeof r.at !== "string" || !KINDS.has(String(r.kind)) || !(now - Date.parse(r.at) < NOTES_KEEP_MS)) continue;
    const took = new Set<string>();
    for (const [code, times] of briefs) if (times.has(r.at)) took.add(code);
    const routed = codeOf(r.routedTo);
    if (routed) took.add(routed);
    out.push({ at: r.at, ...(typeof r.readAt === "string" && r.readAt ? { readAt: r.readAt } : {}), took: [...took].sort() });
  }
  return out;
}

let presses: { file: string; mtime: number; rows: unknown[] } | null = null;
const briefTimes = new Map<string, { mtime: number; times: Set<string> }>();

/** Every followed note under `pleo`; a file that is missing or half written leaves the last good read. */
export function readNotes(pleo: string, now = Date.now()): NoteRead[] {
  const file = join(pleo, "handovers", "console-presses.json");
  try {
    const mtime = statSync(file).mtimeMs;
    if (!presses || presses.file !== file || presses.mtime !== mtime) {
      const v = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as unknown;
      if (Array.isArray(v)) presses = { file, mtime, rows: v };
    }
  } catch { /* the last good read stands */ }
  if (!presses || presses.file !== file) return [];
  const open = join(pleo, "handovers", "open"), briefs = new Map<string, Set<string>>();
  let names: string[] = [];
  try { names = readdirSync(open); } catch { /* no briefs: nothing taken yet */ }
  for (const n of names) {
    if (!n.endsWith("-brief.md")) continue;
    const at = join(open, n);
    try {
      const mtime = statSync(at).mtimeMs;
      if (now - mtime > NOTES_KEEP_MS) continue;
      let kept = briefTimes.get(at);
      if (!kept || kept.mtime !== mtime) { kept = { mtime, times: new Set(readFileSync(at, "utf8").match(AT) ?? []) }; briefTimes.set(at, kept); }
      if (kept.times.size) briefs.set(n.slice(0, -"-brief.md".length).toUpperCase(), kept.times);
    } catch { /* taken away meanwhile */ }
  }
  return notesOf(presses.rows, briefs, now);
}
