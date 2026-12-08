export type Rect = { left: number; top: number; right: number; bottom: number };
/**
 * 🎨 HUEFONT (J, 7 Dec 05:59: "always make sure its out of the way from what is right clicked on, prefer the outer bounds
 * off the interface board"): where the wheel stands for a part. First choice: just outside the board's own edge (the side
 * nearest the hand, level with it); else just outside the part; else where the hand is. A spot counts only if the wheel
 * fits on screen there whole, so the clamp after it never pulls it back over the part. Pure, for a check with node.
 */
export function clearSpot(hand: { x: number; y: number }, part: Rect | null, board: Rect | null, R: number, screen: { w: number; h: number; below: number }): [number, number] {
  const fits = ([x, y]: [number, number]) => x - R >= 0 && x + R <= screen.w && y - R >= 0 && y + screen.below <= screen.h;
  const clampY = (y: number) => Math.max(R, Math.min(screen.h - screen.below, y));
  const clampX = (x: number) => Math.max(R, Math.min(screen.w - R, x));
  const around = (r: Rect, gap: number): [number, number][] => [
    [r.left - gap - R, clampY(hand.y)], [r.right + gap + R, clampY(hand.y)],
    [clampX(hand.x), r.top - gap - R], [clampX(hand.x), r.bottom + gap + R],
  ];
  const near = (list: [number, number][]) => list.filter(fits).sort((a, b) => Math.hypot(a[0] - hand.x, a[1] - hand.y) - Math.hypot(b[0] - hand.x, b[1] - hand.y))[0];
  return (board && near(around(board, 6))) || (part && near(around(part, 6))) || [hand.x, hand.y];
}
