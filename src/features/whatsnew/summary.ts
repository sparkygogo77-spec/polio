/**
 * ✨ W23 SUMMARY (J: "i had to manually open the whats new tab the small tabs in each place was all that opened instead
 * of letting me knoew everytting it just popped up tabs").
 *
 * When updates arrive, one card says how many there are ("✨ What's New (12 updates)") and lists every one of them;
 * the small glows on the parts only point at where some sit. Folded, the card is one pill with the same count: one
 * press opens the whole list again. Import-free, so the Node checks read the same words.
 */
export interface Countable { added: readonly unknown[]; removed: readonly unknown[] }

/** Every line (added and taken away) across the entries. */
export function countUpdates(list: readonly Countable[]): number {
  return list.reduce((n, m) => n + m.added.length + m.removed.length, 0);
}

/** "What's New (1 update)", "What's New (12 updates)". */
export function updatesLabel(count: number): string {
  const n = Math.max(0, Math.floor(count));
  return `What's New (${n} ${n === 1 ? "update" : "updates"})`;
}

/** How many entries "Older updates" brings in at most (the newest ones), so the card stays light. */
export const ALL_LIMIT = 30;

/** The whole list for the card: the run's entries plus the newest older ones, each once, oldest first. */
export function withOlder<T extends { merge: number }>(run: readonly T[], all: readonly T[], limit = ALL_LIMIT): T[] {
  const have = new Set(run.map((m) => m.merge));
  const older = all.filter((m) => !have.has(m.merge)).slice(-Math.max(0, limit - run.length));
  return [...older, ...run].sort((a, b) => a.merge - b.merge);
}

/** The event the merge card sends when it shows or goes, so the small tip list steps aside instead of covering it. */
export const MERGE_CARD_EVENT = "whatsnew:merge-card";
