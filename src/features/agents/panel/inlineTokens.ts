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
  /* 📝 NOTES (J, 10 Dec): the model a prompt runs on, Nano Banana for the iterations, a dropped file or folder, an open question. */
  | { kind: "model"; model: string; effort: string; raw: string; at: number }
  | { kind: "nano"; raw: string; at: number }
  | { kind: "files"; n: number; raw: string; at: number }
  | { kind: "question"; n: number; raw: string; at: number }
  | { kind: "gemini"; job: GeminiJob; raw: string; at: number }
  /* 📝 NOTES4 (J, 11 Dec 07:57: "shift enter should add the exact thing i select to the prompt as a chip for the interface"):
     a part of the Builder, by its number and name (`[ui 3 Frame]`); what it is and its code file are kept in refs. */
  | { kind: "ui"; n: number; name: string; raw: string; at: number }
  /* 🎚 RATESEND2 (J, 13 Dec: @ offers rounds): a picture round by its id; Send records the line as that round's answer. */
  | { kind: "round"; id: string; raw: string; at: number };
/** 🎚 RATESEND2: a round's chip. */
export const roundToken = (id: string) => `[round ${String(id).replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60)}]`;
/** ♊ NEONFIX: the two Gemini keys of the C-Panel's grid: its audit of the Builder, and its Create from research. */
export type GeminiJob = "audit" | "create" | "icons";
export type Part = { kind: "text"; text: string } | Token;

