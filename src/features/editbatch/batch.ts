/**
 * 🧮 EDITBATCH: MANY EDITS AT ONCE, SOME OF WHICH BUILD ON OTHERS (J, 16 Nov 2026: "the most optimal submission or
 * prompt pathways for multiple edits even though some are contingent or will change after another").
 *
 * Mark up's edits are drawn on a page that never changes, so edit 4 can name a place edit 2 has already changed. Here:
 *   - an edit that builds on another sits under it (`treeOf`, `settle`): the list order is the order to do them in;
 *   - an edit drawn on something an earlier edit put there is put under that edit by itself (`linksOf`);
 *   - the edits are played one after another over the rows of parts they touch (`play`), so the words a chat reads
 *     say what stands where after each one ("Then "Header" reads: Logo · Menu · Search").
 *
 * Nothing of the page is in here, so a check can run it on its own. How the ways of sending compared, on a real
 * test: handovers/open/editbatch.md.
 */
import { doOrder, isPartEdit, nameOf, type Edit, type Part } from "../markup/edits.ts";
import type { Box } from "../markup/geometry.ts";
import type { Registered } from "../markup/register.ts";

/** One part in a row: how it is pointed at, and its name. */
export type Seat = { ref: string; name: string };
/** The parts beside each other in one holder, in reading order, as they stood when the edit was drawn. */
export type Row = { in: string; inName: string; seats: Seat[] };

/** How a part is pointed at: its node id on the board, else its own attribute, else its words. */
export const refOf = (p: Pick<Registered, "nodeId" | "attr" | "name" | "text" | "tag">) => p.nodeId ?? p.attr ?? p.name ?? p.text ?? p.tag;

/* ---------------------------------------------------------------- what sits under what */

type Linked = Pick<Edit, "id" | "after">;
export type Placed = { id: number; depth: number; parent: number | null };

/** The edits in the order to do them, each under the last of the edits it waits for. */
export function treeOf(edits: readonly Linked[]): Placed[] {
  const order = doOrder(edits).map((i) => edits[i]!);
  const at = new Map(order.map((e, i) => [e.id, i]));
  const deps = new Map(order.map((e) => [e.id, e.after.filter((a) => at.has(a) && at.get(a)! < at.get(e.id)!)]));
  const parent = new Map<number, number | null>(order.map((e) => [e.id, deps.get(e.id)!.reduce<number | null>((p, a) => (p === null || at.get(a)! > at.get(p)! ? a : p), null)]));
  const walk = () => {
    const out: Placed[] = [];
    const go = (p: number | null, depth: number) => { for (const e of order) if (parent.get(e.id) === p) { out.push({ id: e.id, depth, parent: p }); go(e.id, depth + 1); } };
    go(null, 0);
    return out;
  };
  /* An edit waiting for two others must come after both: where its place under one puts it before the other, it goes under the other. */
  for (let tries = 0; tries <= edits.length; tries++) {
    const out = walk(), seen = new Set<number>();
    let wrong: [number, number] | null = null;
    for (const p of out) { const late = deps.get(p.id)!.find((a) => !seen.has(a)); if (late !== undefined) { wrong = [p.id, late]; break; } seen.add(p.id); }
    if (!wrong) return out;
    parent.set(wrong[0], wrong[1]);
  }
  return order.map((e) => ({ id: e.id, depth: 0, parent: null }));
}

/** The list in that order; the same list when it already is. */
export function settle<T extends Linked>(edits: T[]): T[] {
  if (!edits.some((e) => e.after.length)) return edits;
  const tree = treeOf(edits);
  return tree.every((p, i) => edits[i]!.id === p.id) ? edits : tree.map((p) => edits.find((e) => e.id === p.id)!);
}

/** An edit and everything under it. */
const blockOf = (tree: readonly Placed[], id: number) => {
  const i = tree.findIndex((p) => p.id === id);
  if (i < 0) return [];
  let j = i + 1;
  while (j < tree.length && tree[j]!.depth > tree[i]!.depth) j++;
  return tree.slice(i, j).map((p) => p.id);
};

/**
 * A row dragged: `id`, with what is under it, put at place `to` among the other rows, `steps` further in (or, below
 * zero, out) than it was. It goes no deeper than under the row above it, and no shallower than the row after it, so
 * the list comes out as J saw it while dragging.
 */
