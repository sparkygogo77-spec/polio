/**
 * 🌑 The coordinators worth a badge: one nobody has heard from for a day leaves the header. The Helper drops them from its
 * feed too, but the feed also comes from an older Helper, from the site and from this browser's own copy. Import-free.
 */
export const BADGE_MS = 86_400_000;
interface Heard { lastSeen?: string | null; statusAt?: string | null; retired?: unknown }
export interface BadgeColumn { id: string; current: boolean; coord: Heard | null; panes: readonly Heard[]; foot: readonly Heard[] }

const at = (v: unknown): number => (typeof v === "string" ? Date.parse(v) || 0 : 0);
/** When the coordinator, or a chat it runs, was last heard from; 0 when no row says. */
export const heardAt = (c: BadgeColumn): number =>
  [c.coord, ...c.panes, ...c.foot].reduce((m, x) => Math.max(m, at(x?.lastSeen), at(x?.statusAt)), 0);

/**
 * `keep` always stays (the desktop window's own seat). One with no time at all stays unless it is retired. With every one
 * dark, the current one stays, so the key still opens a panel.
 */
export function freshColumns<C extends BadgeColumn>(cols: C[], now: number, keep = ""): C[] {
  const left = cols.filter((c) => {
    const t = heardAt(c);
    return c.id === keep || (t ? now - t <= BADGE_MS : !c.coord?.retired);
  });
  if (left.length === cols.length) return cols;
  if (left.length) return left;
  const last = cols.find((c) => c.current) ?? cols[cols.length - 1];
  return last ? [last] : [];
}
