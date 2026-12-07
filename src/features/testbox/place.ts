/**
 * 📺 TESTBOX: where the box opens. J (SANDFIX2, 6 Dec): "overlapping layouts should be an instant no no". The box tries
 * spots along the window's edges and middle, biggest first, and takes the first that shares no pixel with a panel on the
 * page. No imports, so Node runs it (tests/testbox.mjs).
 */
export type Box = { x: number; y: number; w: number; h: number };

const hits = (a: Box, b: Box, slack = 2) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > slack && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > slack;

/** A spot for a w×h box inside the view (with an 8 px margin, under `top`) touching none of `panels`; smaller sizes after. */
export function freeSpot(view: { w: number; h: number }, panels: Box[], want = { w: 560, h: 400 }, top = 56): Box | null {
  const m = 8;
  for (const k of [1, 0.85, 0.7, 0.55, 0.42]) {
    const w = Math.round(Math.min(want.w * k, view.w - 2 * m)), h = Math.round(Math.min(want.h * k, view.h - top - m));
    if (w < 240 || h < 180) continue;
    const xs = [view.w - m - w, m, Math.round((view.w - w) / 2)];
    const ys = [top, view.h - m - h, Math.round((view.h - h) / 2)];
    /* Also every spot right of / under a panel, where gaps usually are. */
    for (const p of panels) { xs.push(Math.round(p.x + p.w + m), Math.round(p.x - m - w)); ys.push(Math.round(p.y + p.h + m), Math.round(p.y - m - h)); }
    for (const y of ys) for (const x of xs) {
      const b = { x, y, w, h };
      if (x < m || y < top || x + w > view.w - m || y + h > view.h - m) continue;
      if (!panels.some((p) => hits(b, p))) return b;
    }
  }
  return null;
}

/** The visible boxes of `selectors` on the page (the sandbox's panels and the shell's bars). */
export function panelBoxes(selectors: string[], skip?: Element | null): Box[] {
  const out: Box[] = [];
  for (const sel of selectors) document.querySelectorAll(sel).forEach((el) => {
    if (skip && (skip === el || skip.contains(el))) return;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return;
    out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
  });
  return out;
}

/** What the box keeps clear of: the sandbox's panels (tests/lib/no-overlap.mjs) and the Builder's own side panels. */
export const AVOID = [
  "[data-behaviour-pane]", "[data-charge-pane]", "[data-play-hotbar]", "[data-model-board-foot]", "[data-model-board-markup]",
  "[data-float-focus-head]", "[data-model-bg-picker]", "[data-minimap]", "[data-sim-swap-list]", "[data-model-play-menu]",
  "[data-corner-avoid]", "aside", "[role=dialog]",
];