export function dragged<T extends Linked>(edits: readonly T[], id: number, to: number, steps: number): T[] {
  const tree = treeOf(edits), block = blockOf(tree, id), me = tree.find((p) => p.id === id);
  if (!me) return [...edits];
  const rest = tree.filter((p) => !block.includes(p.id)), i = Math.max(0, Math.min(rest.length, to));
  const above = rest[i - 1], below = rest[i];
  const depth = Math.max(below?.depth ?? 0, Math.min(above ? above.depth + 1 : 0, me.depth + steps));
  let parent: number | null = null;
  for (let j = i - 1, d = depth - 1; j >= 0 && d >= 0; j--) if (rest[j]!.depth === d) { parent = rest[j]!.id; break; }
  const ids = [...rest.slice(0, i).map((p) => p.id), ...block, ...rest.slice(i).map((p) => p.id)];
  const list = ids.map((x) => edits.find((e) => e.id === x)!).map((e) => (e.id === id && parent !== me.parent ? { ...e, after: parent === null ? [] : [parent] } : e));
  return settle(list);
}

/* ---------------------------------------------------------------- what builds on what, by itself */

const mid = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const;
const holds = (b: Box, [x, y]: readonly [number, number]) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const spanOf = (e: Edit): Box => {
  if (e.kind === "move" || e.kind === "swap") return e.drop;
  if (e.kind !== "stroke") return e.box;
  const xs = e.points.map((p) => p[0]), ys = e.points.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
const hasTarget = (e: Edit): e is Extract<Edit, { target: Part }> => e.kind === "move" || e.kind === "swap" || isPartEdit(e);

/** Where an edit sits on something an earlier edit put there: on a part it moved ("moved"), or in a space it made ("new"). */
export function standsOn(e: Edit, on: Edit): "moved" | "new" | null {
  const at = mid(spanOf(e));
  if (on.kind === "create" && e.kind !== "create") return holds(on.box, at) ? "new" : null;
  if (on.kind === "move" && (e.kind === "stroke" || e.kind === "area")) return holds(on.drop, at) ? "moved" : null;
  return null;
}

/** The earlier edits a new one builds on: one that changed the same part, moved what it is drawn on, or made the space it lands in. */
export function linksOf(e: Edit, earlier: readonly Edit[]): number[] {
  if (e.said) return [];
  const same = hasTarget(e) ? [...earlier].reverse().find((a) => hasTarget(a) && !a.said && a.kind !== "remove" && refOf(a.target) === refOf(e.target)) : undefined;
  const stood = [...earlier].reverse().find((a) => !a.said && standsOn(e, a));
  return [...new Set([same?.id, stood?.id].filter((x): x is number => x !== undefined))];
}

/** The list after a change: edits that are new in it are put under what they build on, then every edit in its place. */
export function arranged(next: Edit[], was: readonly Edit[]): Edit[] {
  const had = new Set(was.map((e) => e.id));
  const linked = next.map((e, i) => {
    if (had.has(e.id) || e.after.length || !was.length) return e;
    const after = linksOf(e, next.slice(0, i));
    /* A circle or an area on the copy of a moved part is about that part, not about what the copy covers. */
    const on = next.find((x) => after.includes(x.id) && standsOn(e, x) === "moved");
    const about = on?.kind === "move" && (e.kind === "stroke" || e.kind === "area") ? { elements: [on.target], ...(e.kind === "stroke" ? { near: [] } : {}) } : {};
    return after.length ? { ...e, ...about, after } as Edit : e;
  });
  return settle(linked.some((e, i) => e !== next[i]) ? linked : next);
}

/* ---------------------------------------------------------------- playing the edits, one after another */

/** `first`: where the part stood when Mark up opened. `left`: it is gone from here, its place kept, as "before X" drawn on X's
 *  old place still means that place; `by`: the edit that took it. `slot`: a swap put this part in that part's place. */
type Held = Seat & { first?: boolean; left?: boolean; by?: number; slot?: string };
type State = Map<string, { name: string; seats: Held[] }>;
export type Step = { id: number; depth: number; parent: number | null; then: string[]; now?: string; stood?: { name: string; by: number } };

const rowsIn = (e: Edit): Row[] => [
  ...(hasTarget(e) && e.target.row ? [e.target.row] : []),
  ...(e.kind === "swap" && e.other.row ? [e.other.row] : []),
  ...(e.kind === "move" && e.landing.row ? [e.landing.row] : []),
];
const unique = (r: Row) => new Set(r.seats.map((s) => s.ref)).size === r.seats.length;

function startOf(edits: readonly Edit[]): State {
  const s: State = new Map();
  for (const r of edits.flatMap(rowsIn)) {
    if (!unique(r) || (s.get(r.in)?.seats.length ?? -1) >= r.seats.length) continue;
    s.set(r.in, { name: r.inName, seats: r.seats.map((x) => ({ ...x, first: true })) });
  }
  return s;
}
const find = (s: State, ref: string, left = false): [string, number] | null => {
  for (const [k, r] of s) { const i = r.seats.findIndex((x) => x.ref === ref && !!x.left === left); if (i >= 0) return [k, i]; }
  return null;
};
const standing = (s: State, key: string) => s.get(key)!.seats.filter((x) => !x.left);

const clip = (n: string) => (n.length > 28 ? `${n.slice(0, 27)}…` : n);
/** One row in words, the part that changed in the middle of it when the row is long. */
function rowSay(s: State, key: string, about?: string): string {
  const all = standing(s, key), name = s.get(key)!.name;
  const head = name ? `"${name}" reads` : "the page reads";
  if (!all.length) return `${name ? `"${name}"` : "the page"} is empty`;
  const i = Math.max(0, all.findIndex((x) => x.ref === about)), from = all.length > 9 ? Math.max(0, Math.min(all.length - 7, i - 3)) : 0, to = all.length > 9 ? from + 7 : all.length;
  return `${head}: ${from ? "… · " : ""}${all.slice(from, to).map((x) => clip(x.name)).join(" · ")}${to < all.length ? " · …" : ""}${all.length > 9 ? ` (${all.length} in all)` : ""}`;
}

/** Plays the edits in order. Each step says which rows it changed and how they read then; a part whose place an earlier edit changed says its place `now`. */
export function play(edits: readonly Edit[]): { steps: Step[]; end: string[] } {
  const s = startOf(edits), first = new Map([...s].map(([k]) => [k, standing(s, k).map((x) => x.ref)]));
  const touched = new Set<string>();
  const steps = treeOf(edits).map((p) => {
    const e = edits.find((x) => x.id === p.id)!, step: Step = { ...p, then: [] };
    if (!hasTarget(e) || e.said) return step;
    const ref = refOf(e.target), here = find(s, ref);
    if (here && first.get(here[0])) {
      const i = standing(s, here[0]).findIndex((x) => x.ref === ref), was = e.target.row;
      const before = was ? was.seats.findIndex((x) => x.ref === ref) : -1;
      if (was && before >= 0 && (was.in !== here[0] || before !== i)) { const r = s.get(here[0])!; step.now = `${i + 1} of ${standing(s, here[0]).length}${r.name ? ` in "${r.name}"` : " on the page"}`; }
    }
    const changed: string[] = [];
    if (e.kind === "rename") {
      if (here) { const x = s.get(here[0])!.seats[here[1]]!; x.name = x.name.includes(e.from) ? x.name.replace(e.from, e.to) : x.name; if (x.name.includes(e.to)) changed.push(here[0]); }
    } else if (e.kind === "remove") {
      if (here) { Object.assign(s.get(here[0])!.seats[here[1]]!, { left: true, by: e.id }); changed.push(here[0]); }
    } else if (e.kind === "swap") {
      const there = find(s, refOf(e.other));
      if (here && there) {
        const a = s.get(here[0])!.seats, b = s.get(there[0])!.seats, x = a[here[1]]!, y = b[there[1]]!;
        for (const z of [x, y]) Object.assign(z, { left: true, by: e.id });
        a.splice(a.indexOf(x) + 1, 0, { ref: y.ref, name: y.name, slot: x.slot ?? x.ref });
        b.splice(b.indexOf(y) + 1, 0, { ref: x.ref, name: x.name, slot: y.slot ?? y.ref });
        changed.push(here[0], ...(there[0] !== here[0] ? [there[0]] : []));
      }
    } else if (e.kind === "move") {
      const spot = e.landing.relation === "inside" ? e.landing.beside : { relation: e.landing.relation, of: e.landing.of };
      /* Under the edit that moved it, "after X" is X's new place; drawn on X's old place, it is the place X left. */
      const follows = spot ? edits.some((x) => e.after.includes(x.id) && hasTarget(x) && refOf(x.target) === spot.of) : false;
      const to = !spot ? (s.has(e.landing.of) ? ([e.landing.of, s.get(e.landing.of)!.seats.length - 1] as [string, number]) : null)
        : follows ? find(s, spot.of) : e.landing.row && s.has(e.landing.row.in) ? (() => { const k = e.landing.row!.in, j = s.get(k)!.seats.findIndex((x) => x.first && x.ref === spot.of); return j < 0 ? null : ([k, j] as [string, number]); })() : find(s, spot.of);
      if (here && to) {
        const seat = s.get(here[0])!.seats[here[1]]!, anchor = s.get(to[0])!.seats[to[1]];
        Object.assign(seat, { left: true, by: e.id });
        const list = s.get(to[0])!.seats;
        let at = anchor ? list.indexOf(anchor) + (spot?.relation === "before" ? 0 : 1) : 0;
        if (anchor?.left && spot) {
          if (spot.relation === "after") while (list[at] && (list[at]!.slot ?? "") === anchor.ref) at++;
          if (anchor.by !== undefined && anchor.by !== e.id) step.stood = { name: anchor.name, by: anchor.by };
        }
        list.splice(at, 0, { ref, name: seat.name });
        changed.push(to[0], ...(here[0] !== to[0] ? [here[0]] : []));
      }
    }
    for (const k of changed) touched.add(k);
    step.then = changed.map((k) => rowSay(s, k, ref));
    return step;
  });
  return { steps, end: [...touched].map((k) => rowSay(s, k)) };
}

/** Whether the words should carry the steps: more than one edit, and one of them changes what another stands on. */
export function buildsOn(edits: readonly Edit[]): boolean {
  if (edits.length < 2) return false;
  if (edits.some((e) => e.after.length)) return true;
  const rows = edits.filter((e) => e.kind === "move" || e.kind === "swap" || e.kind === "remove").flatMap((e) => [...new Set(rowsIn(e).map((r) => r.in))]);
  return new Set(rows).size < rows.length;
}

export const ORDER_HEAD = "Do these from the top down. An indented edit builds on the one above it.";
const THEN_HEAD = " \"Then\" is how the parts stand right after that edit.";

/** What an edit stands on, when that is something an earlier edit put there. */
function standWords(e: Edit, edits: readonly Edit[], nOf: (id: number) => number): string {
  for (const id of e.after) {
    const on = edits.find((x) => x.id === id), how = on && standsOn(e, on);
    if (how === "moved") return ` (where #${nOf(id)} puts it)`;
    if (how === "new") return ` (in the new space of #${nOf(id)})`;
  }
  return "";
}

/** The edits as a chat reads them: `line` gives an edit's own words. */
export function batchWords(edits: readonly Edit[], line: (e: Edit) => string, nOf: (id: number) => number): string {
  const { steps, end } = play(edits);
  const out = [`${ORDER_HEAD}${steps.some((s) => s.then.length) ? THEN_HEAD : ""}`];
  for (const p of steps) {
    const e0 = edits.find((x) => x.id === p.id)!, pad = "   ".repeat(p.depth);
    /* Beside the part's own name: put at the line's end, a chat in the trial took it for the place it goes to. */
    const e = p.now && hasTarget(e0) ? ({ ...e0, target: { ...e0.target, place: `${e0.target.place ? `${e0.target.place}, ` : ""}by now ${p.now}` } } as Edit) : e0;
    out.push(`${pad}${nOf(p.id)}. ${line(e)}${standWords(e, edits, nOf)}${p.stood ? ` (the place where "${p.stood.name}" stood before #${nOf(p.stood.by)})` : ""}`);
    if (p.then.length) out.push(`${pad}   Then ${p.then.join("; ")}`);
  }
  if (end.length) out.push(`At the end: ${end.join("; ")}`);
  return out.join("\n");
}
