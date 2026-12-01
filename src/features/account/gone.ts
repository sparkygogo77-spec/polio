/**
 * 🏮 LANTERNWALL (J, 1 Dec 2026: "I've deleted a bunch of my sites and they're not disappearing, they come back").
 *
 * A site deleted here is remembered by its account id, so the next sync never brings the account's copy of it back
 * as a "new" site. The account keeps no DELETE (`api/account/data/route.ts`), so the list itself is saved to the
 * account too (`data/gone.json`) and every browser honours it. No imports: the builds store calls `forgetSite`.
 */
export const GONE_KEY = "builder.account.gone";
const LINKS_KEY = "builder.account.links";

/** The account ids of every site deleted here or in another browser. */
export function readGone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(GONE_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

export function writeGone(ids: Iterable<string>): void {
  try { localStorage.setItem(GONE_KEY, JSON.stringify([...new Set(ids)].sort())); } catch { /* said again next delete */ }
}

/** A union of this browser's list and another's, sorted; nothing ever leaves it. */
export const mergeGone = (a: readonly string[], b: unknown): string[] =>
  [...new Set([...a, ...(Array.isArray(b) ? b.filter((x): x is string => typeof x === "string") : [])])].sort();

/** Called when a site is deleted: its account copy is marked gone and its link dropped. */
export function forgetSite(localId: string): void {
  try {
    const links = JSON.parse(localStorage.getItem(LINKS_KEY) ?? "{}") as Record<string, { aid?: string }>;
    const aid = links?.[localId]?.aid;
    if (!aid) return;
    writeGone([...readGone(), aid]);
    delete links[localId];
    localStorage.setItem(LINKS_KEY, JSON.stringify(links));
  } catch { /* no account link: nothing to come back */ }
}
