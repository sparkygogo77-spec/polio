/** 🧭 What a sideways strip shows about the part that is out of sight (ScrollStrip.tsx). Import-free: a Node test reads it. */
type Strip = { left: number; width: number; full: number };

/** How many items are cut or hidden past each edge (an item cut by more than 4 px counts); 0 at an end. */
export function stripCue(s: Strip, items: readonly { l: number; r: number }[]): { left: number; right: number } {
  if (s.full - s.width <= 1) return { left: 0, right: 0 };
  return { left: items.filter((i) => i.l < s.left - 4).length, right: items.filter((i) => i.r > s.left + s.width + 4).length };
}

/** The fade on the edges with more behind them. */
export function stripMask(cue: { left: number; right: number }): string | undefined {
  if (!cue.left && !cue.right) return undefined;
  return `linear-gradient(90deg, ${cue.left ? "transparent, #000 72px" : "#000"}, ${cue.right ? "#000 calc(100% - 72px), transparent" : "#000"})`;
}

/** How far an up-and-down wheel moves the strip: 0 when it has nowhere to go that way, or the wheel is a sideways one. */
export function wheelStep(s: Strip, dx: number, dy: number): number {
  if (Math.abs(dx) >= Math.abs(dy)) return 0;
  const room = dy > 0 ? s.full - s.width - s.left : s.left;
  return room > 1 ? Math.sign(dy) * Math.min(Math.abs(dy), room) : 0;
}
