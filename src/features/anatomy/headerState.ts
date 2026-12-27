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
