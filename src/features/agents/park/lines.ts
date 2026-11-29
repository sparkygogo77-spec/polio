/* ✉ MSGBOX: pure, no imports, so tests read it in node. */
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
