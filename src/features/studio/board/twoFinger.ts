/**
 * 🖐️ PAN: TWO FINGERS MOVE ROUND THE WORKSPACE.
 *
 * J (24 Nov 2026): "my workspace should be traversable or draggable when
 * just 2 finger dragging like regular scrolling on a website but not
 * limited to just up and down but side to side full action as well to
 * manoeuvre zoom etc".
 *
 * Before this the board's wheel picked ONE axis per event: more across than
 * down panned across and dropped the down; more down than across fell to the
 * pane and dropped the across. A trackpad's two-finger drag is diagonal most
 * of the time, so it felt like a page that only scrolls up and down. Pinch
 * (a wheel with ctrl, on Windows and Mac trackpads alike) zoomed in fixed 8%
 * steps about the board's corner, and a touch screen had no two-finger
 * gesture at all.
 *
 * The pieces here are plain functions so the board keeps one place that
 * moves the view (`DesktopCanvas.tsx#placeAt`) and the arithmetic is testable
 * on its own. A mouse wheel (no across) still falls straight to the pane,
 * untouched, as before.
 */

/** A wheel's movement in pixels, whatever unit the device reported it in. */
export function wheelPixels(e: { deltaX: number; deltaY: number; deltaMode: number }, page: number): { x: number; y: number } {
  /* 0 pixels (trackpads, Chrome's mouse wheel), 1 lines (Firefox's mouse wheel), 2 pages. */
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page : 1;
  return { x: e.deltaX * k, y: e.deltaY * k };
}

/** The most a single wheel event may zoom: the 8% a mouse ctrl+wheel notch always gave. */
const STEP_IN = Math.log(1.08);
const STEP_OUT = Math.log(0.92);

/**
 * How much one ctrl+wheel event zooms by.
 *
 * A mouse notch is about 100px and lands on the same 0.92 / 1.08 it always
 * did. A pinch sends many small events (a few px each), and each zooms by its
 * share, so a slow pinch is slow and a quick one quick, instead of every tiny
 * event being a whole 8% notch.
 */
export function pinchFactor(deltaY: number): number {
  return Math.exp(Math.max(STEP_OUT, Math.min(STEP_IN, -deltaY * 0.01)));
}

/**
 * Something under the pointer, inside the board, that scrolls on its own
 * that way (a text box, a list): its wheel is its own, not the board's.
 */
export function ownScroller(from: EventTarget | null, board: Element, dx: number, dy: number): HTMLElement | null {
  for (let el = from instanceof Element ? from : null; el && el !== board; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const s = getComputedStyle(el);
    const canY = /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
    const canX = /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
    if (canY && ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0))) return el;
    if (canX && ((dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) || (dx < 0 && el.scrollLeft > 0))) return el;
  }
  return null;
}

/** Two touches on a screen: where between them, and how far apart. */
export type Pair = { x: number; y: number; d: number };

/** The fingers on the board now, by pointer id. Mouse and pen never enter here. */
export class Fingers {
  private at = new Map<number, { x: number; y: number }>();
  get count() { return this.at.size; }
  has(id: number) { return this.at.has(id); }
  set(id: number, x: number, y: number) { this.at.set(id, { x, y }); }
  drop(id: number) { this.at.delete(id); }
  /** The first two fingers down: their midpoint and the distance between them. */
  pair(): Pair | null {
    const [a, b] = [...this.at.values()];
    if (!a || !b) return null;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  }
}
