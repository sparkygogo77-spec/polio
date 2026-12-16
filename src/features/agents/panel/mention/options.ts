/**
 * 📎 NOTEAT (J, 7 Dec 20:26: "make each note @ able as a mention and lines as well"): what an `@` in a prompt box offers.
 * Notes are J's own lines as the terminal keeps them (numbered from the first kept, newest first in the list); lines are
 * each chat's status line, by its code word. Pure, no imports: tests/noteat-mention.mjs runs it under Node.
 */

export interface SaidLike { at: string; kind?: string; text: string; to?: string }
export interface ChatLike { id?: string; code?: string; name?: string; emoji?: string; state?: string; last?: string; note?: string; title?: string; history?: { text: string }[]; archived?: boolean; hidden?: boolean }

export interface MentionOption {
  kind: "note" | "line";
  /** The chip put in the words: `[note 12]` or `[line NOTEAT]`. */
  token: string;
  /** The note's number (its colour follows it), or 0 for a line. */
  n: number;
  /** What the row says: "12" or "📎 NOTEAT". */
  label: string;
  /** The words the chip stands for, spelled out on Send. */
  words: string;
  /** When it was said (a note), for the row's hover. */
  at?: string;
}

const MAX_WORDS = 240;
const oneLine = (s: string) => String(s ?? "").replace(/\[pic \d+\]\s*/g, "").replace(/\s+/g, " ").trim();
const clip = (s: string) => (s.length > MAX_WORDS ? `${s.slice(0, MAX_WORDS - 1)}…` : s);
const codeOf = (c: ChatLike) => String(c.code || c.name || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 24);
/** A chat's status line: its latest line, else its newest history step, else the coordinator's note on it, else its job. */
export const statusOf = (c: ChatLike) => oneLine(c.last || c.history?.[c.history.length - 1]?.text || c.note || c.title || c.state || "");

/** Every note and line, notes newest first, then lines in feed order. */
export function allOptions(said: readonly SaidLike[], chats: readonly ChatLike[]): MentionOption[] {
  const notes: MentionOption[] = said
    .map((s, i) => ({ s, n: i + 1 }))
    .filter(({ s }) => s && typeof s.text === "string" && oneLine(s.text))
    .map(({ s, n }) => ({ kind: "note" as const, token: `[note ${n}]`, n, label: String(n), words: clip(oneLine(s.text)), at: s.at }))
    .reverse();
  const seen = new Set<string>();
  const lines: MentionOption[] = [];
  for (const c of chats) {
    const code = codeOf(c);
    if (!code || c.archived || c.hidden || seen.has(code)) continue;
    const words = statusOf(c);
    if (!words) continue;
    seen.add(code);
    lines.push({ kind: "line", token: `[line ${code}]`, n: 0, label: [c.emoji, code].filter(Boolean).join(" "), words: clip(words) });
  }
  return [...notes, ...lines];
}

/**
 * 📝 NOTES (J, 10 Dec 2026: "change what @ in the terminal brings up, it should be able to mention the a-z notes, maybe
 * questions are sorted by most recent 1 2 3"; "i made a note … i also get a list of every chat and every single note
 * because theres 60 and i just typed a random letter … I cant @ the chat i need my notes to be A-z and color matched"):
 * `@` offers the notes standing in the stack now, by letter (A first), then the open questions, newest as 1. A letter
 * after `@` picks that note (`@c` → C) and digits that question (`@2`); other words search both. No chats, no old lines.
 */
export interface StackLike { i: number; words: string }
export interface QuestionLike { id: string; question?: string; about?: string; askedAt?: string; asked?: string; answer?: string; closed?: boolean }
export interface NoteMenuOption {
  kind: "note" | "question" | "picture" | "round" | "open";
  /** `[note 3]` (note C: its place + 1) or `[question 2]`. */
  token: string;
  /** The note's place (0 = A), or the question's number (1 = newest). */
  n: number;
  label: string;
  words: string;
  /** 🎚 RATESEND2: a round's first picture (under handovers/), shown on its row. */
  picture?: string;
}
/** 🎚 RATESEND2 (J, 13 Dec: "@ in the prompt line offers rounds, newest first, by name with a picture"): an open round. */
export interface RoundLike { id: string; title?: string; at?: string; chosen?: string; options?: readonly { picture?: string }[] }
/** Open rounds newest first, as R1 R2 …: `[round <id>]`. */
export function roundOptions(rounds: readonly RoundLike[]): NoteMenuOption[] {
  return rounds.filter((r) => r && r.id && !String(r.chosen ?? "").trim())
    .map((r, i) => ({ r, i, t: Date.parse(r.at || "") || 0 }))
    .sort((a, b) => b.t - a.t || b.i - a.i)
    .map(({ r }, k) => ({ kind: "round" as const, token: `[round ${String(r.id).replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60)}]`, n: k + 1, label: `R${k + 1}`, words: clip(oneLine(r.title || r.id)), picture: r.options?.find((o) => o?.picture)?.picture }));
}
/** 📝 NOTES4 (J, 11 Dec 07:43): notes are N1 N2 N3, pictures P1 P2 ("allow me to @ the pictures … like @ p1 or p2"). */
const letterAt = (i: number) => `N${Math.max(0, Math.floor(i)) + 1}`;
/** A picture in the prompt, by its number (the one on its red chip). */
export interface PicLike { tag: number; name?: string }

