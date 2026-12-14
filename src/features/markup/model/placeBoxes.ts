/**
 * 🖍 MARKNOTES: where each note's box stands: right of what it marks, else left, over or under it, else the nearest free
 * place; inside the view; never on another note's box, nor on a panel, bar or map (`blocked`). Pure, so a Node test reads it.
 */
export interface Spot { x: number; y: number; x0: number; y0: number; y1: number }
export interface Rect { x: number; y: number; w: number; h: number }
export function placeBoxes(spots: readonly Spot[], view: { w: number; h: number }, box: { w: number; h: number }, blocked: readonly Rect[] = [], gap = 12): { x: number; y: number }[] {
  const put: { x: number; y: number }[] = [];
  const keep = (v: number, hi: number) => Math.max(4, Math.min(v, hi - 4));
  const hits = (x: number, y: number) =>
    put.some((p) => Math.abs(p.x - x) < box.w && Math.abs(p.y - y) < box.h + 4) ||
    blocked.some((b) => x < b.x + b.w + 4 && x + box.w > b.x - 4 && y < b.y + b.h + 4 && y + box.h > b.y - 4);
  for (const s of spots) {
    const mid = (s.x0 + s.x) / 2 - box.w / 2, row = s.y - box.h / 2;
    const tries: [number, number][] = [];
    if (s.x + gap + box.w <= view.w - 4) tries.push([s.x + gap, row]);
    if (s.x0 - gap - box.w >= 4) tries.push([s.x0 - gap - box.w, row]);
    if (s.y0 - gap - box.h >= 4) tries.push([mid, s.y0 - gap - box.h]);
    tries.push([mid, s.y1 + gap]);
    const inside = tries.map(([x, y]): [number, number] => [keep(x, view.w - box.w), keep(y, view.h - box.h)]);
    let at = inside.find(([x, y]) => !hits(x, y));
    if (!at) {
      /* the nearest free place to where it would have stood, up and down before sideways */
      const [hx, hy] = inside[0]!;
      let near = Infinity;
      for (let dy = -30; dy <= 30; dy++) for (let dx = -24; dx <= 24; dx++) {
        const x = keep(hx + dx * 32, view.w - box.w), y = keep(hy + dy * (box.h + 4), view.h - box.h), d = Math.hypot((x - hx) * 1.5, y - hy);
        if (d < near && !hits(x, y)) { near = d; at = [x, y]; }
      }
      at ??= [hx, hy];
    }
    put.push({ x: at[0], y: at[1] });
  }
  return put;
}
