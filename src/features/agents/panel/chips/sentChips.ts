/**
 * 🏷 CHIPSNEXT: the Send spells every chip out so the chat has its words (`inlineTokens.ts` expandRefs); this reads those words
 * back into chips, so a message J sent shows the chips he put in it, the spelled-out words on hover. A chip's own short
 * form (`[note 3]`) is read too. Anything it does not know stays as words. No React, no DOM: tests/chipsnext.mjs.
 */
import { GEMINI_ASK, NANO_ASK, RESEARCH_ASK, letterFor, tokensIn, type Token } from "../inlineTokens";
import type { ChipKind } from "./look";

export interface SentChip { kind: ChipKind; word: string; whole: string; model?: string; effort?: string; job?: string }
export type SentRun = { text: string } | { chip: SentChip };

/** A chip's kind and word from its short form. Pictures have their own (they carry the picture). */
export function chipOfToken(t: Token): SentChip | null {
  const whole = t.raw.replace(/ /g, " ").slice(1, -1);
  switch (t.kind) {
    case "pic": return null;
    case "note": return { kind: "note", word: letterFor(t.n), whole };
    case "line": return { kind: "chat", word: t.code, whole };
    case "model": return { kind: "model", word: `${t.model} ${t.effort}`, whole, model: t.model, effort: t.effort };
    case "files": return { kind: "file", word: `files ${t.n}`, whole };
    case "question": return { kind: "ask", word: String(t.n), whole };
    case "research": return { kind: "research", word: "research", whole };
    case "nano": return { kind: "nano", word: "nano", whole };
    case "gemini": return { kind: "gem", word: t.job, whole, job: t.job };
    case "iterations": return { kind: "iter", word: `×${t.n}`, whole };
    case "ui": return { kind: "ui", word: t.name || `part ${t.n}`, whole };
    case "round": return { kind: "ask", word: "round", whole };
  }
}

const base = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
const LONG = /\[note (N\d{1,4}): "([^]*?)"\]|\[status line of ([A-Za-z0-9-]{1,24}): "([^]*?)"\]|\[question (\d{1,4}): "([^]*?)"\]|\[J dropped this in: ([^\]\n]+)\]|\[run this prompt on (Fable|Opus|Sonnet|Haiku) · (low|medium|high|xhigh|max)\]|\[the Builder's part "([^"\n]*)"(?:: ([^\]\n]*))?\]/g;
const ASKS: readonly [string, SentChip][] = [
  [RESEARCH_ASK, { kind: "research", word: "research", whole: "a research chat on this message" }],
  [NANO_ASK, { kind: "nano", word: "nano", whole: "prepared as pictures with Nano Banana first" }],
  ...Object.entries(GEMINI_ASK).map(([job, ask]): [string, SentChip] => [ask, { kind: "gem", word: job, whole: `Gemini: ${job}`, job }]),
];

export function sentRuns(text: string): SentRun[] {
  const found: { at: number; end: number; chip: SentChip }[] = [];
  for (const [ask, chip] of ASKS) for (let at = text.indexOf(ask); at >= 0; at = text.indexOf(ask, at + ask.length)) found.push({ at, end: at + ask.length, chip });
  for (const m of text.matchAll(LONG)) {
    const chip: SentChip = m[1] ? { kind: "note", word: m[1], whole: m[2]! }
      : m[3] ? { kind: "chat", word: m[3], whole: m[4]! }
      : m[5] ? { kind: "ask", word: m[5], whole: m[6]! }
      : m[7] ? { kind: "file", word: base(m[7].trim()), whole: m[7].trim() }
      : m[8] ? { kind: "model", word: `${m[8]} ${m[9]}`, whole: `runs on ${m[8]}, ${m[9]}`, model: m[8], effort: m[9] }
      : { kind: "ui", word: m[10] || "part", whole: m[11] || m[10] || "" };
    found.push({ at: m.index!, end: m.index! + m[0].length, chip });
  }
  for (const t of tokensIn(text)) { const chip = chipOfToken(t); if (chip) found.push({ at: t.at, end: t.at + t.raw.length, chip }); }
  found.sort((a, b) => a.at - b.at || b.end - a.end);
  const out: SentRun[] = [];
  let last = 0;
  for (const f of found) {
    if (f.at < last) continue; /* a chip quoted inside another's words is part of them */
    if (f.at > last) out.push({ text: text.slice(last, f.at) });
    out.push({ chip: f.chip });
    last = f.end;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
