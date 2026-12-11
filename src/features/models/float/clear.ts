/**
 * 🖼 SANDFRAME (J, 10 Dec: "test in the simulation its still massively buggy"; 🧫 SIMTEST bug 13: tools cover each other):
 * how far up from a box's bottom edge the sandbox's own bars reach (the model bar and the mark bar along the bottom), so
 * a tool that docks at the bottom (Rig's key timeline, New model's words box) stands just above them, never on them.
 */
const BARS = "[data-model-board-foot],[data-model-board-markup]";

/** Pixels from `bottom` (`more`: other docked tools to stay above, such as Rig's key timeline) (a client y) up to the top of the highest visible bar in `root`; 0 when none reaches that low. */
export function barsRise(root: ParentNode, bottom: number, more = ""): number {
  let top = bottom;
  root.querySelectorAll<HTMLElement>(more ? `${BARS},${more}` : BARS).forEach((b) => {
    const r = b.getBoundingClientRect();
    if (r.height > 0 && r.width > 0 && r.top < top) top = r.top;
  });
  return Math.max(0, Math.round(bottom - top));
}

/** The model's own box (bars live in it) for a node inside the sandbox, else the node itself. */
export const modelBox = (el: Element): ParentNode => el.closest("[data-float-model]") ?? el;
