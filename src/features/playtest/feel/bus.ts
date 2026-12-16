/**
 * 🫨 FEELPACK (J, 16 Dec 2026: "gunplay that rivals the best", Doom done, the lantern's constructs): the one way a gun,
 * a Doom power or a construct tells the view it happened, without knowing which Play is running. A post waits here a
 * moment; every running feel (`FeelWatch.tick`) takes the posts it has not seen, so the sandbox walk, Play and the fly
 * camera each feel it once, and a Play that is not running never feels an old one when it starts.
 *
 * No imports: tests run it in Node.
 */
export type Posted = { seq: number; at: number; kind: string; strength: number; side: number };

/** Posts older than this are dropped unfelt (ms). */
export const KEEP_MS = 400;
const list: Posted[] = [];
let seq = 0;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Tell every running feel: `kind` (a feel.json or feel-builder.json event), `strength` 0-1, `side` −1 rolls the other way. */
export function postFeel(kind: string, strength = 1, side = 1, at = now()) {
  list.push({ seq: ++seq, at, kind, strength, side });
  while (list.length > 64) list.shift();
}
/** The newest post's number (a new watch starts here, so it never feels what came before it). */
export const feelSeq = () => seq;
/** Posts after `since` and younger than KEEP_MS; `last` is the number to pass next time. */
export function postsSince(since: number, at = now()): { posts: Posted[]; last: number } {
  return { posts: list.filter((p) => p.seq > since && at - p.at <= KEEP_MS), last: seq };
}
/** Tests: forget every post. */
export function clearPosts() { list.length = 0; }
