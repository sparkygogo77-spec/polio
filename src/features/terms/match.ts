/**
 * 📖 TERMTABS: finds the words to mark in one message. Pure: text in, spans out. Whole words in any case, other spellings
 * too, the longest match first, each word once per message; never inside code, a link or a file path.
 */
import { CASED, TERMS, type Term } from "./glossary";

export interface Span { start: number; end: number; term: Term }
interface Way { term: Term; text: string; at: RegExp; cased: boolean }

/** Every spelling, filed under its first word, longest first: one look-up a word, however long the list grows. */
const WAYS = new Map<string, Way[]>();
const firstWord = (s: string) => /^[a-z0-9]+/i.exec(s)?.[0].toLowerCase() ?? "";
for (const term of TERMS) for (const text of [term.word, ...term.aliases]) {
  const body = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]+");
  /* The end: not halfway into a longer word, a path or a file name ("build/", "script.mjs"); a full stop is fine. */
  const way: Way = { term, text, cased: CASED.has(text), at: new RegExp(`${body}(?![\\w/\\\\-]|\\.\\w)`, "iy") };
  const key = firstWord(text);
  WAYS.set(key, [...(WAYS.get(key) ?? []), way].sort((a, b) => b.text.length - a.text.length));
}

const NOT_WORDS = [
  /(`{3,}|~{3,})[^]*?(?:\1|$)/g, // a code block
  /`[^`\n]+`/g, // code in a line
  /\]\([^)\s]*\)/g, // where a link goes
  /\b[a-z][a-z+.-]*:\/\/\S+/gi, // a web address
  /\b[a-z]:[\\/][^\n"'`]*?(?=["'`\n]|\s{2}|\s[a-z]|$)/gi, // C:\a path
  /(?:[\w.@~-]*[\\/]){2,}[\w.@~-]*|(?:\.{1,2}|~)?[\\/][\w.@~-]+|[\w.@~-]+\\[\w.@~-]*/g, // a/longer/path, ./one, a\b
  /[\w@-]+(?:\.[\w-]+)*\.(?:tsx?|jsx?|mjs|cjs|json|md|css|html?|py|java|jar|ps1|sh|bat|cmd|exe|png|jpe?g|webp|glb|gltf|blend|txt|ya?ml|toml|lock|log)\b/gi, // a file name
];
const spelled = new Set(TERMS.flatMap((t) => [t.word, ...t.aliases]).map((s) => s.toLowerCase()));

/** The stretches of `text` that are code, links or paths. */
export function skipped(text: string): [number, number][] {
  const out: [number, number][] = [];
  for (const re of NOT_WORDS) for (const m of text.matchAll(re)) if (!spelled.has(m[0].toLowerCase())) out.push([m.index, m.index + m[0].length]);
  return out;
}

/**
 * @param due whether this word should be marked for him now (his level, what he knows, when it comes back)
 * @param seen words already marked in this message: hand the same set to each piece of it
 */
export function findTerms(text: string, due: (t: Term) => boolean, seen: Set<string> = new Set()): Span[] {
  const out: Span[] = [];
  let holes: [number, number][] | null = null;
  let from = 0;
  for (const m of text.matchAll(/[a-z0-9]+/gi)) {
    if (m.index < from) continue;
    const ways = WAYS.get(m[0].toLowerCase());
    if (!ways) continue;
    if (m.index > 0 && /[\w/\\.@#$-]/.test(text[m.index - 1]!)) continue;
    holes ??= skipped(text);
    if (holes.some(([a, b]) => m.index >= a && m.index < b)) continue;
    for (const w of ways) {
      w.at.lastIndex = m.index;
      const hit = w.at.exec(text)?.[0];
      if (!hit || (w.cased && hit !== w.text)) continue;
      /* The longest spelling owns these letters even when it is not marked: "merge conflict" never marks "merge". */
      from = m.index + hit.length;
      if (!seen.has(w.term.id) && due(w.term)) { seen.add(w.term.id); out.push({ start: m.index, end: from, term: w.term }); }
      break;
    }
  }
  return out;
}
