/** Where things sit across the heart chart, and which moment a click on it means. Pure, so Node tests load it directly. */

/** The chart's drawing size and side margins, in its own units. */
export const CHART_W = 920;
export const CHART_H = 204;
export const CHART_PAD_L = 44;
export const CHART_PAD_R = 14;
export const CHART_PLOT_W = CHART_W - CHART_PAD_L - CHART_PAD_R;

/** Across the chart, 1 is the right edge. Only the clock wraps it round to 0. */
export function chartX(phase: number): number {
  const at = Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0;
  return CHART_PAD_L + at * CHART_PLOT_W;
}

export function chartPolyline<T extends { phase: number }>(points: readonly T[], yOf: (pt: T) => number): string {
  return points.map((pt) => `${chartX(pt.phase).toFixed(1)},${yOf(pt).toFixed(1)}`).join(" ");
}

/**
 * The browser keeps the drawing's shape and centres it in the element, so there can be empty space at both sides.
 * Null when the chart has no size on screen.
 */
export function chartPhaseAt(clientX: number, box: { left: number; width: number; height: number }): number | null {
  const scale = Math.min(box.width / CHART_W, box.height / CHART_H);
  if (!(scale > 0)) return null;
  const x = (clientX - box.left - (box.width - CHART_W * scale) / 2) / scale;
  return Math.max(0, Math.min(0.999, (x - CHART_PAD_L) / CHART_PLOT_W));
}
