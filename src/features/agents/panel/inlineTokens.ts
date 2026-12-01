/**
 * ✏ MARKPROMPT (J, 29 Nov 2026: "Whenever i import an image into the text prompt try to insert it relevantly directly
 * in between the text like I would want it here . and the text just surrounds it and kinda contextualizes, i want the
 * same thing for some buttons i press like the iterations button I want a matching icon"): a picture or a button's
 * chip lives in the typed words as a short token at the caret, `[pic 2]` or `[iterations 3]`. The box draws the
 * picture or the button's icon over the token's own letters (same width, so the caret never jumps); the send keeps
 * the words in order, each picture's token renamed to the number its row has in the message (`[picture 4]`).
 *
 * Plain strings in and out (no React, no DOM): tests/markprompt-tokens.mjs runs it under Node.
 */

export type Token = { kind: "pic"; tag: number; raw: string; at: number } | { kind: "iterations"; n: number; raw: string; at: number };
export type Part = { kind: "text"; text: string } | Token;

const RE = /\[(pic|iterations) (\d{1,4})\]/g;

export const picToken = (tag: number) => `[pic ${tag}]`;
export const iterToken = (n: number) => `[iterations ${n}]`;
/** 🔠 QBOARD: an answer whose pictures went ahead as a note names each one where it stood, so no bare `[pic N]` is left. */
export const answerWithPictures = (text: string): string => text.replace(/\[pic (\d{1,4})\]\s*/g,"[picture $1, in the note sent with this answer] ").trim();

/** Every token in the words, in order, with where it starts. */
export function tokensIn(text: string): Token[] {
  const out: Token[] = [];
  for (const m of String(text ?? "").matchAll(RE)) {
    const n = Number(m[2]);
    out.push(m[1] === "pic" ? { kind: "pic", tag: n, raw: m[0], at: m.index! } : { kind: "iterations", n, raw: m[0], at: m.index! });
  }
  return out;
}

/** One line cut into words and tokens, for the box's coloured copy. */
export function partsOf(line: string): Part[] {
  const out: Part[] = [];
  let i = 0;
  for (const t of tokensIn(line)) {
    if (t.at > i) out.push({ kind: "text", text: line.slice(i, t.at) });
    out.push(t);
    i = t.at + t.raw.length;
  }
  if (i < line.length || !out.length) out.push({ kind: "text", text: line.slice(i) });
  return out;
}

/** The picture tags still in the words. */
export const picTags = (text: string) => new Set(tokensIn(text).filter((t) => t.kind === "pic").map((t) => (t as { tag: number }).tag));

/** The 0-based line a picture's token sits on (null when it is not in the words). */
export function lineOfTag(text: string, tag: number): number | null {
  const t = tokensIn(text).find((x) => x.kind === "pic" && x.tag === tag);
  return t ? text.slice(0, t.at).split("\n").length - 1 : null;
}

/** Puts a token at the caret with a space either side when a word touches it. Returns the words and the caret after it. */
export function insertAt(text: string, caret: number, token: string): { text: string; caret: number } {
  const at = Math.max(0, Math.min(text.length, caret));
  const before = text.slice(0, at), after = text.slice(at);
  const lead = before && !/\s$/.test(before) ? " " : "";
  const tail = after && !/^\s/.test(after) ? " " : "";
  const mid = `${lead}${token}${tail}`;
  return { text: before + mid + after, caret: at + lead.length + token.length + (tail ? 1 : 0) };
}

/** Takes a token out with one space beside it (so no double space is left). */
export function removeToken(text: string, raw: string): string {
  const at = text.indexOf(raw);
  if (at < 0) return text;
  let a = at, b = at + raw.length;
  if (text[b] === " ") b++;
  else if (a > 0 && text[a - 1] === " ") a--;
  return text.slice(0, a) + text.slice(b);
}

/**
 * The Iterations chip: one in the words at most. A count already in the words changes in place; a new one goes at the
 * caret; off (0) takes it out.
 */
export function setIterations(text: string, caret: number, n: number): { text: string; caret: number } {
  const had = tokensIn(text).find((t) => t.kind === "iterations");
  if (had && n > 0) { const next = text.slice(0, had.at) + iterToken(n) + text.slice(had.at + had.raw.length); return { text: next, caret: caret > had.at ? caret + (next.length - text.length) : caret }; }
  if (had) { const next = removeToken(text, had.raw); return { text: next, caret: Math.min(caret, next.length) }; }
  return n > 0 ? insertAt(text, caret, iterToken(n)) : { text, caret };
}

/**
 * A key press that cut into a token (Backspace on its last bracket, a letter typed inside it) takes the whole token:
 * the change from `before` to `next` is widened to every token it touched. Typing outside tokens comes back unchanged.
 */
export function healTokens(before: string, next: string): string {
  if (before === next) return next;
  let p = 0;
  const max = Math.min(before.length, next.length);
  while (p < max && before[p] === next[p]) p++;
  let s = 0;
  while (s < max - p && before[before.length - 1 - s] === next[next.length - 1 - s]) s++;
  const cutA = p, cutB = before.length - s;
  const hit = tokensIn(before).filter((t) => (cutB > cutA ? t.at < cutB && t.at + t.raw.length > cutA : t.at < cutA && t.at + t.raw.length > cutA));
  if (!hit.length) return next;
  /* Whatever was cut or typed, a touched token goes whole; what was typed outside it stays. */
  const a = Math.min(cutA, ...hit.map((t) => t.at)), b = Math.max(cutB, ...hit.map((t) => t.at + t.raw.length));
  const typed = next.slice(cutA, next.length - s);
  return before.slice(0, a) + (/[\[\]]/.test(typed) ? "" : typed) + before.slice(b);
}

/** Fresh tags for words brought back into the box (an Edit of a parked prompt), so they never clash with the box's. */
export function retag(text: string, tags: readonly number[], first: number): { text: string; map: Map<number, number> } {
  const map = new Map<number, number>();
  tags.forEach((t, i) => map.set(t, first + i));
  return { text: text.replace(/\[pic (\d{1,4})\]/g, (m, d: string) => (map.has(Number(d)) ? picToken(map.get(Number(d))!) : m)), map };
}

/** For the send: each `[pic tag]` named by the number its row has in the message; a token with no picture is left out. */
export function numberPics(text: string, number: ReadonlyMap<number, number>): string {
  return text.replace(/ ?\[pic (\d{1,4})\]/g, (m, d: string) => {
    const n = number.get(Number(d));
    return n ? m.replace(/\[pic \d+\]/, `[picture ${n}]`) : "";
  });
}
