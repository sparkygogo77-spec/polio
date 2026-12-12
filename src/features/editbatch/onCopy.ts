/**
 * 🧮 EDITBATCH: dropping a part beside one J has already moved. Mark up leaves the page as it was and shows a moved part
 * as a copy where it was let go; a drop on that copy means "beside it, where it goes", not "beside whatever is
 * underneath", and the new move builds on the one that put the copy there.
 */
import type { Edit, MoveEdit } from "../markup/edits.ts";
import { nameOf } from "../markup/edits.ts";
import type { Over } from "../markup/moves.ts";
import type { Pt } from "../markup/geometry.ts";
import { refOf } from "./batch.ts";

export function onCopy(edits: readonly Edit[], x: number, y: number, moving: { id?: number; ref: string }, el: Element): { over: Over; by: number } | null {
  const hit = [...edits].reverse().find((e): e is MoveEdit => {
    if (e.kind !== "move" || e.id === moving.id || refOf(e.target) === moving.ref || !within(e, [x, y])) return false;
    return !waits(edits, e.id, moving.id);
  });
  if (!hit) return null;
  const b = hit.drop, across = b.w <= b.h * 4, t = 3;
  const relation = (across ? x < b.x + b.w / 2 : y < b.y + b.h / 2) ? "before" as const : "after" as const;
  const line = across ? { x: relation === "before" ? b.x - t : b.x + b.w, y: b.y, w: t, h: b.h } : { x: b.x, y: relation === "before" ? b.y - t : b.y + b.h, w: b.w, h: t };
  /* The row is the one the copy goes to, worked out when the edits are played. */
  const part = { ...hit.target, row: undefined };
  return { by: hit.id, over: { el, part, relation, line, words: `${relation} "${nameOf(hit.target)}" (where it moves to)` } };
}
const within = (e: MoveEdit, [x, y]: Pt) => x >= e.drop.x && x <= e.drop.x + e.drop.w && y >= e.drop.y && y <= e.drop.y + e.drop.h;
/** Whether edit `id` waits on `dep`, directly or through others: a drop on its copy would be a loop. */
function waits(edits: readonly Edit[], id: number, dep: number | undefined, seen = new Set<number>()): boolean {
  if (dep === undefined || seen.has(id)) return false;
  seen.add(id);
  return !!edits.find((e) => e.id === id)?.after.some((a) => a === dep || waits(edits, a, dep, seen));
}
