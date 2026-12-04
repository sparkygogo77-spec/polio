/**
 * 🏛 LIBRARY: how a report's v2 fields are read, sorted, dated and linked
 * (spec: handovers/open/research-format-v2.md). Import-free at run time, so
 * `tests/library-sources.mjs` runs it with plain node.
 */
import type { Source, Stance, Term } from "./format.ts";

export type SortKey = "newest" | "oldest" | "publisher" | "stance" | "reach" | "kind";
export const SORTS: { id: SortKey; name: string }[] = [
  { id: "newest", name: "Newest" }, { id: "oldest", name: "Oldest" }, { id: "publisher", name: "Publisher" },
  { id: "stance", name: "Stance" }, { id: "reach", name: "Reach" }, { id: "kind", name: "Kind" },
];

const NONE = "Not recorded";
export type Tone = "green" | "red" | "amber" | "grey";
export function stanceInfo(s: Stance | undefined): { word: string; tone: Tone; colour: string } {
  const [word, tone, colour] = s === "supports" ? ["Supports", "green", "oklch(0.78 0.17 150)"]
    : s === "contradicts" ? ["Contradicts", "red", "oklch(0.7 0.19 25)"]
    : s === "complicates" ? ["Complicates", "amber", "oklch(0.8 0.16 75)"]
    : [s === "neutral" ? "Neutral" : NONE, "grey", "oklch(0.68 0.015 260)"];
  return { word, tone: tone as Tone, colour };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "30 Nov 2026", "Jun 2026" or "2026"; "about …" when inferred. An old report's own `date` words are kept. */
export function shortDate(s: Pick<Source, "published" | "publishedGuess" | "date">): string {
  const m = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?$/.exec(s.published ?? "");
  if (!m) return s.date || "not recorded";
  const [, y, mo, d] = m;
  const text = [d ? String(Number(d)) : "", mo ? MONTHS[Number(mo) - 1] : "", y].filter(Boolean).join(" ");
  return s.publishedGuess ? `about ${text}` : text;
}

/** Only a full date has an honest day count. */
export function daysAgo(published: string | undefined, now = Date.now()): string {
  if (!/^\d{4}-\d\d-\d\d$/.test(published ?? "")) return "";
  const n = Math.floor((now - Date.parse(published as string)) / 86_400_000);
  return n < 0 ? "" : n === 0 ? "today" : n === 1 ? "1 day ago" : `${n} days ago`;
}

export type Group = { name: string; items: Source[] };

const newestFirst = (a: Source, b: Source) => (b.published ?? "").localeCompare(a.published ?? "");

/** One unnamed group for the date and reach orders; named groups with the unrecorded last for the rest. */
export function sortSources(list: Source[], key: SortKey): Group[] {
  if (key === "newest" || key === "oldest") {
    /* An undated source goes last both ways: it is neither old nor new. */
    const dated = list.filter((s) => s.published).sort(newestFirst);
    if (key === "oldest") dated.reverse();
    return [{ name: "", items: [...dated, ...list.filter((s) => !s.published)] }];
  }
  if (key === "reach") return [{ name: "", items: [...list].sort((a, b) => (b.reach?.level ?? 0) - (a.reach?.level ?? 0) || newestFirst(a, b)) }];
  const nameOf = (s: Source) => key === "publisher" ? s.publisher || NONE : key === "kind" ? s.publisherKind || NONE : stanceInfo(s.stance).word;
  const by = new Map<string, Source[]>();
  for (const s of list) by.set(nameOf(s), [...(by.get(nameOf(s)) ?? []), s]);
  const order = ["Supports", "Contradicts", "Complicates", "Neutral"];
  return [...by].map(([name, items]) => ({ name, items: items.sort(newestFirst) })).sort((a, b) =>
    Number(a.name === NONE) - Number(b.name === NONE)
    || (key === "stance" ? order.indexOf(a.name) - order.indexOf(b.name) : b.items.length - a.items.length || a.name.localeCompare(b.name)));
}

export type Piece = { text: string; term?: string };

/**
 * The text split into paragraphs, each into pieces; the first mention of each
 * term in a paragraph carries its id. Longer names win, matches never overlap
 * (so no link inside a link) and never start or end inside a word.
 */
export function linkTerms(text: string, terms: Pick<Term, "id" | "term" | "aliases">[]): Piece[][] {
  const owner = new Map<string, string>();
  for (const t of terms) for (const n of [t.term, ...(t.aliases ?? [])]) if (n.trim()) owner.set(n.trim().toLowerCase(), t.id);
  const names = [...owner.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(/\n{2,}/).map((p) => {
    if (!names.length) return [{ text: p }];
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])`, "giu");
    const out: Piece[] = [], used = new Set<string>();
    let at = 0;
    for (const m of p.matchAll(re)) {
      const id = owner.get(m[0].toLowerCase()) as string;
      if (used.has(id)) continue;
      used.add(id);
      if (m.index > at) out.push({ text: p.slice(at, m.index) });
      out.push({ text: m[0], term: id });
      at = m.index + m[0].length;
    }
    if (at < p.length) out.push({ text: p.slice(at) });
    return out;
  });
}
