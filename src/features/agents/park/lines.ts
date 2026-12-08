/* ✉ MSGBOX: pure, no imports, so tests read it in node. */

/**
 * 🌈 NOTELINES (J, 7 Dec: "all the notes have a different color and number … with the option of maybe making it ABC in
 * the settings"): a note's label, 1 2 3 or A B C … Z, AA, AB (as a spreadsheet's columns).
 */
export function noteLabel(n: number, abc = false): string {
  if (!abc || n < 1) return String(n);
  let s = "", k = Math.floor(n);
  while (k > 0) { k -= 1; s = String.fromCharCode(65 + (k % 26)) + s; k = Math.floor(k / 26); }
  return s;
}

/** 🌈 NOTELINES: a note's own colour, by its number, from the terminal's line colours (so it keeps it while it waits). */
export const noteColour = (n: number, colours: readonly string[]) => colours[(((n - 1) % colours.length) + colours.length) % colours.length]!;

/**
 * 🌈 NOTELINES (J, 7 Dec: "the fact we are on note 170 is a design flaw It should be counting only every turn that the
 * agent hasnt consumed as a note yet"): numbers run on only while what was sent is still unread. Once the coordinator
 * has written after the last send (`readAt` later than `sentAt`), the waiting notes count from 1 again.
 */
export function readRestarts(sentAt: string | undefined, readAt: string | undefined, first: number): boolean {
  if (!sentAt || !readAt || first <= 1) return false;
  const s = Date.parse(sentAt), r = Date.parse(readAt);
  return Number.isFinite(s) && Number.isFinite(r) && r > s;
}
/**
 * ✉ MSGBOX: a picture stays with its line while J types. Given the box's words before and after one change, the line
 * a picture on line `line` is on now: lines added or taken out above it move it; a new line made at the very start of
 * its line pushes it down with its words; a line taken out folds its pictures into the line it joined.
 */
export function lineAfter(line: number, before: string, after: string): number {
  if (before === after) return line;
  let i = 0;
  while (i < before.length && i < after.length && before[i] === after[i]) i++;
  const at = before.slice(0, i).split("\n").length - 1;
  const delta = after.split("\n").length - before.split("\n").length;
  if (!delta || line < at) return line;
  if (line === at) {
    /* What was put in: between the common start and the common end. Put in at the very start of the line and ending
       in a new line, it pushed the line's words (and pictures) down. */
    let j = 0;
    while (j < before.length - i && j < after.length - i && before[before.length - 1 - j] === after[after.length - 1 - j]) j++;
    const put = after.slice(i, after.length - j);
    return delta > 0 && (i === 0 || before[i - 1] === "\n") && put.endsWith("\n") ? line + delta : line;
  }
  return Math.max(at, line + delta);
}
