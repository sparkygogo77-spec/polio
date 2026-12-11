/**
 * 📝 NOTES2 (J, 10 Dec 2026: "I sent a note and it should honestly save as a note instead of me sending it away into
 * oblivion … they need to stack here and not reset on each send so everything should be a note"): every line J sends
 * from the C-Panel's line stays a note in the stack above it, kept in this browser, newest at the bottom.
 *
 * "the submitted note … would generate character by character in 1 second and once the line is finished and a new one
 * starts then the whole stack of notes above it is moved up": a sent note types itself in over TYPE_MS; lines sent
 * together type one after another. Only zustand here, so the test reads it under Node.
 */
import { create } from "zustand";

/** Who a note went to (📝 NOTES3, J 11 Dec: "my tags are missing"): the chat's id and its tag as the line showed it. */
export interface NoteTo { id: string; label: string }
export interface SentNote { id: string; at: string; text: string; to?: NoteTo }

export const SENT_KEY = "polio.sentNotes.v1";
/** How many sent notes are kept (the oldest go first). */
export const SENT_MAX = 80;
/** One sent note types itself in over this long (J: "in 1 second"). */
export const TYPE_MS = 1000;

/** The notes a sent text makes: each line with words is one note, as the line showed it. */
export function notesOf(text: string): string[] {
  return String(text ?? "").split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim().length > 0);
}

/** How many characters of a note show `elapsed` ms after it started typing (all of them once TYPE_MS is past). */
export function typedCount(len: number, elapsed: number, ms = TYPE_MS): number {
  if (elapsed <= 0) return 0;
  if (elapsed >= ms) return len;
  return Math.min(len, Math.ceil((len * elapsed) / ms));
}

/** When each new note starts typing: one after another, after any still typing. */
export function startTimes(count: number, now: number, busyUntil: number, ms = TYPE_MS): number[] {
  const first = Math.max(now, busyUntil);
  return Array.from({ length: count }, (_, k) => first + k * ms);
}

/** The list after adding `lines` (oldest dropped past `max`). */
export function withNotes(list: readonly SentNote[], lines: readonly string[], at: string, idOf: (k: number) => string, max = SENT_MAX, to?: NoteTo): SentNote[] {
  return [...list, ...lines.map((text, k) => ({ id: idOf(k), at, text, ...(to ? { to } : {}) }))].slice(-max);
}

/**
 * 📝 NOTES3 (J, 11 Dec: "all the prompts im prompting need to show in some kind of answered x/x questions progress
 * indicator"): a sent note is answered once the chat it went to has written after it. `lastAt` is that chat's newest
 * message time (ISO), "" when none.
 */
export function isAnswered(n: SentNote, lastAt: (id: string) => string): boolean {
  if (!n.to) return false;
  const t = lastAt(n.to.id);
  return !!t && Date.parse(t) > Date.parse(n.at);
}
/** How many of the sent notes that went somewhere are answered: [answered, all]. */
export function answeredOf(list: readonly SentNote[], lastAt: (id: string) => string): [number, number] {
  const sent = list.filter((n) => n.to);
  return [sent.filter((n) => isAnswered(n, lastAt)).length, sent.length];
}

const read = (): SentNote[] => {
  if (typeof localStorage === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is SentNote => !!x && typeof x.id === "string" && typeof x.text === "string" && typeof x.at === "string") : [];
  } catch { return []; }
};
const write = (list: SentNote[]) => { try { localStorage.setItem(SENT_KEY, JSON.stringify(list)); } catch { /* too full: kept for this visit */ } };

/** The sent notes, and when each fresh one started typing (performance.now()). */
export const useSentNotes = create<{ list: SentNote[]; loaded: boolean; typing: Record<string, number> }>(() => ({ list: [], loaded: false, typing: {} }));

export function loadSentNotes() {
  if (useSentNotes.getState().loaded) return;
  useSentNotes.setState({ list: read(), loaded: true });
}

let seq = 0;
/** Keep what J just sent as notes; they type themselves in at the bottom of the stack. */
export function keepSentNotes(text: string, to?: NoteTo) {
  const lines = notesOf(text);
  if (!lines.length) return;
  loadSentNotes();
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const s = useSentNotes.getState();
  const busyUntil = Object.values(s.typing).reduce((m, t) => Math.max(m, t + TYPE_MS), 0);
  const starts = startTimes(lines.length, now, busyUntil);
  const stamp = Date.now().toString(36);
  const list = withNotes(s.list, lines, new Date().toISOString(), (k) => `${stamp}-${(seq++).toString(36)}-${k}`, SENT_MAX, to);
  const typing: Record<string, number> = {};
  for (const [id, t] of Object.entries(s.typing)) if (t + TYPE_MS > now) typing[id] = t;
  list.slice(-lines.length).forEach((n, k) => { typing[n.id] = starts[k]!; });
  write(list);
  useSentNotes.setState({ list, typing });
}

/** J's × on a sent note. */
export function dropSentNote(id: string) {
  loadSentNotes();
  const list = useSentNotes.getState().list.filter((n) => n.id !== id);
  write(list);
  useSentNotes.setState({ list });
}
