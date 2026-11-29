/**
 * WHAT IS HIDDEN BEHIND SOMETHING IS NOT PART OF THE PICK (🎨 CHATLOOK, J 29 Nov 2026: "the crosshair selection tool
 * doesnt work when im on the coordinator terminal chat viewing part and instaed gives me an overlay of both in the
 * interface which looks wrong, flaw that needs to befixed in multiple places").
 *
 * The coordinator panel's chat view lies over its chat panes (the panes stay in the page, under a black layer). The
 * pick copied what was in the page, not what J saw: the panes came along as parts of their own, each with its own
 * picture, and were laid over the messages on the board. One rule for every place the pick reads the page (the part
 * under the pointer, the named parts it cuts the piece into, the piece's picture, each part's own picture, the copy
 * that lays itself out again): an element that something solid lies over, wherever it can be seen, is left out.
 *
 * "Solid": what the page shows at a point is something outside the element, and that something (or what holds it,
 * up to where the two meet) paints a fill (a background at least 90% opaque, a picture, a canvas). A see-through
 * layer that only catches the pointer (a stretched link, a drag handle) hides nothing.
 */

/** The pick's own outline and tag. */
export const PICK_UI = (e: Element) => !!e.closest("[data-dissect-ui]");

const SOLID_TAGS = new Set(["IMG", "CANVAS", "VIDEO", "IFRAME", "svg"]);

/** The alpha of a computed colour, "rgb(…)" being 1 and "transparent" 0. */
export function alphaOf(c: string): number {
  if (!c || c === "transparent") return 0;
  const m = /^rgba?\(([^)]+)\)$/.exec(c.trim());
  if (!m) return 1;
  const parts = m[1]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 4) return 1;
  const a = parts[3]!;
  return a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a);
}

/** Does `hit`, or anything holding it below where it meets `el`, paint a fill over the point? */
function solidOver(hit: Element, el: Element): boolean {
  for (let e: Element | null = hit; e && !e.contains(el); e = e.parentElement) {
    if (SOLID_TAGS.has(e.tagName)) return true;
    const cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || cs.opacity === "0") continue;
    if (alphaOf(cs.backgroundColor) >= 0.9 && parseFloat(cs.opacity || "1") >= 0.9) return true;
  }
  return false;
}

/**
 * Whether `el` cannot be seen because something solid lies over it where we look (its middle and four corners, a
 * few pixels in, inside the window). Where it cannot be told (off the window, nothing at a point, the
 * tool's own layer only) it counts as seen: only a clear "covered" leaves a part out.
 */
export function coveredAt(el: Element, { doc = document, skip = PICK_UI }: { doc?: Document; skip?: (e: Element) => boolean } = {}): boolean {
  const r = el.getBoundingClientRect();
  const vw = doc.documentElement.clientWidth || 0, vh = doc.documentElement.clientHeight || 0;
  const x0 = Math.max(r.left, 0), y0 = Math.max(r.top, 0), x1 = Math.min(r.right, vw), y1 = Math.min(r.bottom, vh);
  if (x1 - x0 < 4 || y1 - y0 < 4) return false;
  const ix = Math.min(3, (x1 - x0) / 4), iy = Math.min(3, (y1 - y0) / 4);
  const pts: [number, number][] = [[(x0 + x1) / 2, (y0 + y1) / 2], [x0 + ix, y0 + iy], [x1 - ix, y0 + iy], [x0 + ix, y1 - iy], [x1 - ix, y1 - iy]];
  /* The middle and at least four of the five points: a small badge of the page's own in one corner (Next's dev mark)
     neither hides a part nor shows it. */
  let hid = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]!;
    /* The first thing drawn there that is not a tool's own layer (the pick's outline, Mark up's drawing sheet). */
    const hit = doc.elementsFromPoint(x, y).find((e) => !skip(e));
    const over = !!hit && !el.contains(hit) && !hit.contains(el) && solidOver(hit, el);
    if (over) hid++;
    else if (i === 0 || hid + (pts.length - 1 - i) < 4) return false;
  }
  return hid >= 4;
}

/**
 * Every element under `root` that is covered, outermost only (what is inside a covered element is covered with it).
 * Elements under 8 px are not looked at: they go with what holds them.
 */
export function coveredUnder(root: Element, opts: { doc?: Document; skip?: (e: Element) => boolean } = {}): Set<Element> {
  const out = new Set<Element>();
  const walk = (e: Element) => {
    for (const c of e.children) {
      const r = c.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) { walk(c); continue; }
      if (coveredAt(c, opts)) { out.add(c); continue; }
      walk(c);
    }
  };
  walk(root);
  return out;
}
