/**
 * Which map labels are drawn. They ignore depth, so two peaks in line stamped their names over each other. Labels are taken
 * most important first; one that would lie on a label already taken, or be cut by the view's side, waits.
 */
export interface LabelBox {
  /** Middle and size on screen, in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Higher goes first. */
  rank: number;
  /** From the camera: the nearer of two equals goes first. */
  distance: number;
  /** Drawn in the last pass: it keeps its place with a smaller gap, so labels do not blink while the map turns. */
  shown: boolean;
  /** Always drawn (the selected place). */
  keep?: boolean;
}

export function declutterLabels(labels: readonly LabelBox[], viewW: number, edge = 16): boolean[] {
  const out = labels.map(() => false);
  const taken: LabelBox[] = [];
  const order = labels
    .map((_, i) => i)
    .sort((a, b) => {
      const p = labels[a]!;
      const q = labels[b]!;
      return Number(!!q.keep) - Number(!!p.keep) || q.rank - p.rank || p.distance - q.distance || a - b;
    });
  for (const i of order) {
    const l = labels[i]!;
    const gap = l.shown ? 2 : 8;
    const side = l.shown ? edge : edge + 6;
    const cut = l.x - l.w / 2 < side || l.x + l.w / 2 > viewW - side;
    const covered = taken.some(
      (t) => Math.abs(t.x - l.x) < (t.w + l.w) / 2 + gap && Math.abs(t.y - l.y) < (t.h + l.h) / 2 + gap,
    );
    if (!l.keep && (cut || covered)) continue;
    out[i] = true;
    taken.push(l);
  }
  return out;
}
