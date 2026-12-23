/**
 * 🫧 KEEP (J, 23 Dec 2026: the panel's "auto-reload"): the panel was drawn only while the feed had a green Neon seat, so
 * one feed without it (a Helper restart, a half-made lanes.json, a seat being handed over) took the whole panel away and
 * built it again: tabs, scroll and open boxes gone. Here a feed without the seat never reaches the panel: the last good
 * one stands, and the badge over it says so. Pure; panel.tsx holds the wiring.
 */
export interface SeatRow { id: string; retired?: unknown; seat?: string; colour?: string }
export interface FeedRow { coordinators: readonly SeatRow[] }

/** Green Neon's coordinator in this feed, or undefined. */
export const greenOf = <C extends SeatRow>(feed: { coordinators: readonly C[] } | null | undefined): C | undefined =>
  feed?.coordinators.find((c) => !c.retired && c.id.startsWith("antigravity-neon-") && (c.seat === "green" || c.colour === "green"));

/** `good`: the last feed with the seat. `missed`: the newest one without it, while `good` stands in for it. */
export interface Kept<L> { good: L | null; missed: L | null; since: number }
export const NOTHING_KEPT: Kept<never> = { good: null, missed: null, since: 0 };

/** What to keep once `next` has come, and what the panel shows. `show !== next` means: put `show` back in its place. */
export function keepLast<L extends { feed: FeedRow | null }>(kept: Kept<L>, next: L, now: number): { kept: Kept<L>; show: L } {
  /* The very feed that was put back, seen again: the seat is still missing. */
  if (kept.missed && next.feed === kept.good?.feed) return { kept, show: next };
  if (greenOf(next.feed)) return { kept: { good: next, missed: null, since: 0 }, show: next };
  if (!kept.good) return { kept, show: next };
  return { kept: { good: kept.good, missed: next, since: kept.missed ? kept.since : now }, show: { ...next, feed: kept.good.feed } };
}

/** After this long without the seat it is no blink, and J may ask to see the feed as it is. */
export const BLINK_MS = 20_000;

/** The badge's words, or null while all is well. */
export function badgeOf(s: { helper: string; seat: string; hasFeed: boolean; since: number; now: number }): { words: string; more: boolean } | null {
  if (s.helper === "off") return { words: s.seat ? "Reconnecting to Helper…" : "Helper is off. Trying again…", more: false };
  if (s.since) return s.now - s.since < BLINK_MS ? { words: "Reconnecting to Helper…", more: false } : { words: "Green Neon has left the chats list. This is the last good view.", more: true };
  if (!s.hasFeed) return { words: s.seat ? "Reconnecting to Helper…" : "Connecting to Helper…", more: false };
  return s.seat ? null : { words: "Waiting for green Neon…", more: false };
}
