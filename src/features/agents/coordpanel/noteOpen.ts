/**
 * 📝 NOTELINE (J, 11 Dec 2026): when the notes stand over the terminal line, and how they write themselves in.
 *
 * - "they should only open when im hovering the terminal line, seperate from typing if i take it off they should slide down
 *   and away out of site and the chat panes come back" (23:49, the newest word; it replaces "click on the terminal and hover
 *   above"): the pointer on the line's box opens them, with no click; they stay while it is on the notes or the line's row
 *   ("leave my cusror in a certain place to see my notes and leave them open while typing"); off both, they slide away.
 * - "the notes are not going away when im clicking off": a press anywhere else sends them away at once.
 * - "ground up text generation starting from the end of the note to the beginning and then moving onto the note above":
 *   `hiddenOf` says how much of each note's start is still unwritten.
 *
 * Import-free, so node runs it in tests/noteline.mjs.
 */

/** A little above the line's box counts as the line. */
export const OPEN_EDGE = 6;
/** How long they take to slide down and away. */
export const SLIDE_MS = 220;
/** The pointer may leave for this long before they go. */
export const LEAVE_MS = 260;

export interface Rect { left: number; right: number; top: number; bottom: number }
/* Read side by side: a browser's DOMRect copied with `{ ...r }` has no sides at all. */
const inside = (r: Rect, x: number, y: number, top = r.top) => x >= r.left && x <= r.right && y >= top && y <= r.bottom;

/** Whether the pointer opens (or keeps open) the notes: the line's box opens them; open, the notes and the whole row keep them. */
export function wantsNotes(p: { x: number; y: number }, box: Rect, row: Rect, stack: Rect | null, open: boolean): boolean {
  if (inside(box, p.x, p.y, box.top - OPEN_EDGE)) return true;
  if (!open) return false;
  /* The seam between the notes and the row counts too. */
  return inside(row, p.x, p.y, Math.min(row.top, box.top) - OPEN_EDGE) || (!!stack && inside(stack, p.x, p.y));
}

/** Notes further up than this many letters come in with the last step: only what is near the line is watched. */
export const REVEAL_LETTERS = 1400;

/** How many letters at the start of each note are still unwritten at `p` (0 to 1): the last note's end comes first. */
export function hiddenOf(lengths: readonly number[], p: number): number[] {
  if (p >= 1) return lengths.map(() => 0);
  const all = lengths.reduce((a, b) => a + b, 0);
  let left = Math.ceil(Math.min(all, REVEAL_LETTERS) * Math.max(0, p));
  const out = new Array<number>(lengths.length).fill(0);
  for (let i = lengths.length - 1; i >= 0; i--) {
    const take = Math.min(lengths[i]!, left);
    out[i] = lengths[i]! - take;
    left -= take;
  }
  return out;
}

/** The line box: as tall as its words up to two lines; what does not fit rises over the line, at most `max` px in all. */
export function fitLine(words: number, lineHeight: number, pad: number, min: number, max: number): { slot: number; shown: number } {
  const two = Math.ceil(lineHeight * 2 + pad);
  const slot = Math.min(Math.max(min, words), Math.max(min, two));
  return { slot, shown: Math.max(slot, Math.min(words, max)) };
}
