/**
 * 🧾 IDEAS (J, 23 Dec 2026: "thats what I wanted our mcp client to be but some ideas are getting lost i want that to be found
 * out aswell"): every note J sent, and what became of it. Read only: worked out afresh from the files the coordinators
 * already write, so there is no second list to keep in step.
 *
 *   done    an answer says it is finished
 *   open    somebody answered ("queued", "building"), and nothing says it is finished
 *   lost    nobody answered it: `why` says how it slipped (`handed`: it went out in an end-of-lane batch, which moves the
 *           coordinators' "seen up to here" mark past it; `read`: marked read; `new`: neither)
 *
 * A note never leaves this list for being old, read, or handed on. Notes from before answers were kept at all count apart
 * (`before`): nothing can say what became of those. Served at GET /lanes/ideas, `helper/cli/ideas.mjs` and the `ideas.list`
 * tool. The words are J's own, for J's own Builder and chats on this PC; they never ride the Feed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { answerPicture, answersOf, bestAnswers, type NoteAnswer } from "./notesRead.ts";

export type IdeaState = "done" | "open" | "lost";
export interface Idea { at: string; kind: string; words: string; state: IdeaState; why?: "handed" | "read" | "new"; target?: string; picture?: string; answer?: string; n?: number; chats?: string[]; lane?: string }
export interface IdeasAsk { state?: IdeaState; since?: string; limit?: number }
export interface Ideas { ok: true; counts: Record<IdeaState | "all" | "before", number>; shown: number; ideas: Idea[] }

const KINDS = new Set(["say", "note", "markup", "markup-model", "new-chat", "tweak"]);
export const IDEAS_SHOWN = 200, IDEAS_MAX = 1000, WORDS_MAX = 2000;
/** A day (or a time on it) as the notes' own times are written: the only `since` that can be compared with them. */
export const SINCE = /^\d{4}-\d\d-\d\d(T[\d:.]*Z?)?$/;

