/**
 * 🧭 LIVE-FULL-NAV-AUDIT-C117 (Lanterns → Feed: 193 items put 4,046 elements on the page at once): a long list draws its
 * first rows and the rest when asked. Import-free: a Node test reads it.
 */
export const ROWS = 25;

/** How many rows to draw, and how many "Show more" adds (0: everything is out, no keys needed). */
export function rowWindow(asked: number, total: number): { shown: number; more: number } {
  const shown = Math.min(Math.max(asked, ROWS), total);
  return { shown, more: Math.min(ROWS, total - shown) };
}
