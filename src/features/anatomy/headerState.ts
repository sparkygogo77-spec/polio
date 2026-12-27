import type { AnatomyLayerDepth } from "./types.ts";

/** Below this width the page has room for one side drawer at a time. */
export const SINGLE_DRAWER_WIDTH = 940;

export interface DrawerState {
  left: boolean;
  right: boolean;
}

/**
 * Which drawers stay open when the page is measured. `previousWidth` is null the first time: a page that opens
 * narrow starts with both closed, so the body is what you see. One that shrinks later only loses the right one.
 */
export function drawersForWidth(width: number, previousWidth: number | null, open: DrawerState): DrawerState {
  if (width >= SINGLE_DRAWER_WIDTH) return open;
  if (previousWidth === null) return { left: false, right: false };
  return previousWidth >= SINGLE_DRAWER_WIDTH ? { ...open, right: false } : open;
}

/** How many header filters are narrowing what is shown: systems, part of a system, region. The camera is not one. */
export function activeFilterCount(f: {
  visibleSystems: number;
  totalSystems: number;
  subsystem: string;
  region: string;
}): number {
  return (
    Number(f.visibleSystems < f.totalSystems) + Number(f.subsystem !== "all") + Number(f.region !== "all")
  );
}

/** What must be switched on, and how far peeled layers must come back, for a part to be seen. */
export function revealPart<S extends string>(
  part: { system: S; depth: AnatomyLayerDepth },
  shown: { systems: Record<S, boolean>; peel: AnatomyLayerDepth },
): { systems: Record<S, boolean>; peel: AnatomyLayerDepth; changed: boolean } {
  const systemOff = !shown.systems[part.system];
  const peeledAway = part.depth < shown.peel;
  return {
    systems: systemOff ? { ...shown.systems, [part.system]: true } : shown.systems,
    peel: peeledAway ? part.depth : shown.peel,
    changed: systemOff || peeledAway,
  };
}

/** The highlighted search row after a key: arrows stop at both ends. Null when the key does not move it. */
export function movedRow(key: string, row: number, count: number): number | null {
  if (key !== "ArrowDown" && key !== "ArrowUp") return null;
  return Math.max(0, Math.min(count - 1, row + (key === "ArrowDown" ? 1 : -1)));
}
