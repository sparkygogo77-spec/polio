/**
 * 🖱 C117 (P1: "the scroll wheel does nothing in Add a model and in the Animation map"): the model's own wheel listener
 * sits on the box that also holds the panels laid over it, and it is a native one, so it ran (and cancelled the scroll)
 * before any panel's React `stopPropagation` could. Over a panel, or over anything that still scrolls, the wheel is that
 * panel's; everywhere else it brings the model nearer, as before. No React, no three: tests/c117-builder-p0-fixes.mjs.
 */

/** Boxes laid over the model that keep their wheel even with nothing left to scroll. */
export const WHEEL_PANELS = "[data-gallery-rating], [data-preview-cycle-panel], [data-behaviour-pane], [data-sandbox-wide], [data-animmap]";

type Box = { parentElement: Box | null; scrollHeight: number; clientHeight: number; scrollWidth: number; clientWidth: number; matches: (s: string) => boolean };
type Look = (el: Box) => { overflowY: string; overflowX: string };
const SCROLLS = /^(auto|scroll|overlay)$/;
const look: Look = (el) => getComputedStyle(el as unknown as Element);

/** True when the wheel over `from` belongs to a panel or a scroller inside `root` (the model's box), not to the model. */
export function wheelIsPanels(from: unknown, root: unknown, styleOf: Look = look): boolean {
  for (let el = from as Box | null; el && el !== root; el = el.parentElement) {
    if (el.matches(WHEEL_PANELS)) return true;
    const tall = el.scrollHeight > el.clientHeight + 1, wide = el.scrollWidth > el.clientWidth + 1;
    if (!tall && !wide) continue;
    const s = styleOf(el);
    if ((tall && SCROLLS.test(s.overflowY)) || (wide && SCROLLS.test(s.overflowX))) return true;
  }
  return false;
}
