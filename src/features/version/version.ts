/**
 * 🪟 SANDFACE (J, 13 Dec 2026 22:55: "i need a universal version level that encompasses all updates … well start at
 * verfsion 1. 1(builder).1(Project version round, every mob update or update to lanterns would increase this number up to 3
 * digits"): one number for everything, from 1.1.1.
 *   first   the whole: raised here by hand, when he says so
 *   second  Builder updates: every merge adds one what's-new file, so it goes up by itself at the merge
 *   third   project rounds: every round a chat posts raises it, up to 999; it never goes back when an old round is tidied away
 * Nothing writes the number down, so two merges can never clash over it. No imports: tests/sandface.mjs runs it as it is.
 */
export const WHOLE = 1;
/** Where the counting starts: the what's-new files there were, and the moment. */
export const START = { updates: 355, at: "2026-12-14T12:00:00Z" } as const;

export const builderNumber = (updates: number): number => 1 + Math.max(0, updates - START.updates);
/** Rounds posted since the start, up to `until` (a time), so anything with a time has a version. */
export function projectNumber(roundTimes: readonly string[], until = Infinity): number {
  const from = Date.parse(START.at);
  return Math.min(999, 1 + roundTimes.filter((t) => { const x = Date.parse(t); return x > from && x <= until; }).length);
}
export const versionOf = (updates: number, roundTimes: readonly string[] = [], until?: number): string => `${WHOLE}.${builderNumber(updates)}.${projectNumber(roundTimes, until)}`;
/** The time of every round in the feed as written (before old ones are tidied out of it). */
export function roundTimesOf(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.flatMap((r) => (r && typeof (r as { at?: unknown }).at === "string" ? [(r as { at: string }).at] : [])) : [];
}
