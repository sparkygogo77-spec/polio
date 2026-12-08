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
