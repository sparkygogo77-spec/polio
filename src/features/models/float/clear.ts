/**
 * 🖼 SANDFRAME (J, 10 Dec: "test in the simulation its still massively buggy"; 🧫 SIMTEST bug 13: tools cover each other):
 * how far up from a box's bottom edge the sandbox's own bars reach (the model bar and the mark bar along the bottom), so
 * a tool that docks at the bottom (Rig's key timeline, New model's words box) stands just above them, never on them.
 */
import { viewInterval } from "@/core/lib/atRest";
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

/* ---- 🧹 C117: a small floating key keeps to its own pixels: only what is in its own column moves it ---- */
export type Span = { left: number; right: number; top: number; bottom: number };
const meets = (a: { left: number; right: number }, b: { left: number; right: number }) => a.left < b.right && b.left < a.right;

/** How far up from `floor` (a client y) a key `h` tall over the column `me` stands so that it covers none of `boxes`. Never less than `least`. */
export function liftOver(boxes: readonly Span[], me: { left: number; right: number }, h: number, floor: number, least = 8, gap = 8): number {
  let lift = least;
  for (const b of boxes.filter((x) => x.right > x.left && x.bottom > x.top && meets(x, me)).sort((a, b2) => b2.bottom - a.bottom))
    if (b.bottom > floor - lift - h && b.top < floor - lift) lift = Math.round(floor - b.top + gap);
  return lift;
}
/** How far down from `ceil` (a client y) the same key stands clear of `boxes` along the top. Never less than `least`, nor more than `most`. */
export function dropUnder(boxes: readonly Span[], me: { left: number; right: number }, h: number, ceil: number, least = 8, most = Infinity, gap = 8): number {
  let drop = least;
  for (const b of boxes.filter((x) => x.right > x.left && x.bottom > x.top && meets(x, me)).sort((a, b2) => a.top - b2.top))
    if (b.top < ceil + drop + h && b.bottom > ceil + drop) drop = Math.round(b.bottom - ceil + gap);
  return Math.min(drop, most);
}
/**
 * Where the rating keys stand at the right: under a short bar along the top (the folded Rounds bar, Rig's tools), and beside a
 * tall one (the open Rounds list), where there is room for them. `right`: from the box's right edge; `top`: from its top.
 */
export function rateSpot(boxes: readonly Span[], host: Span, right: number, w = 320, h = 40, least = 40): { top: number; right: number } {
  const tall = (host.bottom - host.top) * 0.45, col = (r: number) => ({ left: host.right - r - w, right: host.right - r });
  const top = dropUnder(boxes, col(right), h, host.top, least);
  if (top <= tall) return { top, right };
  const over = boxes.filter((b) => meets(b, col(right)) && b.bottom - host.top > tall);
  const beside = Math.round(host.right - Math.min(...over.map((b) => b.left)) + 8);
  if (host.right - beside - w >= host.left + 8) { const t = dropUnder(boxes, col(beside), h, host.top, least); if (t <= tall) return { top: t, right: beside }; }
  return { top: Math.min(top, Math.max(least, Math.round(host.bottom - host.top - 56 - h))), right };
}
/**
 * Where the Gun Panel stands (from its host's top left) when the Rounds bar would lie on it: at its own spot while that is
 * clear, else left of the bar, else under it. `h` is its whole height, not the squeezed one, so the answer does not hop.
 */
export function gunSpot(bars: readonly Span[], host: { w: number; h: number }, w: number, h: number, want: { left: number; top: number }, gap = 8): { left: number; top: number } {
  const on = (s: { left: number; top: number }) => bars.filter((b) => b.right > b.left && b.bottom > b.top && b.left < s.left + w + gap && b.right > s.left - gap && b.top < s.top + h && b.bottom > s.top);
  const hit = on(want);
  if (!hit.length) return want;
  const beside = { left: Math.floor(Math.min(...hit.map((b) => b.left)) - gap - w), top: want.top };
  if (beside.left >= gap && !on(beside).length) return beside;
  return { left: want.left, top: Math.min(Math.ceil(Math.max(...hit.map((b) => b.bottom)) + gap), Math.max(want.top, host.h - 40)) };
}

export type HandSpot = { right: number; top: number; room?: number };
/**
 * Where Play's top-right HandPanel keybinds stand so they never overlap the `Rate | Models here | Customize | Restore Notes`
 * corner or `ChargePane` (on wide windows: to their left; on narrow windows: neatly beneath them and above the hotbar).
 * Strictly one-way (RateCorner never depends on HandPanel), so the two can never oscillate.
 */
