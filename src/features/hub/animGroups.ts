/**
 * 🗃 ANIMGROUP (J, 2 Dec 2026: "every animation WITHIN a model so theres no multiple takes of the same animal here, i
 * should be able to hide previous ones especially if we have updated versions now"): the Animations tab as one card per
 * animal. Every set of an animal lives inside its card; sets that are versions of each other ("Takes", "Takes R2" …
 * "Takes R5"; "Round 1", "Round 2") keep only the newest showing, the older ones behind "Show older". Sets with no animal
 * (the movement and combat folders) go on one "Other" card. Pure (types only) so `tests/animgroup.mjs` runs it in Node.
 */
import type { AnimSet, LibModel } from "./hubData";

export type GroupSet = AnimSet & { /** the set's own name inside its card ("Takes R5") */ short: string; family: string; round: number; older: boolean };
export type AnimGroup = { id: string; name: string; kind: "Creature" | "Item" | "Other"; at: number; takes: number; sets: GroupSet[] };

/** "Takes R5" → { family: "takes", round: 5 }; "Round 2" → { family: "", round: 2 }; "Takes" → { family: "takes", round: 1 }. */
export function versionOf(name: string): { family: string; round: number } {
  const m = /^(.*?)\s*\b(?:r|round|v|ver|version|pass|take)\s*(\d+)$/i.exec(name.trim());
  if (m) return { family: m[1]!.trim().toLowerCase(), round: Number(m[2]) };
  return { family: name.trim().toLowerCase(), round: 1 };
}

/** Marks every set that has a newer round of the same family as `older`; newest first, each set once. */
export function markOlder(sets: readonly (AnimSet & { short: string })[]): GroupSet[] {
  const out = sets.map((s) => ({ ...s, ...versionOf(s.short), older: false }));
  const best = new Map<string, (typeof out)[number]>();
  for (const s of out) { const b = best.get(s.family); if (!b || s.round > b.round || (s.round === b.round && s.at > b.at)) best.set(s.family, s); }
  for (const s of out) s.older = best.get(s.family) !== s;
  const seen = new Set<string>();
  return out.filter((s) => !seen.has(s.id) && !!seen.add(s.id)).sort((a, b) => Number(a.older) - Number(b.older) || b.at - a.at);
}

/** One card per animal (its sets inside), the item models that have sets, then one "Other" card for sets with no animal. */
export function groupAnimations(models: readonly LibModel[], animations: readonly AnimSet[]): AnimGroup[] {
  const groups: AnimGroup[] = [];
  const owned = new Set<string>();
  for (const m of models) {
    if (!m.anims.length) continue;
    const sets = markOlder(m.anims.map((a) => ({ ...a, short: a.name })));
    for (const a of m.anims) owned.add(a.id);
    groups.push({ id: m.id, name: m.name, kind: m.kind, at: Math.max(0, ...sets.map((s) => s.at)), takes: sets.reduce((n, s) => n + s.count, 0), sets });
  }
  const loose = animations.filter((a) => !owned.has(a.id));
  if (loose.length) {
    const sets = markOlder(loose.map((a) => ({ ...a, short: a.name })));
    groups.push({ id: "other", name: "Other", kind: "Other", at: Math.max(0, ...sets.map((s) => s.at)), takes: sets.reduce((n, s) => n + s.count, 0), sets });
  }
  return groups.sort((a, b) => Number(a.kind === "Other") - Number(b.kind === "Other") || b.at - a.at);
}

/** The sets a card shows: the newest of each family and not hidden, unless "Show older" is on. */
export function shownSets(g: AnimGroup, hidden: readonly string[], showOlder: boolean): { shown: GroupSet[]; tucked: number } {
  const tuck = (s: GroupSet) => s.older || hidden.includes(s.id);
  const tucked = g.sets.filter(tuck).length;
  return { shown: showOlder ? g.sets : g.sets.filter((s) => !tuck(s)), tucked };
}
