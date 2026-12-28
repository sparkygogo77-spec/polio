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

/** Pixels each drawer takes, with the gap beside it, when it lies over the 3D view. */
const OVERLAY_DRAWER = { left: 288, right: 320 };
/** Narrower than this there is no useful room beside an open drawer. */
const ROOM_BESIDE_DRAWER_WIDTH = 480;

/** What the open drawers hide of the 3D view. Nothing when they stand beside it, or take the whole page. */
export function drawerCover(width: number, open: DrawerState): { left: number; right: number } {
  if (width >= SINGLE_DRAWER_WIDTH || width < ROOM_BESIDE_DRAWER_WIDTH) return { left: 0, right: 0 };
  return { left: open.left ? OVERLAY_DRAWER.left : 0, right: open.right ? OVERLAY_DRAWER.right : 0 };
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

/**
 * Scrolls a windowed list to a row by its number. The row may not be drawn yet, so this jumps to where it must be,
 * counted from the rows that are, and looks again next frame. Returns a cancel.
 */
export function bringRowIntoView(list: HTMLElement, row: number, count: number): () => void {
  let frame = 0;
  let tries = 0;
  const look = (): void => {
    frame = 0;
    const found = list.querySelector<HTMLElement>(`[data-index="${row}"]`);
    if (found) {
      found.scrollIntoView({ block: "nearest" });
      return;
    }
    if (++tries > 10) return;
    const each = list.scrollHeight / Math.max(1, count);
    const drawn = list.querySelector<HTMLElement>("[data-index]");
    const from = drawn
      ? { row: Number(drawn.dataset.index), top: list.scrollTop + drawn.getBoundingClientRect().top - list.getBoundingClientRect().top }
      : { row: 0, top: 0 };
    list.scrollTop = Math.max(0, from.top + (row - from.row) * each - list.clientHeight / 2);
    frame = requestAnimationFrame(look);
  };
  look();
  return () => {
    if (frame) cancelAnimationFrame(frame);
  };
}
