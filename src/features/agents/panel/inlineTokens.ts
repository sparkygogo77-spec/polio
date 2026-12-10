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

/**
 * 📎 NOTEAT (J, 7 Dec 20:26: "make each note @ able as a mention and lines as well"; 21:17: "I want a research button
 * as well"): three more chips. `[note 12]` is one of J's notes (his own lines, numbered and coloured as the terminal
 * shows them), `[line NOTEAT]` a chat's status line, `[research]` the C-Panel's Research key. The send spells each one
 * out (`expandRefs`) so the chat reading it has the words, not only the number.
 */
export type Token =
  | { kind: "pic"; tag: number; raw: string; at: number }
  | { kind: "iterations"; n: number; raw: string; at: number }
  | { kind: "note"; n: number; raw: string; at: number }
  | { kind: "line"; code: string; raw: string; at: number }
  | { kind: "research"; raw: string; at: number }
  | { kind: "gemini"; job: GeminiJob; raw: string; at: number };
/** ♊ NEONFIX: the two Gemini keys of the C-Panel's grid: its audit of the Builder, and its Create from research. */
export type GeminiJob = "audit" | "create" | "icons";
export type Part = { kind: "text"; text: string } | Token;

const RE = /\[(?:(pic|iterations|note) (\d{1,4})|line ([A-Za-z0-9-]{1,24})|(research)|gemini (audit|create|icons))\]/g;

export const picToken = (tag: number) => `[pic ${tag}]`;
export const iterToken = (n: number) => `[iterations ${n}]`;
export const noteToken = (n: number) => `[note ${n}]`;
export const lineToken = (code: string) => `[line ${code.replace(/[^A-Za-z0-9-]/g, "").slice(0, 24)}]`;
export const RESEARCH_TOKEN = "[research]";
export const geminiToken = (job: GeminiJob) => `[gemini ${job}]`;
/** 🔠 QBOARD: an answer whose pictures went ahead as a note names each one where it stood, so no bare `[pic N]` is left. */
export const answerWithPictures = (text: string): string => text.replace(/\[pic (\d{1,4})\]\s*/g,"[picture $1, in the note sent with this answer] ").trim();

