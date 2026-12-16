/**
 * 🧩 UIEDITOR (J, 16 Nov: "select and reduce to a small area for changes that arent limited to strokes just re
 * arrangement"; his Gemini pack's Phase 3): what J rearranged, as a compact patch spec a chat applies in one turn.
 *
 * Before and after boxes are paired by id. Only boxes that changed go in: moved, resized or removed, with the
 * geometry before and after, where it comes from (MEASURED / DOM / VISION) and its file:line when known. The words
 * a chat reads are one lead sentence and one line of JSON; nothing else.
 * Pure: node tests import it as it is.
 */
import type { Box, Source, Tokens } from "./uiTree";

export interface SpecBox extends Box { id: string; name: string; source: Source; where?: string; parent?: string | null }
export type Did = "move" | "resize" | "remove";
export interface Change {
  id: string; name: string; source: Source; where?: string; did: Did[];
  /** [x, y, w, h] before, and after (null when removed). */
  b: [number, number, number, number]; a: [number, number, number, number] | null;
}
export interface PatchSpec { v: 1; what: string; size?: [number, number]; changes: Change[]; tokens?: Partial<Tokens> }

const g = (b: Box): [number, number, number, number] => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)];

/** The changes between two sets of boxes (paired by id), in the order of `before`. A move under `slop` px is not one. */
export function patchSpec(what: string, before: readonly SpecBox[], after: readonly SpecBox[], opts: { size?: [number, number]; tokens?: Partial<Tokens>; slop?: number } = {}): PatchSpec {
  const slop = opts.slop ?? 1;
  const now = new Map(after.map((b) => [b.id, b]));
  const changes: Change[] = [];
  for (const was of before) {
    const is = now.get(was.id);
    const base = { id: was.id, name: was.name || was.id, source: was.source, ...(was.where ? { where: was.where } : {}) };
    if (!is) { changes.push({ ...base, did: ["remove"], b: g(was), a: null }); continue; }
    const did: Did[] = [];
    if (Math.abs(is.x - was.x) > slop || Math.abs(is.y - was.y) > slop) did.push("move");
    if (Math.abs(is.w - was.w) > slop || Math.abs(is.h - was.h) > slop) did.push("resize");
    if (did.length) changes.push({ ...base, did, b: g(was), a: g(is) });
  }
  /* A parent and all its children moved the same way: only the parent is said (the children went with it). */
  const moved = new Map(changes.filter((c) => c.a && c.did.length === 1 && c.did[0] === "move").map((c) => [c.id, [c.a![0] - c.b[0], c.a![1] - c.b[1]] as const]));
  const parentOf = new Map(before.map((b) => [b.id, b.parent ?? null]));
  const kept = changes.filter((c) => {
    const d = moved.get(c.id);
    if (!d) return true;
    const dot = c.id.lastIndexOf(".");
    const parent = parentOf.get(c.id) ?? (dot > 0 ? c.id.slice(0, dot) : null);
    const pd = parent ? moved.get(parent) : undefined;
    return !(pd && pd[0] === d[0] && pd[1] === d[1]);
  });
  return { v: 1, what, ...(opts.size ? { size: opts.size } : {}), changes: kept, ...(opts.tokens && Object.keys(opts.tokens).length ? { tokens: opts.tokens } : {}) };
}

/** The spec as a chat reads it: one lead sentence, then one line of JSON. Empty when nothing changed. */
export function specText(s: PatchSpec): string {
  if (!s.changes.length) return "";
  const tied = s.changes.filter((c) => c.where && !c.where.startsWith("uia")).length;
  const lead = `Patch spec (${s.changes.length} change${s.changes.length === 1 ? "" : "s"} to ${s.what}${tied ? `, ${tied} tied to file:line` : ""}; boxes are [x,y,w,h] in its pixels, b = before, a = after, a null = remove): apply each to its code.`;
  return `${lead}\n${JSON.stringify(s)}`;
}

/** The plain moves in a few words each (for a hover or a toast). */
export function specWords(s: PatchSpec): string[] {
  return s.changes.map((c) => {
    if (!c.a) return `remove "${c.name}"`;
    const out: string[] = [];
    const dx = c.a[0] - c.b[0], dy = c.a[1] - c.b[1];
    if (c.did.includes("move")) out.push(`move "${c.name}" ${[dx ? `${Math.abs(dx)} px ${dx > 0 ? "right" : "left"}` : "", dy ? `${Math.abs(dy)} px ${dy > 0 ? "down" : "up"}` : ""].filter(Boolean).join(" and ")}`);
    if (c.did.includes("resize")) out.push(`resize "${c.name}" ${c.b[2]}×${c.b[3]} → ${c.a[2]}×${c.a[3]}`);
    return out.join(", ");
  });
}

/** The source a part's code tie gives it: a file and line is MEASURED, a selector or automation id is DOM, none is VISION. */
export const sourceOf = (where: string | undefined, live: boolean): Source => (where && /\.\w+:\d+/.test(where) ? "MEASURED" : live || where ? "DOM" : "VISION");
