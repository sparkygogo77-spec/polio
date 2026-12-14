/**
 * 🌳 ANIMTREE (J, 13 Dec 2026, his drawing): an animation map that reads left to right. One start, branches that split into
 * other endings, branches that join again. It is laid out in the sandbox world: each place on it is where that clip's loop
 * stands. Pure, so `tests/animtree.mjs` runs it in Node.
 *
 * A place with no clip yet shows its action's icon (`actions.ts`): one icon for the same action on every mob. Walk, run and
 * the like are never places of their own: they are the `inside` of an action. A place names the clip it waits for, so the
 * day the file carries that clip the loop stands there instead of the icon.
 */
export type ActionId = "fleeing" | "hiding" | "eating" | "killing" | "foraging";
export type TreeNode = {
  id: string; label: string; /** along and across, in steps of the grid (across grows toward the viewer) */ at: [number, number];
  /** the clip's name in the map's file */ clip?: string; seconds?: number;
  /** what it is of, for a place with no clip yet */ action?: ActionId;
  /** start: the big one; dot: only a fork or a join; hand: the first-person lab's place */ kind?: "start" | "dot" | "hand";
  says: string;
};
export type TreeEdge = { from: string; to: string };
export type AnimTree = { id: string; name: string; /** the file under the Lanterns models */ file: string; /** the fight's blocks → its size on the map */ scale: number; nodes: TreeNode[]; edges: TreeEdge[] };

const D = "godzilla_trex_";
const E = (line: string): TreeEdge[] => { const s = line.split(" "); return s.slice(1).map((to, i) => ({ from: s[i]!, to })); };

/** Godzilla and the T-rex: it runs, hides or charges; it gets away, breaks free and limps off, or dies. Clips: MOBDUELS. */
export const GODZILLA_TREX: AnimTree = {
  id: "godzilla_trex", name: "Godzilla and T-rex", file: "creatures/_duels/duel_godzilla_trex.glb", scale: 0.07,
  nodes: [
    { id: "meet", label: "They meet", at: [0, 0], clip: `${D}standoff`, seconds: 8.13, kind: "start", says: "The T-rex looks up, and up, and roars. Godzilla stops and looks down." },
    { id: "choice", label: "What it does", at: [1.1, 0], kind: "dot", says: "The T-rex charges, hides or runs." },
    { id: "strike", label: "Charges", at: [2, -1.2], clip: `${D}strike`, seconds: 3.88, says: "It charges the leg and bites the ankle." },
    { id: "hide", label: "Hides", at: [2, 0.4], clip: `${D}hide`, action: "hiding", says: "It gets out of his sight, when its size and the land let it." },
    { id: "flee", label: "Runs", at: [2, 2], clip: `${D}flee`, action: "fleeing", says: "Straight away from him at full pace." },
    { id: "caught", label: "Caught", at: [3.3, -0.4], clip: `${D}grab`, seconds: 4.25, says: "Godzilla has it." },
    { id: "clear", label: "Out of his sight", at: [3.6, 2.2], kind: "dot", says: "He has lost it." },
    { id: "shake", label: "Shaken", at: [4.5, -0.9], clip: `${D}shake`, seconds: 2.38, says: "Held and shaken." },
    { id: "throw", label: "Thrown", at: [5.6, -0.9], clip: `${D}throw`, seconds: 5.58, says: "Thrown across the ground." },
    { id: "kill", label: "Killed", at: [6.7, -0.9], clip: `${D}kill`, seconds: 7.71, says: "Godzilla finishes it." },
    { id: "fall", label: "Falls", at: [7.8, -0.9], clip: `${D}fall`, seconds: 3, says: "The T-rex goes down." },
    { id: "crush", label: "Crushed", at: [5.6, -2.3], clip: `${D}crush`, action: "killing", says: "Flattened under his foot." },
    { id: "victory", label: "Godzilla wins", at: [8.9, -1.4], clip: `${D}victory`, seconds: 8.21, says: "He stands over it and roars." },
    { id: "eat", label: "He eats", at: [10, -1.4], clip: `${D}feed`, action: "eating", says: "The meal." },
    { id: "struggle", label: "Struggles", at: [4.6, 0.8], clip: `${D}struggle`, seconds: 2.21, says: "It kicks in his grip." },
    { id: "breakfree", label: "Breaks free", at: [5.8, 0.8], clip: `${D}breakfree`, seconds: 4.79, says: "It tears itself loose." },
    { id: "limpoff", label: "Limps off", at: [7, 0.8], clip: `${D}limpoff`, seconds: 4.79, says: "Alive, on a bad leg." },
    { id: "away", label: "Back to its day", at: [8.9, 1.4], clip: `${D}forage`, action: "foraging", says: "It got away: it forages again." },
    /* J, same note: the First-person lab gets its place here too. No line to it: what he plays by hand needs no map (23:13) */
    { id: "hand", label: "In your hand", at: [0, 2.2], kind: "hand", says: "The First-person lab: hold the lantern and play its moves." },
  ],
  edges: [
    ...E("meet choice strike caught shake throw kill fall victory eat"), ...E("choice hide caught"), ...E("choice flee caught"), ...E("hide clear"), ...E("flee clear away"),
    ...E("caught crush victory"), ...E("caught struggle breakfree limpoff away"),
  ],
};
export const TREES: AnimTree[] = [GODZILLA_TREX];

