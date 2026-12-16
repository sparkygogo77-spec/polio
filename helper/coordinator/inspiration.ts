/**
 * ♊ NEONLEAD (J, 16 Dec: "make sure neon can access whta it needs to and the images ive imported as inspiration esp for
 * the ring"): the pictures J gave as inspiration, found by subject, so Neon attaches them to what it sends.
 *
 *   · agents/neon/inspiration/<subject>/…: J's own pictures by subject (ring, lantern, a mob's name, a gun's name). A
 *     picture dropped in a folder named after what it shows is attached from then on.
 *   · handovers/open/<lane>/refs/…: the references chats work from (FEEDIN 3), by the lane's name and the file's words.
 *   · pictures J attached to earlier design requests (agents/ext/nano/waiting/sent/*.json), by the request's title.
 * A request is matched by its words: a picture whose subject words appear in it is attached, best matches first.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";

export type Inspiration = { abs: string; subject: string; words: string[]; from: "inspiration" | "refs" | "request" };
const PICTURE = /\.(png|jpe?g|webp)$/i;
const MAX_BYTES = 15 << 20;
const STOP = new Set(["the", "and", "for", "with", "this", "that", "from", "into", "make", "made", "real", "new", "all", "one", "two", "png", "jpg", "jpeg", "webp", "edit", "model", "picture", "image", "design", "designs", "nine", "take", "round", "view", "views", "sheet", "reference", "references", "references", "gun", "mob"]);
/** Words of a text: lower case, 3+ letters, plural -s dropped, no filler. */
export function wordsOf(text: string): string[] {
  const out = new Set<string>();
  for (const w of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (w.length < 3 || /^\d+$/.test(w) || STOP.has(w)) continue;
    out.add(w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  }
  return [...out];
}
const ls = (d: string) => { try { return readdirSync(d); } catch { return []; } };
const ok = (f: string) => { try { const s = statSync(f); return s.isFile() && s.size <= MAX_BYTES; } catch { return false; } };

/** Every inspiration picture on this PC that Neon may attach. */
export function inspirations(pleo: string): Inspiration[] {
  const out: Inspiration[] = [];
  const own = join(pleo, "agents", "neon", "inspiration");
  for (const subject of ls(own)) {
    const dir = join(own, subject);
    const walk = (d: string, depth: number) => { for (const n of ls(d)) { const f = join(d, n); if (PICTURE.test(n) && ok(f)) out.push({ abs: f, subject, words: wordsOf(`${subject} ${n}`), from: "inspiration" }); else if (depth < 2 && !n.includes(".")) walk(f, depth + 1); } };
    walk(dir, 0);
  }
  const open = join(pleo, "handovers", "open");
  for (const lane of ls(open)) {
    const dir = join(open, lane, "refs");
    for (const n of ls(dir)) { const f = join(dir, n); if (PICTURE.test(n) && ok(f)) out.push({ abs: f, subject: lane, words: wordsOf(`${lane} ${n}`), from: "refs" }); }
  }
  const sent = join(pleo, "agents", "ext", "nano", "waiting", "sent");
  for (const n of ls(sent)) {
    if (!n.endsWith(".json")) continue;
    try {
      const j = JSON.parse(readFileSync(join(sent, n), "utf8")) as { title?: string; pictures?: string[]; from?: string };
      if (j.from === "neon-mobs" || j.from === "neon-guns") continue; // Neon's own requests are not J's inspiration
      for (const p of j.pictures ?? []) { if (typeof p === "string" && PICTURE.test(p) && ok(p)) out.push({ abs: p, subject: j.title ?? basename(p), words: wordsOf(`${j.title ?? ""} ${basename(p)}`), from: "request" }); }
    } catch { /* a half-written file */ }
  }
  const seen = new Set<string>();
  return out.filter((x) => { const k = x.abs.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** The inspiration pictures for a request's words, best first: J's own folder before refs before older requests. */
export function inspirationFor(pleo: string, text: string, max = 3, all: Inspiration[] = inspirations(pleo)): Inspiration[] {
  const want = new Set(wordsOf(text));
  if (!want.size || max <= 0) return [];
  const rank = { inspiration: 3, refs: 2, request: 1 } as const;
  return all.map((x) => ({ x, hit: x.words.filter((w) => want.has(w)).length, subj: wordsOf(x.subject).some((w) => want.has(w)) }))
    .filter((s) => s.subj)
    .sort((a, b) => b.hit - a.hit || rank[b.x.from] - rank[a.x.from])
    .slice(0, max).map((s) => s.x);
}