/**
 * ⭐ RATEPANEL (J, 15 Dec, note 65: "@ should open whatever is in my workspace as recommended @ first instead of notes like the
 * doom gauntlets i have open or the zombies or the gun or the generated world"): what is open in his workspace now, W1 W2 …,
 * named in plain words so the chat knows what he means.
 */
export interface OpenLike { name: string }
export function openOptions(open: readonly OpenLike[]): NoteMenuOption[] {
  const seen = new Set<string>();
  return open.map((o) => oneLine(o?.name ?? "").replace(/[\[\]]/g, "").slice(0, 60)).filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
    .map((name, k) => ({ kind: "open" as const, token: `the ${name} open in my workspace`, n: k + 1, label: `W${k + 1}`, words: name }));
}

export function noteMenu(stack: readonly StackLike[], questions: readonly QuestionLike[], query: string, max = 12, pics: readonly PicLike[] = [], rounds: readonly RoundLike[] = [], inWorkspace: readonly OpenLike[] = []): NoteMenuOption[] {
  const open_rounds = roundOptions(rounds), opens = openOptions(inWorkspace);
  const notes: NoteMenuOption[] = [...stack].sort((a, b) => a.i - b.i).map((s) => ({ kind: "note", token: `[note ${s.i + 1}]`, n: s.i, label: letterAt(s.i), words: clip(oneLine(s.words)) || "(no words yet)" }));
  const seenPic = new Set<number>();
  const pictures: NoteMenuOption[] = pics.filter((p) => p && Number.isFinite(p.tag) && !seenPic.has(p.tag) && seenPic.add(p.tag))
    .map((p) => ({ kind: "picture", token: `[pic ${p.tag}]`, n: p.tag, label: `P${p.tag}`, words: p.name ? `picture ${p.tag}: ${p.name}` : `picture ${p.tag}` }));
  const open = questions.filter((q) => q && !String(q.answer ?? "").trim() && !q.closed)
    .map((q) => ({ q, t: Date.parse(q.askedAt || q.asked || "") || 0 }))
    .sort((a, b) => b.t - a.t)
    .map(({ q }, k): NoteMenuOption => ({ kind: "question", token: `[question ${k + 1}]`, n: k + 1, label: String(k + 1), words: clip(oneLine(q.question || q.about || q.id)) }));
  const all = [...opens, ...notes, ...pictures, ...open_rounds, ...open];
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return all.slice(0, max);
  if (/^\d+$/.test(q)) return open.filter((o) => String(o.n).startsWith(q)).slice(0, max);
  /* `@n` lists the notes, `@n3` is N3; `@p` the pictures, `@p2` is P2. */
  const named = /^([nprw])(\d{0,3})$/.exec(q);
  if (named) {
    const pool = named[1] === "n" ? notes : named[1] === "p" ? pictures : named[1] === "w" ? opens : open_rounds;
    const hit = named[2] ? pool.filter((o) => o.label.toLowerCase() === q) : pool;
    if (hit.length || named[2]) return hit.slice(0, max);
  }
  return all.filter((o) => o.words.toLowerCase().includes(q)).slice(0, max);
}

/**
 * What `@query` keeps: digits pick notes by number ("1" finds 1, 12, 17…); letters find a chat's code word, then any
 * note or line holding the words. "note" or "line" alone lists only that kind. At most `max`, notes first.
 */
export function mentionOptions(said: readonly SaidLike[], chats: readonly ChatLike[], query: string, max = 8): MentionOption[] {
  const all = allOptions(said, chats);
  const q = String(query ?? "").trim().toLowerCase();
  let hit: MentionOption[];
  let linesFirst = false;
  if (!q) hit = all;
  else if (/^\d+$/.test(q)) hit = all.filter((o) => o.kind === "note" && String(o.n).startsWith(q));
  else if (q === "note" || q === "notes") hit = all.filter((o) => o.kind === "note");
  else if (q === "line" || q === "lines") hit = all.filter((o) => o.kind === "line");
  else {
    const byCode = all.filter((o) => o.kind === "line" && o.token.toLowerCase().startsWith(`[line ${q}`));
    const byWords = all.filter((o) => !byCode.includes(o) && o.words.toLowerCase().includes(q));
    hit = [...byCode, ...byWords];
    linesFirst = byCode.length > 0;
  }
  /* Both kinds show when both match: a few notes, then the lines (lines first when the words were a chat's code word). */
  const notes = hit.filter((o) => o.kind === "note"), lines = hit.filter((o) => o.kind === "line");
  if (!notes.length || !lines.length) return hit.slice(0, max);
  const half = Math.max(1, Math.min(notes.length, max - Math.min(lines.length, Math.ceil(max / 2))));
  return linesFirst ? [...lines.slice(0, max - half), ...notes.slice(0, half)] : [...notes.slice(0, half), ...lines.slice(0, max - half)];
}
