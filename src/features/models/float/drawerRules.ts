/**
 * 🗂 RATEDRAWER (J, 17 Dec 2026): the rules of the rate drawer and the change boxes, with no imports so Node runs them
 * (tests/ratedrawer-rules.mjs).
 *
 *   versions   the take's own round and the rounds before it in the same chat about the same thing, newest first;
 *              past the last 5 they are pruned from view (kept on disk, one press shows them)
 *   changes    what is new on this take, one box each: the chat's `fresh` words, else its `diff`, else what only it says
 *   the part   the mesh a change names, by the words they share ("longer barrel" lights `m16_barrel`)
 */

export interface DrawerOption { key: string; label: string; model?: string; glb?: string; desc?: string; why?: string; gives?: string; fresh?: string; diff?: { says: string; box?: [number, number, number, number] }[] }
export interface DrawerRound { id: string; lane?: string; title: string; at?: string; options: DrawerOption[] }
export interface Version { round: string; title: string; at: string; key: string; label: string; name: string; url: string; current: boolean }
export interface Change { says: string; box?: [number, number, number, number] }

/** Versions shown before "older" (J: "prune old version"). */
export const KEEP_VERSIONS = 5;

const STOP = new Set(["the", "and", "for", "with", "its", "his", "her", "now", "new", "more", "less", "than", "from", "into", "onto", "that", "this", "one", "two", "all", "are", "was", "has", "had", "take", "round", "option", "model", "redo", "redone", "made", "make", "same", "like", "real", "look", "looks", "part", "parts", "side", "each", "every", "over", "under", "back", "front", "top", "left", "right"]);

/** Words worth matching: lower case, 3 letters or more, no small words. */
export function words(s: string): string[] {
  return (s.toLowerCase().replace(/([a-z])([A-Z])/g, "$1 $2").match(/[a-z][a-z0-9]{2,}/g) ?? []).filter((w) => !STOP.has(w));
}

const bare = (s: string) =>
  (s.split(/[\\/]/).pop() ?? s)
    .replace(/\?.*$/, "")
    .replace(/\s+sandbox$/i, "")
    .replace(/\.(glb|gltf|blend|fbx|obj)$/i, "")
    .trim()
    .toLowerCase();

/** The round and option naming this take, as roundmix's roundOfTake. */
export function findTake<R extends DrawerRound>(rounds: readonly R[], name: string): { round: R; option: DrawerOption } | null {
  const want = bare(name);
  if (!want) return null;
  for (const round of rounds) for (const option of round.options ?? []) {
    if ((option.model && bare(option.model) === want) || (option.glb && bare(option.glb) === want)) return { round, option };
  }
  return null;
}

/** Is round `b` about the same thing as `a`: the same chat, and a title word in common (or a model file stem in common)? */
export function sameThing(a: DrawerRound, b: DrawerRound): boolean {
  if (a.id === b.id) return true;
  if (!a.lane || a.lane !== b.lane) return false;
  /* A file stem is the model name less its last word ("m16_rear_c" → "m16_rear"), so takes of one model meet and two models of one chat do not. */
  const wa = new Set(words(a.title)), stems = (r: DrawerRound) => new Set(r.options.map((o) => bare(o.model ?? o.glb ?? "").split(/[_\-\s]/).slice(0, -1).join("_")).filter((x) => x.length > 2));
  if (words(b.title).some((w) => wa.has(w))) return true;
  const sa = stems(a);
  return [...stems(b)].some((x) => sa.has(x));
}

/**
 * Every version of this take newest first: each round about the same thing (newest `at` first; a round without `at`
 * keeps its place in the feed, which lists newest first), and in a round its options last-made first. `take(o)` gives
 * the option's model (name and url) or null when it has none.
 */
export function versionsOf<R extends DrawerRound>(rounds: readonly R[], name: string, take: (o: DrawerOption) => { name: string; url: string } | null): Version[] {
  const hit = findTake(rounds, name);
  if (!hit) return [];
  const family = rounds.map((r, i) => ({ r, i })).filter(({ r }) => sameThing(hit.round, r));
  family.sort((x, y) => {
    const tx = Date.parse(x.r.at ?? ""), ty = Date.parse(y.r.at ?? "");
    if (Number.isFinite(tx) && Number.isFinite(ty) && tx !== ty) return ty - tx;
    return x.i - y.i;
  });
  const out: Version[] = [];
  for (const { r } of family) {
    for (const o of [...r.options].reverse()) {
      const t = take(o);
      if (!t) continue;
      out.push({ round: r.id, title: r.title, at: r.at ?? "", key: o.key, label: o.label, name: t.name, url: t.url, current: r.id === hit.round.id && o.key === hit.option.key });
    }
  }
  return out;
}

/** The versions in view: the newest `keep`, plus the current one when it is older (never hidden while open). */
export function shownVersions(all: readonly Version[], older: boolean, keep = KEEP_VERSIONS): { shown: Version[]; hidden: number } {
  if (older || all.length <= keep) return { shown: [...all], hidden: 0 };
  const shown = all.slice(0, keep);
  const cur = all.findIndex((v) => v.current);
  if (cur >= keep) shown.push(all[cur]!);
  return { shown, hidden: all.length - shown.length };
}

/** Phrases of a sentence: split at sentence ends, semicolons, " · ", and list commas. */
function phrases(s: string): string[] {
  return s.split(/(?<=[.!?])\s+|;\s+|\s+·\s+|\n+|,\s+(?=[A-Za-z])/).map((x) => x.trim().replace(/[.!?]+$/, "")).filter((x) => x.length > 2);
}

/**
 * What is new on this take, one box each (6 at most): the chat's `fresh` ("what is new on it"), else its `diff`, else
 * the phrases of its words no other option of the round has.
 */
export function changesOf(round: DrawerRound | null | undefined, option: DrawerOption | null | undefined): Change[] {
  if (!round || !option) return [];
  if (option.fresh && option.fresh.trim()) return phrases(option.fresh).slice(0, 6).map((says) => ({ says }));
  if (option.diff && option.diff.length) return option.diff.filter((d) => d && d.says).slice(0, 6).map((d) => ({ says: d.says, ...(d.box ? { box: d.box } : {}) }));
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const others = round.options.filter((o) => o.key !== option.key).map((o) => norm(o.desc ?? o.why ?? o.gives ?? ""));
  if (!others.length) return [];
  return phrases(option.desc ?? option.why ?? option.gives ?? "").filter((p) => !others.some((w) => w.includes(norm(p)))).slice(0, 6).map((says) => ({ says }));
}

/**
 * The parts a change names, best first: each mesh name scored by the change's words it holds (a whole word counts
 * double, a word's stem of 4+ letters once: "barrels" finds "barrel"). Empty when no word meets a name.
 */
export function partsFor(says: string, meshes: readonly string[]): string[] {
  const want = words(says);
  if (!want.length) return [];
  const scored = meshes.map((m) => {
    const ws = words(m.replace(/[_.\-]+/g, " "));
    let score = 0;
    for (const w of want) {
      if (ws.includes(w)) score += 2;
      else if (w.length >= 4 && ws.some((x) => x.length >= 4 && (x.startsWith(w.slice(0, -1)) || w.startsWith(x.slice(0, -1))))) score += 1;
    }
    return { m, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0]?.score ?? 0;
  return scored.filter((x) => x.score === top).map((x) => x.m);
}