const RE = /\[(?:(pic|iterations|note|files|question) (\d{1,4})|line ([A-Za-z0-9-]{1,24})|(research)|model (Fable|Opus|Sonnet|Haiku) (low|medium|high|xhigh|max)|(nano banana)|gemini (audit|create|icons)|ui[ \u00a0](\d{1,4})(?:[ \u00a0]([^\[\]\n]{1,40}))?|round ([A-Za-z0-9._-]{1,60}))\]/g;
/** 🎯 CROSSCHIP: a part's chip in the line has hard spaces, so the line never breaks inside it (its picture is drawn over it whole). */
const soft = (s: string | undefined) => (s ?? "").replace(/\u00a0/g, " ").trim();
export const unbroken = (token: string) => token.replace(/ /g, "\u00a0");
/** The line as the box shows it: every chip in one piece, letter for letter as long as the words kept (J, 30 Dec: "when i add a image to my terminal … it always puts me in a new line": the chip broke in two at its space). */
export const shownLine = (text: string): string => text.replace(RE, (raw) => unbroken(raw));
/** What the box holds, back to the words kept. A part's chip keeps its own hard spaces. */
export const keptLine = (shown: string): string => shown.replace(/\[[^\[\]\n]*\]/g, (raw) => { const plain = raw.replace(/\u00a0/g, " "); return raw !== plain && !/^\[ui /.test(plain) && tokensIn(plain).length ? plain : raw; });
/** The note the caret is in: from the end of the line before to the end of its own. */
export function noteAt(text: string, caret: number): [number, number] {
  const from = text.lastIndexOf("\n", caret - 1) + 1, to = text.indexOf("\n", caret);
  return [from, to < 0 ? text.length : to];
}

/** 📝 NOTES: the model chip, `[model Opus medium]`; the Nano Banana chip; a dropped file or folder; a question picked with `@`. */
export const modelToken = (model: string, effort: string) => `[model ${String(model).split(" ")[0]} ${effort}]`;
export const NANO_TOKEN = "[nano banana]";
export const filesToken = (n: number) => `[files ${n}]`;
/** 📝 NOTES: a note's letter by its number (1 = A), as `markup/noteLetters` names it (copied: this file stays import-free). */
export function letterFor(n: number): string {
  /* 📝 NOTES4 (J, 11 Dec): notes are N1, N2, N3 now (letters are left for chats' codes). */
  return `N${Math.max(1, Math.floor(n))}`;
}
export const NANO_ASK ="[iterations: prepare them first as pictures with Nano Banana (J's subscription), then build the best]";

export const picToken = (tag: number) => `[pic ${tag}]`;
export const iterToken = (n: number) => `[iterations ${n}]`;
export const RESEARCH_TOKEN = "[research]";
export const geminiToken = (job: GeminiJob) => `[gemini ${job}]`;
/** 📝 NOTES4: a Builder part's chip; its name cut to what the chip can hold, no brackets. */
export const uiToken = (n: number, name: string) => { const w = String(name ?? "").replace(/[\[\]\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40).trim(); return w ? `[ui ${n} ${w}]` : `[ui ${n}]`; };
/** 🔠 QBOARD: an answer whose pictures went ahead as a note names each one where it stood, so no bare `[pic N]` is left. */
export const answerWithPictures = (text: string): string => text.replace(/\[pic (\d{1,4})\]\s*/g,"[picture $1, in the note sent with this answer] ").trim();

/** Every token in the words, in order, with where it starts. */
export function tokensIn(text: string): Token[] {
  const out: Token[] = [];
  for (const m of String(text ?? "").matchAll(RE)) {
    const raw = m[0], at = m.index!;
    if (m[11]) out.push({ kind: "round", id: m[11], raw, at });
    else if (m[3]) out.push({ kind: "line", code: m[3], raw, at });
    else if (m[4]) out.push({ kind: "research", raw, at });
    else if (m[5]) out.push({ kind: "model", model: m[5], effort: m[6]!, raw, at });
    else if (m[7]) out.push({ kind: "nano", raw, at });
    else if (m[8]) out.push({ kind: "gemini", job: m[8] as GeminiJob, raw, at });
    else if (m[9]) out.push({ kind: "ui", n: Number(m[9]), name: soft(m[10]), raw, at });
    else {
      const n = Number(m[2]);
      out.push(m[1] === "pic" ? { kind: "pic", tag: n, raw, at } : m[1] === "note" ? { kind: "note", n, raw, at } : m[1] === "files" ? { kind: "files", n, raw, at } : m[1] === "question" ? { kind: "question", n, raw, at } : { kind: "iterations", n, raw, at });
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

/** 📝 NOTES: a one-of chip (Nano Banana) on or off, as Research is. */
export function setOneToken(text: string, caret: number, token: string, on: boolean): { text: string; caret: number } {
  const had = text.includes(token);
  if (had && !on) { const next = removeToken(text, token); return { text: next, caret: Math.min(caret, next.length) }; }
  if (had || !on) return { text, caret };
  return insertAt(text, caret, token);
}

/** 📝 NOTES (J, 10 Dec: "put the model icon chip in my prompt … queue it for each prompt"): the model chip on the caret's
 *  line, one per line: a line's chip changes in place, a line with none gets it at its start; null takes it out. */
export function setLineModel(text: string, caret: number, pick: { model: string; effort: string } | null): { text: string; caret: number } {
  const at = Math.max(0, Math.min(text.length, caret));
  const start = text.lastIndexOf("\n", at - 1) + 1;
  const endRaw = text.indexOf("\n", at);
  const end = endRaw < 0 ? text.length : endRaw;
  const line = text.slice(start, end);
  const had = tokensIn(line).find((t) => t.kind === "model");
  let nextLine: string;
  if (had) nextLine = pick ? line.slice(0, had.at) + modelToken(pick.model, pick.effort) + line.slice(had.at + had.raw.length) : removeToken(line, had.raw);
  else if (pick) nextLine = `${modelToken(pick.model, pick.effort)} ${line}`;
  else return { text, caret: at };
  const next = text.slice(0, start) + nextLine + text.slice(end);
  return { text: next, caret: Math.max(start, at + (nextLine.length - line.length)) };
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
  return String(text ?? "").replace(RE, (raw, kind: string | undefined, n: string | undefined, code: string | undefined, research: string | undefined, model: string | undefined, effort: string | undefined, nano: string | undefined, gemini: string | undefined, ui: string | undefined, uiName: string | undefined, round: string | undefined) => {
    if (round) { const w = get(raw); return `[picture round "${w || round}" (${round})]`; }
    if (ui) { const w = get(raw); return `[the Builder's part "${soft(uiName) || `part ${ui}`}"${w ? `: ${w}` : ""}]`; }
    if (research) return RESEARCH_ASK;
    if (nano) return NANO_ASK;
    if (gemini) return GEMINI_ASK[gemini as GeminiJob];
    if (model) return `[run this prompt on ${model} · ${effort}]`;
    if (code) { const w = get(raw); return w ? `[status line of ${code}: "${w}"]` : raw; }
    /* 📝 NOTES: a note picked with `@` is named by its letter (its place in the stack), as J sees it. */
    if (kind === "note") { const w = get(raw); return w ? `[note ${letterFor(Number(n))}: "${w}"]` : raw; }
    if (kind === "question") { const w = get(raw); return w ? `[question ${n}: "${w}"]` : raw; }
    if (kind === "files") { const w = get(raw); return w ? `\n[J dropped this in: ${w}]\n` : raw; }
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
