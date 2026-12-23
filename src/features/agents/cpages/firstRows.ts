/**
 * 🧯 C123: the Questions page and its Rate again list drew every row at once (313 rows: 4,200 elements and 420 pictures).
 * They show the first `PAGE_ROWS` and a "Load more" key. Counts and filters are worked out over the whole list, never over
 * what is drawn. Import-free, so a check runs it with node.
 */
export const PAGE_ROWS = 40;

/** The first `asked` rows and how many are left; the row `keep` names stays drawn (an open question with half an answer in it). */
export function firstRows<T extends { id: string }>(rows: readonly T[], asked: number, keep: string | null = null): { rows: T[]; left: number } {
  const at = keep ? rows.findIndex((r) => r.id === keep) : -1;
  const n = Math.min(rows.length, Math.max(asked, at + 1));
  return { rows: rows.slice(0, n), left: rows.length - n };
}
/** The same over groups drawn one under another: a group past the end is not drawn at all. */
export function firstOfGroups<T extends { id: string }, G extends { mine: readonly T[] }>(groups: readonly G[], asked: number, keep: string | null = null): { groups: G[]; left: number } {
  const cut = firstRows(groups.flatMap((g) => g.mine), asked, keep);
  let room = cut.rows.length;
  const out: G[] = [];
  for (const g of groups) {
    if (room <= 0) break;
    out.push(g.mine.length <= room ? g : { ...g, mine: g.mine.slice(0, room) });
    room -= g.mine.length;
  }
  return { groups: out, left: cut.left };
}