/** The note whole (never cut to a line), on one line, without paths on this PC. */
export function ideaWords(v: unknown): string {
  const t = (typeof v === "string" ? v : "").replace(/(?<![A-Za-z])(?:file:\/\/\/?)?[A-Za-z]:[\\/][^\s"'`)]+/g, "a file").replace(/\s+/g, " ").trim();
  return t.length <= WORDS_MAX ? t : `${t.slice(0, WORDS_MAX).replace(/\s+\S*$/, "")} …`;
}
/** A star press or a Stop key says itself: neither is an idea. */
const isPress = (words: string) => /^Rated \d+(\.\d+)?\/10\b[^a-z]*$/i.test(words) || /^⏹ Stop\b/.test(words);
/** The first picture J put with it: on the row itself, or on one of its edits. */
function pictureOf(r: Record<string, unknown>): string {
  const edits = (Array.isArray(r.edits) ? r.edits : []).map((e) => (e as { picture?: unknown } | null)?.picture);
  return [r.picture, ...(Array.isArray(r.pictures) ? r.pictures : []), ...edits].map(answerPicture).find(Boolean) ?? "";
}
const text = (v: unknown) => (typeof v === "string" ? v : "");
/** Is this press row one of J's notes, as the ledger lists them (not a star, a Stop key or a button)? */
export const isIdeaRow = (x: unknown): boolean => { const r = (x ?? {}) as Record<string, unknown>; return !!text(r.at) && KINDS.has(text(r.kind)) && !isPress(ideaWords(r.text || r.note)); };

/** Each note that went out in an end-of-lane batch, by its time, with the batch's lane; and how far the mark moved. */
export function handedOf(cursor: unknown): { by: Map<string, string>; upTo: string } {
  const by = new Map<string, string>();
  let upTo = "";
  const batches = (cursor as { batches?: unknown } | null)?.batches;
  for (const x of Array.isArray(batches) ? batches : []) {
    const b = (x ?? {}) as Record<string, unknown>;
    if (text(b.toAt) > upTo) upTo = text(b.toAt);
    /* A batch may have kept only its count. */
    for (const n of Array.isArray(b.notes) ? b.notes : []) { const at = text((n as { at?: unknown } | null)?.at); if (at) by.set(at, text(b.lane)); }
  }
  return { by, upTo };
}

/** The ledger of these press rows, newest first. Pure. */
export function ideasOf(presses: readonly unknown[], answers: readonly NoteAnswer[], cursor: unknown, ask: IdeasAsk = {}): Ideas {
  const said = new Map<string, NoteAnswer>();
  let first = "";
  for (const a of bestAnswers(answers)) { if (a.kind === "verdict") continue; said.set(a.at, a); if (!first || a.at < first) first = a.at; }
  const { by, upTo } = handedOf(cursor), counts = { all: 0, done: 0, open: 0, lost: 0, before: 0 }, ideas: Idea[] = [];
  /* A `since` that is not a day cannot be compared: it would hide every note and read as "nothing lost". */
  const since = typeof ask.since === "string" && SINCE.test(ask.since) ? ask.since : "";
  for (const x of presses) {
    const r = (x ?? {}) as Record<string, unknown>, at = text(r.at);
    if (!at || !KINDS.has(text(r.kind)) || (since && at < since)) continue;
    const words = ideaWords(r.text || r.note), picture = pictureOf(r);
    if (isPress(words)) continue;
    const a = said.get(at);
    if (!a && (!first || at < first)) { counts.all++; counts.before++; continue; }
    const state: IdeaState = a ? (a.done ? "done" : "open") : "lost";
    counts.all++; counts[state]++;
    if (ask.state && ask.state !== state) continue;
    const lane = by.get(at), target = text(r.target);
    ideas.push({
      at, kind: text(r.kind), words: words.replace(/\[picture \d+\]/g, "").trim() ? words : "(a picture, no words)", state,
      ...(state === "lost" ? { why: lane !== undefined || (upTo && at <= upTo) ? "handed" as const : r.readAt ? "read" as const : "new" as const } : {}),
      ...(target && !target.startsWith("local_") ? { target } : {}), ...(picture ? { picture } : {}), ...(lane ? { lane } : {}),
      ...(a ? { n: a.n, ...(a.words ? { answer: a.words } : {}), ...(a.chats.length ? { chats: a.chats } : {}) } : {}),
    });
  }
  ideas.sort((a, b) => b.at.localeCompare(a.at));
  const cut = ideas.slice(0, Math.max(1, Math.min(IDEAS_MAX, Math.trunc(Number(ask.limit)) || IDEAS_SHOWN)));
  return { ok: true, counts, shown: cut.length, ideas: cut };
}

/** `?state=lost&since=2026-12-19&limit=50`; anything else is left out. */
export function ideasAsk(url: string | undefined): IdeasAsk {
  const q = new URL(url ?? "/", "http://127.0.0.1").searchParams, state = q.get("state"), since = q.get("since"), limit = Number(q.get("limit"));
  return { ...(state === "done" || state === "open" || state === "lost" ? { state } : {}), ...(since && SINCE.test(since) ? { since } : {}), ...(Number.isInteger(limit) && limit > 0 ? { limit } : {}) };
}

/** The ledger of a handovers folder. A file that is missing counts as empty; one half written throws, and the asker tries again. */
export function readIdeas(handovers: string, ask: IdeasAsk = {}): Ideas {
  const read = (name: string): unknown => {
    let raw = "";
    try { raw = readFileSync(join(handovers, name), "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; throw e; }
    return JSON.parse(raw.replace(/^\uFEFF/, ""));
  };
  const presses = read("console-presses.json");
  return ideasOf(Array.isArray(presses) ? presses : [], answersOf(read("note-answers.json")), read("note-triage-cursor.json"), ask);
}