export const nodeOf = (t: AnimTree, id: string) => t.nodes.find((n) => n.id === id) ?? null;
export const nextOf = (t: AnimTree, id: string) => t.edges.filter((e) => e.from === id).map((e) => e.to);
export const beforeOf = (t: AnimTree, id: string) => t.edges.filter((e) => e.to === id).map((e) => e.from);
export const startOf = (t: AnimTree) => t.nodes.find((n) => n.kind === "start")!.id;

/** Picked branches at the forks (fork → the place it goes to); a fork with none picked takes its first. */
export type Picks = Record<string, string>;
/** From a place to its ending, by the picked branches. */
export function routeFrom(t: AnimTree, id: string, picks: Picks = {}): string[] {
  const out = [id];
  for (let at = id; out.length <= t.nodes.length; ) { const n = nextOf(t, at); if (!n.length) break; at = n.includes(picks[at] ?? "") ? picks[at]! : n[0]!; out.push(at); }
  return out;
}
/** The whole way through a place: the way he came (`picks` first, else the first way in), then on to the ending. */
export function routeThrough(t: AnimTree, id: string, picks: Picks = {}): string[] {
  const head: string[] = [];
  for (let at = id; head.length <= t.nodes.length; ) { const b = beforeOf(t, at), to = at; if (!b.length) break; const way = (x: string) => (beforeOf(t, x).some((y) => picks[y] === x) ? 2 : 0) + (picks[x] === to ? 1 : 0); at = b.reduce((m, x) => (way(x) > way(m) ? x : m)); head.unshift(at); }
  return [...head, ...routeFrom(t, id, picks)];
}
/** Every way from the start to an ending. */
export function everyRoute(t: AnimTree): string[][] {
  const go = (id: string): string[][] => { const n = nextOf(t, id); return n.length ? n.flatMap((x) => go(x).map((r) => [id, ...r])) : [[id]]; };
  return go(startOf(t));
}
/** How long a place is stayed at when a branch plays: its clip, or a moment for an icon or a fork. */
export const stayOf = (n: TreeNode, length: number | null) => length ?? (n.kind === "dot" ? 0.5 : 1.8);

export const STEP: [number, number] = [11, 8.5];
export type Frame = { x: number; z: number; a: number };
/** A grid place in the world, for a map that starts at (x, z) and runs along heading `a`. */
export function spotAt(f: Frame, at: [number, number]): [number, number] {
  const u = at[0] * STEP[0], v = at[1] * STEP[1], c = Math.cos(f.a), s = Math.sin(f.a);
  return [f.x + u * c - v * s, f.z + u * s + v * c];
}
/** The flattest dry way to lay it, out of sixteen headings and four distances round `base`: a step too high to walk up on a path counts most. `height` is null off the land. */
export function bestFrame(t: AnimTree, base: [number, number], height: (x: number, z: number) => number | null, wet: (x: number, z: number) => boolean): Frame {
  let best: Frame = { x: base[0] + 10, z: base[1], a: 0 }, least = Infinity;
  for (let i = 0; i < 64; i++) {
    const a = ((i % 16) / 16) * Math.PI * 2, out = 10 + Math.floor(i / 16) * 14, f = { x: base[0] + Math.cos(a) * out, z: base[1] + Math.sin(a) * out, a };
    let cost = 0, last: number | null = null;
    for (const n of t.nodes) {
      const [x, z] = spotAt(f, n.at), y = height(x, z);
      if (y === null) cost += 60; else { if (last !== null) cost += Math.abs(y - last); last = y; }
      if (wet(x, z)) cost += 40;
    }
    for (const e of t.edges) {
      if (cost >= least) break;
      const [x, z] = spotAt(f, nodeOf(t, e.from)!.at), [u, v] = spotAt(f, nodeOf(t, e.to)!.at), n = Math.ceil(Math.hypot(u - x, v - z));
      for (let k = 0, was: number | null = null; k <= n; k++) { const y = height(x + ((u - x) * k) / n, z + ((v - z) * k) / n); if (y !== null && was !== null && Math.abs(y - was) > 1.05) cost += 8 * Math.abs(y - was); was = y; }
    }
    if (cost < least - 1e-6) { least = cost; best = f; }
  }
  return best;
}