export function handPanelSpot(
  host: { w: number; h: number },
  panel: { w: number; h: number; minH?: number },
  obstacles: readonly Span[],
  hotbar: Span | null,
  footY: number,
  base: { right: number; top: number },
  leftSafe = 108,
  gap = 8,
): HandSpot {
  const minH = Math.max(48, panel.minH ?? 80);
  const live = obstacles.filter((b) => b.right > b.left && b.bottom > b.top);
  const rectAt = (r: number, t: number, h = panel.h): Span => ({ left: host.w - r - panel.w, right: host.w - r, top: t, bottom: t + h });
  const hits = (a: Span, b: Span) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
  const hitsAny = (r: number, t: number, h = panel.h) => {
    const me = rectAt(r, t, h);
    return live.filter((o) => hits(me, o));
  };
  const clipHotbar = (r: number, t: number): HandSpot => {
    const me = rectAt(r, t, panel.h);
    if (!hotbar || !(me.left < hotbar.right + gap && hotbar.left < me.right + gap && me.top < hotbar.bottom && me.bottom > hotbar.top)) {
      const avail = Math.max(0, Math.floor(footY - gap - t));
      return avail < panel.h ? { right: r, top: t, room: avail } : { right: r, top: t };
    }
    const above = Math.floor(hotbar.top - gap - t);
    const belowTop = Math.ceil(hotbar.bottom + gap);
    const below = Math.floor(footY - gap - belowTop);
    if (above >= minH || above >= below) return { right: r, top: t, room: Math.max(0, above) };
    return { right: r, top: belowTop, room: Math.max(0, below) };
  };

  let right = base.right;
  let top = base.top;
  const over = hitsAny(right, top);
  if (over.length) {
    // 1. Prefer placing cleanly to the left of RateCorner / ChargePane when horizontal room allows.
    const besideRight = Math.ceil(host.w - Math.min(...over.map((o) => o.left)) + gap);
    if (host.w - besideRight - panel.w >= leftSafe && !hitsAny(besideRight, top).length) {
      right = besideRight;
    } else {
      // 2. Narrow viewport: drop cleanly underneath the top-right Rate / Models here stack.
      let underTop = top;
      for (const card of [...live].sort((a, b) => a.top - b.top)) {
        if (hits(rectAt(right, underTop), card)) underTop = Math.ceil(card.bottom + gap);
      }
      const ceiling = hotbar && host.w - right - panel.w < hotbar.right + gap && hotbar.left < host.w - right + gap ? hotbar.top : footY;
      if (underTop + minH <= ceiling - gap) {
        top = underTop;
      } else {
        // Fallback: stay at besideRight clamped inside leftSafe, or stack below Rate with clamped room.
        const clampedRight = Math.max(base.right, Math.floor(host.w - leftSafe - panel.w));
        if (clampedRight > base.right && !hitsAny(clampedRight, top).length) right = clampedRight;
        else top = Math.min(underTop, Math.max(base.top, Math.floor(footY - minH - gap)));
      }
    }
  }
  return clipHotbar(right, top);
}
/** The boxes of `sel` that are drawn now. */
/** The rating corner is the model's immediate sibling. The comparison layer spans the canvas. */
export function rateCornerFor(root: Element) {
  const next = root.closest("[data-float-model]")?.nextElementSibling;
  return next?.matches("[data-rate-corner]") ? next : null;
}
export const RATE_CARDS = ":scope > :not([data-round-diff-overlay])";

export const drawnBoxes = (root: ParentNode, sel: string): DOMRect[] => [...root.querySelectorAll<HTMLElement>(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
/** What stands along the bottom of the sandbox: the model bar, the mark bar, the round's moves, Rig's keys, Play's hotbar, the anvil's bar. */
export const FOOT_BARS = "[data-model-board-foot],[data-model-board-markup],[data-sandrounds-moves],[data-rig-timeline],[data-play-hotbar],[data-anvil-bar],[data-builder-markup-strip]";

/**
 * CLEARPANELS: keeps `--rate-low` on the box around `view`: how far in from the right the rating column reaches, while it comes
 * down to the tools docked at the bottom (the gun bar, Rig's timeline), which end there; 0 while it stands above them. At most
 * 60% of the view, so a tool is never squeezed to a sliver. Returns the way to stop.
 */
export function keepRateLow(view: HTMLElement): () => void {
  const on = view.parentElement ?? view, KEY = "--rate-low";
  const fit = () => {
    const el = view.getBoundingClientRect(), docked = drawnBoxes(on, "[data-anvil-bar],[data-rig-timeline]");
    const column = drawnBoxes(on, "[data-rate-drawer],[data-highlight-target=rating]");
    const low = docked.length > 0 && column.some((c) => c.bottom > Math.min(...docked.map((d) => d.top)) - 8);
    const v = `${low ? Math.min(Math.round(el.width * 0.6), Math.round(el.right - Math.min(...column.map((c) => c.left))) + 8) : 0}px`;
    if (on.style.getPropertyValue(KEY) !== v) on.style.setProperty(KEY, v);
  };
  fit();
  const ro = new ResizeObserver(fit), t = viewInterval(fit, 300);
  ro.observe(view);
  return () => { ro.disconnect(); window.clearInterval(t); on.style.removeProperty(KEY); };
}
