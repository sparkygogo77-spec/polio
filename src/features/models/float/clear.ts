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

/**
 * CLEARPANELS (J, 6 Dec: one panel over another is "an instant no no"): what is free in the sandbox, measured in one place
 * and told to the panels as lengths on the box around the view. A panel with no measure of its own reads these.
 *
 *   --rate-top, --rate-bottom   where the rating column starts and ends: under the Rounds bar, over the bars at the bottom
 *   --rate-side                 what it leaves on its right for the Charge lab, while that is open
 *   --rate-low                  how far in from the right it reaches, while it comes down to the tools docked at the bottom
 *   --shelf-rise                how high the bottom left corner is taken (the Test Folder key stands on it)
 *   --rig-foot                  the bottom of Rig's tools (its guide stands under them)
 */
const GAP = 8;
/** The left strip the Test Folder key stands in: from its left edge to its right. */
const SHELF = [40, 152] as const;
const PLACES = ["--rate-top", "--rate-bottom", "--rate-side", "--rate-low", "--shelf-rise", "--rig-foot"] as const;

export function clearPlaces(view: HTMLElement): Record<(typeof PLACES)[number], number> {
  const el = view.getBoundingClientRect(), around = view.parentElement ?? view;
  const boxes = (sel: string) => [...around.querySelectorAll<HTMLElement>(sel)].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4);
  const foot = (rs: DOMRect[]) => Math.max(0, ...rs.map((r) => r.bottom - el.top));
  const rounds = boxes("[data-sandrounds-bar],[data-sandrounds-unhide]"), charge = boxes("[data-charge-pane]")[0];
  const labOpen = !!charge && charge.height > 48;
  const docked = boxes("[data-anvil-bar],[data-rig-timeline]");
  const column = boxes("[data-rate-drawer],[data-highlight-target=rating]");
  const low = docked.length > 0 && column.some((c) => c.bottom > Math.min(...docked.map((d) => d.top)) - GAP);
  const inShelf = boxes(`${BARS},[data-rig-timeline],[data-play-hotbar],[data-anvil-bar],[data-physics-panel]`)
    .filter((r) => r.left < el.left + SHELF[1] && r.right > el.left + SHELF[0] && r.top > el.top + el.height / 2);
  return {
    "--rate-top": Math.round(Math.max(40, foot(labOpen || !charge ? rounds : [...rounds, charge]) + 6)),
    "--rate-bottom": Math.max(56, barsRise(around, el.bottom) + GAP),
    "--rate-side": labOpen ? Math.round(charge.width) + GAP : 0,
    "--rate-low": low ? Math.min(Math.round(el.width * 0.6), Math.round(el.right - Math.min(...column.map((c) => c.left))) + GAP) : 0,
    "--shelf-rise": Math.max(0, ...inShelf.map((r) => Math.round(el.bottom - r.top))),
    "--rig-foot": Math.round(foot(boxes("[data-rig-tools]"))),
  };
}

/** Keeps the places above on the box around `view` while it is open. Returns the way to stop. */
export function keepPlaces(view: HTMLElement): () => void {
  const on = view.parentElement ?? view;
  const fit = () => { const now = clearPlaces(view); for (const k of PLACES) { const v = `${now[k]}px`; if (on.style.getPropertyValue(k) !== v) on.style.setProperty(k, v); } };
  fit();
  const ro = new ResizeObserver(fit), t = window.setInterval(fit, 300);
  ro.observe(view);
  return () => { ro.disconnect(); window.clearInterval(t); for (const k of PLACES) on.style.removeProperty(k); };
}