/** Every token in the words, in order, with where it starts. */
export function tokensIn(text: string): Token[] {
  const out: Token[] = [];
  for (const m of String(text ?? "").matchAll(RE)) {
    const raw = m[0], at = m.index!;
    if (m[3]) out.push({ kind: "line", code: m[3], raw, at });
    else if (m[4]) out.push({ kind: "research", raw, at });
    else if (m[5]) out.push({ kind: "gemini", job: m[5] as GeminiJob, raw, at });
    else {
      const n = Number(m[2]);
      out.push(m[1] === "pic" ? { kind: "pic", tag: n, raw, at } : m[1] === "note" ? { kind: "note", n, raw, at } : { kind: "iterations", n, raw, at });
    }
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

/** 📎 NOTEAT: the Research chip, one in the words at most: on puts it at the caret (or leaves the one there), off takes it out. */
export function setResearch(text: string, caret: number, on: boolean): { text: string; caret: number } {
  const had = tokensIn(text).find((t) => t.kind === "research");
  if (had && !on) { const next = removeToken(text, had.raw); return { text: next, caret: Math.min(caret, next.length) }; }
  if (had || !on) return { text, caret };
  return insertAt(text, caret, RESEARCH_TOKEN);
}

/**
 * ♊ NEONFIX: a Gemini chip, one of each job in the words at most: on puts it at the caret (or leaves the one there),
 * off takes it out. With nothing else typed it is the whole message: the ask stands on its own.
 */
export function setGemini(text: string, caret: number, job: GeminiJob, on: boolean): { text: string; caret: number } {
  const had = tokensIn(text).find((t) => t.kind === "gemini" && t.job === job);
  if (had && !on) { const next = removeToken(text, had.raw); return { text: next, caret: Math.min(caret, next.length) }; }
  if (had || !on) return { text, caret };
  return insertAt(text, caret, geminiToken(job));
}

/**
 * 📎 NOTEAT: what an `@` typed just before the caret is asking for: the words after it (`@not` → "not"), and where the
 * `@` stands, so a pick replaces `@not` whole. Null when the caret is not in an `@` word (an e-mail's `a@b` is not one).
 */
export function mentionAt(text: string, caret: number): { query: string; from: number } | null {
  const before = String(text ?? "").slice(0, Math.max(0, caret));
  const m = /(^|\s)@([A-Za-z0-9-]{0,24})$/.exec(before);
  return m ? { query: m[2]!, from: before.length - m[2]!.length - 1 } : null;
}

/** 📎 NOTEAT: a pick from the `@` list put in place of the `@word` it was found by. */
export function putMention(text: string, from: number, caret: number, token: string): { text: string; caret: number } {
  return insertAt(text.slice(0, from) + text.slice(caret), from, token);
}

/**
 * 📎 NOTEAT: for the send, each chip spelled out so the chat reading the message has its words. `refs` names what a
 * `[note N]` or `[line CODE]` was when J picked it (`mention/refs.ts` keeps them); one it does not know stays as it is.
 * `[research]` becomes the ask for a research chat on the message, which the coordinator turns into a brief.
 */
/** Where `expandRefs` and `numberPics` read picked chips from when none are passed (`mention/refs.ts` sets it in the browser). */
let refSource: () => Readonly<Record<string, string>> = () => ({});
export const readRefsFrom = (f: () => Readonly<Record<string, string>>) => { refSource = f; };
/* 🎛 CPANELBAR (J, 8 Dec 20:27): the research comes back as a report of several pages, each a standard paper page he swipes or flips. */
export const RESEARCH_ASK = "[research: J asks for a research chat on this message (Kit: research-chat); write its brief from these words. It reports as several pages, each a standard paper page (Letter/A4 proportions) that J swipes or flips through on the Research page, not one long scroll]";
/**
 * ♊ NEONFIX (J, 10 Dec 06:20: "use neon to get its evaluations on our builder from your folders you gave it, implement
 * fixes immmediately, queue tasks"; 06:12, on Gemini's Create menu over a research report: "i would use the button if i
 * had it"): what each Gemini chip asks the coordinator for. Neon is Gemini; a chat drives it (the Builder cannot).
 */
export const GEMINI_ASK: Record<GeminiJob, string> = {
  audit: "[gemini audit: J asks for Gemini (Neon) to evaluate the Builder's code again, part by part from the code folders, as GEMINIAUDIT did (handovers/open/geminiaudit.md). Start a chat for it: check each serious finding in the code, fix the ones that hold at once, and queue the rest in handovers/next-lanes-queue.md. Any words with this say where to look first]",
  icons: "[gemini icons: J asks for a new round of icons made with Gemini (Neon; agents/nano.mjs reaches it) for the icon these words name. Start a chat for it: about six different takes, each a transparent 24 by 24 SVG (or PNG) under public/icons/<the icon's name>/, listed in public/icons/index.json with set = the icon's name (files, pictures, questions or iterations), so they show in his Library, Icons tab, to pick]",
  create: "[gemini create: J asks for Gemini's Create from research on this message. Start a chat that has Gemini (Neon) research these words across the folders it was given, then press Create on its report (a web page, unless these words name an infographic, quiz, flashcards or audio overview) and bring what it made back to the Builder. With no other words, the subject is the Builder itself]",
};
export function expandRefs(text: string, refs: ReadonlyMap<string, string> | Readonly<Record<string, string>> = refSource()): string {
  const get = (k: string) => (refs instanceof Map ? refs.get(k) : (refs as Record<string, string>)[k]);
  return String(text ?? "").replace(RE, (raw, kind: string | undefined, n: string | undefined, code: string | undefined, research: string | undefined, gemini: string | undefined) => {
    if (research) return RESEARCH_ASK;
    if (gemini) return GEMINI_ASK[gemini as GeminiJob];
    if (code) { const w = get(raw); return w ? `[status line of ${code}: "${w}"]` : raw; }
    if (kind === "note") { const w = get(raw); return w ? `[note ${n}: "${w}"]` : raw; }
    return raw;
  });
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

/**
 * For the send: each `[pic tag]` named by the number its row has in the message; a token with no picture is left out.
 * 📎 NOTEAT: `refs` spells out note, line and research chips too (`expandRefs`).
 */
export function numberPics(text: string, number: ReadonlyMap<number, number>, refs?: ReadonlyMap<string, string> | Readonly<Record<string, string>>): string {
  return expandRefs(text, refs ?? refSource()).replace(/ ?\[pic (\d{1,4})\]/g, (m, d: string) => {
    const n = number.get(Number(d));
    return n ? m.replace(/\[pic \d+\]/, `[picture ${n}]`) : "";
  });
}
