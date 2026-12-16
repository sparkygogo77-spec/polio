/**
 * 🔦 LABFIX (J, 16 Dec 2026: "i cant draw as easily cmon"): a hand-drawn stroke made steady. Points closer than `min` px
 * to the last kept one are dropped (a still hand adds no wobble), then each point is the mean of `win` neighbours either
 * side; the two ends stay where the pen went down and came up. Pure: node tests run it.
 */
export type InkPt = [number, number];

export function smoothInk(pts: readonly InkPt[], win = 2, min = 1.5): InkPt[] {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const kept: InkPt[] = [[pts[0]![0], pts[0]![1]]];
  for (let i = 1; i < pts.length; i++) { const p = pts[i]!, l = kept[kept.length - 1]!; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= min || i === pts.length - 1) kept.push([p[0], p[1]]); }
  if (kept.length < 3 || win < 1) return kept;
  const n = kept.length;
  return kept.map((p, i) => {
    if (i === 0 || i === n - 1) return p;
    const r = Math.min(win, i, n - 1 - i);
    let x = 0, y = 0;
    for (let j = i - r; j <= i + r; j++) { x += kept[j]![0]; y += kept[j]![1]; }
    return [x / (2 * r + 1), y / (2 * r + 1)] as InkPt;
  });
}
