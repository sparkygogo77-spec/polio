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
/** What a chat made of the note, kept with it (📝 NOTEANSWER), so it stands after the Helper stops following the note. */
export interface KeptLed { code: string; words: string; state: "live" | "built" | "doc" | "said" | "working"; at?: string; doc?: string; pr?: number }
export interface SentNote { id: string; at: string; text: string; replyNumber?: number; to?: NoteTo; led?: KeptLed[]; /** J's own tags on it. */ tags?: string[] }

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

/** A chat can be working on other sends. Only its reply or a closing line linked to this send counts. */
export function isAnswered(n: SentNote, _lastAt?: (id: string) => string): boolean {
  return !!n.to && (!!n.replyNumber || !!n.led?.some(l => l.state !== "working" && l.words.trim()));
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
/**
 * 📝 NOTES4 (J, 11 Dec 08:01: "all my notes are gone and idk if they saved"): the small store can be full (the line's
 * pictures live there too); every write also goes to a second copy in the big store (`noteKeep.ts`, set by the stack
 * through `onSentWrite`), and `adoptBackup` reads that copy back when the small store lost notes.
 */
let mirror: ((list: SentNote[]) => void) | null = null;
export const onSentWrite = (fn: ((list: SentNote[]) => void) | null) => { mirror = fn; };
/** Whether the last write reached the small store (false: only the big store's copy has it). */
export let lastWriteKept = true;
const write = (list: SentNote[]) => {
  try { localStorage.setItem(SENT_KEY, JSON.stringify(list)); lastWriteKept = true; } catch { lastWriteKept = false; }
  try { mirror?.(list); } catch { /* the small store's copy stands */ }
};
/** The notes from the big store's copy, merged in by id when the small store has fewer (its newest kept). */
export function mergeBackup(list: readonly SentNote[], backup: readonly unknown[]): SentNote[] {
  const ok = backup.filter((x): x is SentNote => !!x && typeof (x as SentNote).id === "string" && typeof (x as SentNote).text === "string" && typeof (x as SentNote).at === "string");
  const have = new Set(list.map((n) => n.id));
  const extra = ok.filter((n) => !have.has(n.id));
  if (!extra.length) return [...list];
  return [...extra, ...list].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-SENT_MAX);
}
export function adoptBackup(backup: readonly unknown[] | null) {
  if (!backup?.length) return;
  loadSentNotes();
  const s = useSentNotes.getState();
  const list = mergeBackup(s.list, backup);
  if (list.length === s.list.length) return;
  write(list);
  useSentNotes.setState({ list });
}

/** The sent notes, and when each fresh one started typing (performance.now()). */
export const useSentNotes = create<{ list: SentNote[]; loaded: boolean; typing: Record<string, number> }>(() => ({ list: [], loaded: false, typing: {} }));

export function loadSentNotes() {
  if (useSentNotes.getState().loaded) return;
  useSentNotes.setState({ list: read(), loaded: true });
}

let seq = 0;
/** Keep what J just sent as notes; they type themselves in at the bottom of the stack. */
export function keepSentNotes(text: string, to?: NoteTo): SentNote[] {
  const lines = notesOf(text);
  if (!lines.length) return [];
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
  return list.slice(-lines.length);
}
/** A note's words without one picture's chip (J clicked the picture out of the note). */
export const withoutPic = (text: string, tag: number) => String(text ?? "").replace(new RegExp(`\\s?\\[pic ${Math.floor(tag)}\\]`, "g"), "").replace(/^\s+/, "");
export function dropNotePicture(id: string, tag: number) {
  loadSentNotes();
  const list = useSentNotes.getState().list.map((n) => (n.id === id ? { ...n, text: withoutPic(n.text, tag) } : n)).filter((n) => n.text.trim());
  write(list);
  useSentNotes.setState({ list });
}

/** 📝 NOTELINE (J, 11 Dec: "i should be able to edit the notes inthe place they are"): a sent note's words, changed in the stack. */
export function editSentNote(id: string, text: string) {
  loadSentNotes();
  const list = useSentNotes.getState().list.map((n) => (n.id === id ? { ...n, text } : n));
  write(list);
  useSentNotes.setState({ list });
}

/** 📝 NOTEANSWER: the closing lines of the chats that took a note, kept with it. */
export function keepLed(id: string, led: readonly KeptLed[], replyNumber?: number) {
  loadSentNotes();
  const done = led.filter((l) => l.state !== "working");
  const was = useSentNotes.getState().list.find((n) => n.id === id);
  if (!was) return;
  const closing = done.length ? done : was.led;
  const reply = replyNumber ?? was.replyNumber;
  if (reply === was.replyNumber && JSON.stringify(was.led) === JSON.stringify(closing)) return;
  const list = useSentNotes.getState().list.map((n) => (n.id === id ? { ...n, led: closing, replyNumber: reply } : n));
  write(list);
  useSentNotes.setState({ list });
}
/** 📝 NOTEANSWER (J, 12 Dec: "put my tags here in the notes part … being able to group things at once"): a note's tags. */
export function tagNote(id: string, change: (tags: string[]) => string[]) {
  loadSentNotes();
  const list = useSentNotes.getState().list.map((n) => { if (n.id !== id) return n; const tags = [...new Set(change(n.tags ?? []))]; const { tags: _was, ...rest } = n; return tags.length ? { ...rest, tags } : rest; });
  write(list);
  useSentNotes.setState({ list });
}
/** The notes under each of their tags (in `order`, then as met), and those with none. */
export function groupsOf<T extends { tags?: string[] }>(notes: readonly T[], order: readonly string[] = []): { groups: { tag: string; notes: T[] }[]; loose: T[] } {
  const by = new Map<string, T[]>();
  for (const n of notes) for (const t of n.tags ?? []) by.set(t, [...(by.get(t) ?? []), n]);
  const place = (t: string) => { const i = order.indexOf(t); return i < 0 ? order.length : i; };
  return { groups: [...by].map(([tag, list]) => ({ tag, notes: list })).sort((a, b) => place(a.tag) - place(b.tag)), loose: notes.filter((n) => !n.tags?.length) };
}

/** J's × on a sent note. */
export function dropSentNote(id: string) {
  loadSentNotes();
  const list = useSentNotes.getState().list.filter((n) => n.id !== id);
  write(list);
  useSentNotes.setState({ list });
}
