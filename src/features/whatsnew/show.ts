/**
 * Hover an update to see it; press it to go there (J, 23 Nov 2026).
 *
 * `MergeNews.tsx` asks these: where a part is drawn (on the page, even if
 * scrolled away), how to bring a hidden one on screen by pressing its `path`
 * in order, and where the small tip goes beside an outlined part. Nothing
 * here presses anything except `runPath`, and the card only calls that on a
 * press, never on hover.
 */

export interface Box { left: number; top: number; width: number; height: number }

/** The element, if it is drawn anywhere (scrolled away counts; hidden, folded or zero-sized does not). Never throws. */
export function drawn(sel: string | undefined, root: Pick<Document, "querySelector"> = document): Element | null {
  if (!sel) return null;
  /* The first match that is drawn: a hidden copy earlier in the page (a folded panel, a closed menu) is passed over. */
  let all: Element[] = [];
  try { all = "querySelectorAll" in root ? [...(root as Document).querySelectorAll(sel)] : [root.querySelector(sel)].filter((e): e is Element => !!e); } catch { return null; }
  for (const el of all) {
    if (typeof el.getBoundingClientRect !== "function") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const seen = (el as Element & { checkVisibility?: (o: object) => boolean }).checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true });
    if (seen !== false) return el;
  }
  return null;
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Wait up to `ms` for `sel` to be drawn. */
async function until(sel: string, ms: number): Promise<Element | null> {
  const end = Date.now() + ms;
  for (;;) {
    const el = drawn(sel);
    if (el || Date.now() > end) return el;
    await wait(80);
  }
}

/**
 * Bring `target` on screen by pressing `path` in order, then return it (or
 * null if it never showed). Steps already behind us are skipped: we start
 * after the furthest step that is drawn now, so a panel that is already open
 * is not pressed shut again. When the target is already drawn, nothing is
 * pressed.
 */
export async function runPath(target: string, path: string[], stepMs = 2500): Promise<Element | null> {
  if (drawn(target)) return drawn(target);
  let from = 0;
  for (let i = path.length - 1; i > 0; i--) if (drawn(path[i])) { from = i; break; }
  for (let i = from; i < path.length; i++) {
    const el = await until(path[i]!, stepMs);
    if (!el) return null;
    (el as HTMLElement).click?.();
    const next = path[i + 1] ?? target;
    await until(next, stepMs);
    if (drawn(target)) break;
  }
  return until(target, stepMs);
}

/** Where a tip of `w` by `h` goes beside `box`: right if it fits, else left, else below, else above; kept inside the window. */
export function tipSpot(box: Box, w: number, h: number, vw: number, vh: number, gap = 10): { left: number; top: number } {
  const clampX = (x: number) => Math.max(8, Math.min(vw - w - 8, x));
  const clampY = (y: number) => Math.max(8, Math.min(vh - h - 8, y));
  if (box.left + box.width + gap + w <= vw - 8) return { left: box.left + box.width + gap, top: clampY(box.top) };
  if (box.left - gap - w >= 8) return { left: box.left - gap - w, top: clampY(box.top) };
  if (box.top + box.height + gap + h <= vh - 8) return { left: clampX(box.left), top: box.top + box.height + gap };
  return { left: clampX(box.left), top: clampY(box.top - gap - h) };
}
