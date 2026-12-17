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
 * Only times, chats' code words and the chats' own "You get" lines (no paths) leave the PC, never the words of a note. Both files are read again only when changed.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** 📝 NOTEANSWER (J, 12 Dec: "hook in a finalizing line or two from the chat that the note was delegated to … so i can see what
 *  my note led to"): what a chat that took the note made, in its own "You get" line: `live` once merged, `built` while the
 *  merge waits, `doc` when it left a written page and no code. */
export interface NoteLed { code: string; words: string; state: "live" | "built" | "doc"; at?: string; doc?: string; pr?: number }
export interface NoteRead { at: string; readAt?: string; took: string[]; led?: NoteLed[] }

/** How long a sent note is followed. */
export const NOTES_KEEP_MS = 3 * 24 * 3600_000;
const KINDS = new Set(["say", "note", "markup", "markup-model", "new-chat"]);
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

const LED_MAX = 300;
/** A chat's closing words fit to show: one line, no markdown, no path on this PC. */
export function ledWords(text: string): string {
  const t = text.replace(/[A-Za-z]:[\\/][^\s"'`)]+/g, "a file").replace(/[*`#]+/g, "").replace(/\s+/g, " ").trim();
  return t.length <= LED_MAX ? t : `${t.slice(0, LED_MAX).replace(/\s+\S*$/, "")} …`;
}
/** The "You get" line of a handover, or "". */
export const youGetOf = (md: string): string => ledWords(/(?:^|\n)[\s>*#-]*You get\b[*\s:·-]*([^\n]+)/i.exec(md)?.[1] ?? "");

const requests = { dir: "", mtime: 0, asked: 0, files: new Map<string, { mtime: number; code: string; led: NoteLed }>() };
/** The newest merge request of each code word. */
function requestsOf(pleo: string): Map<string, NoteLed> {
  const dir = join(pleo, "handovers", "merge-requests");
  try {
    const mtime = statSync(dir).mtimeMs;
    if (requests.dir !== dir) { requests.dir = dir; requests.mtime = 0; requests.files.clear(); }
    if (requests.mtime !== mtime || Date.now() - requests.asked > 20_000) { // a "merged" stamp written in place does not touch the folder's time
      requests.asked = Date.now();
      const names = readdirSync(dir).filter((n) => n.endsWith(".json"));
      for (const n of names) {
        const at = join(dir, n);
        try {
          const m = statSync(at).mtimeMs;
          if (requests.files.get(n)?.mtime === m) continue;
          const j = JSON.parse(readFileSync(at, "utf8").replace(/^\uFEFF/, "")) as Record<string, unknown>;
          const words = ledWords(String(j.youGet ?? "")), pr = Number(j.merges ?? j.pr);
          if (typeof j.code !== "string" || !words) continue;
          requests.files.set(n, { mtime: m, code: j.code.toUpperCase(), led: { code: j.code.toUpperCase(), words, state: j.merged ? "live" : "built", at: String(j.merged || j.at || ""), ...(Number.isInteger(pr) && pr > 0 ? { pr } : {}) } });
        } catch { /* half written: the next read has it */ }
      }
      for (const n of requests.files.keys()) if (!names.includes(n)) requests.files.delete(n);
      requests.mtime = mtime;
    }
  } catch { /* none yet */ }
  const out = new Map<string, NoteLed>();
  for (const { code, led } of requests.files.values()) { const was = out.get(code); if (!was || (led.at ?? "") > (was.at ?? "")) out.set(code, led); }
  return out;
}
const pages = new Map<string, { mtime: number; words: string }>();
function pageOf(pleo: string, code: string): { words: string; doc: string; at: string } | null {
  if (!/^[A-Z0-9-]{2,24}$/.test(code)) return null;
  const doc = `${code.toLowerCase()}.md`, at = join(pleo, "handovers", "open", doc);
  try {
    const mtime = statSync(at).mtimeMs;
    let kept = pages.get(at);
    if (!kept || kept.mtime !== mtime) { kept = { mtime, words: youGetOf(readFileSync(at, "utf8")) }; pages.set(at, kept); }
    return { words: kept.words, doc, at: new Date(mtime).toISOString() };
  } catch { return null; }
}
/** Each note with what its chats made after it was sent (a code word used before for another job says nothing here). */
export function withLed(notes: readonly NoteRead[], pleo: string): NoteRead[] {
  if (!notes.some((n) => n.took.length)) return [...notes];
  const asked = requestsOf(pleo);
  return notes.map((n) => {
    const led = n.took.flatMap((code): NoteLed[] => {
      const r = asked.get(code.toUpperCase()), p = pageOf(pleo, code.toUpperCase());
      const doc = p && p.at > n.at ? { doc: p.doc } : {};
      if (r && (r.at ?? "") > n.at) return [{ ...r, ...doc }];
      return p && p.at > n.at && p.words ? [{ code, words: p.words, state: "doc", at: p.at, doc: p.doc }] : [];
    });
    return led.length ? { ...n, led } : n;
  });
}

/**
 * ⭐ RATEPANEL (J, 16 Dec 2026: "return to me every note you read number, with your response to it … if you have an image
 * of it put it under the hover of the note so i know that its completed"): the coordinator's answer to each note, from
 * handovers/note-answers.json. `picture` is a path under handovers/ (for GET /lanes/file/), never one outside it.
 */
export interface NoteAnswer { n: number; at: string; kind: string; target?: string; option?: string; words: string; chats: string[]; picture?: string; done: boolean }

/** A picture path a chat wrote ("handovers/open/x.webp", "open/x.webp", a full path into handovers) → "open/x.webp", or "". */
export function answerPicture(v: unknown): string {
  if (typeof v !== "string" || !v.trim()) return "";
  let p = v.trim().replace(/\\/g, "/");
  const i = p.toLowerCase().lastIndexOf("/handovers/");
  if (i >= 0) p = p.slice(i + "/handovers/".length);
  else p = p.replace(/^\.?\/?handovers\//i, "");
  if (/^[a-z]:|^\/|(^|\/)\.\.?(\/|$)/i.test(p) || !/\.(webp|png|jpe?g|gif)$/i.test(p)) return "";
  return p;
}

/** The answers of a note-answers.json body, numbered, oldest first; rows that are not answers are left out. */
export function answersOf(raw: unknown): NoteAnswer[] {
  const rows = Array.isArray((raw as { notes?: unknown })?.notes) ? (raw as { notes: unknown[] }).notes : [];
  const out: NoteAnswer[] = [];
  for (const x of rows) {
    const r = (x ?? {}) as Record<string, unknown>;
    const n = Number(r.n);
    if (!Number.isInteger(n) || n < 1 || typeof r.at !== "string") continue;
    const words = typeof r.answer === "string" ? ledWords(r.answer) : "";
    const picture = answerPicture(r.picture);
    out.push({
      n, at: r.at, kind: String(r.kind ?? "note"), words, done: r.done === true,
      chats: Array.isArray(r.chats) ? r.chats.filter((c): c is string => typeof c === "string").slice(0, 8) : [],
      ...(typeof r.target === "string" && !r.target.startsWith("local_") ? { target: r.target } : {}),
      ...(typeof r.option === "string" && r.option ? { option: r.option } : {}),
      ...(picture ? { picture } : {}),
    });
  }
  return out.sort((a, b) => a.n - b.n);
}

let answers: { file: string; mtime: number; list: NoteAnswer[] } | null = null;
/** Every answer under `pleo`; a missing or half-written file leaves the last good read. */
export function readAnswers(pleo: string): NoteAnswer[] {
  const file = join(pleo, "handovers", "note-answers.json");
  try {
    const mtime = statSync(file).mtimeMs;
    if (!answers || answers.file !== file || answers.mtime !== mtime) answers = { file, mtime, list: answersOf(JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""))) };
  } catch { /* none yet, or half written */ }
  return answers?.file === file ? answers.list : [];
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
  return withLed(notesOf(presses.rows, briefs, now), pleo);
}
