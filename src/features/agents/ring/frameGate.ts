/**
 * 🦖 MODELGRID job 5 (J, 8 Dec 2026 03:27: "the ring is very laggy to not only drag around but just have open").
 *
 * The orrery redraws the whole board through React on each frame it draws. Before this, a drag drew twice a frame (each
 * pointermove drew, and the frame loop drew again; a 125-1000 Hz mouse sent several moves a frame) and the pointer
 * merely resting on the board drew at the screen's full rate (60-144 a second). Now a drag only marks the board dirty and
 * the frame loop draws it once; hover drift runs at HOVER_FPS, idle drift at IDLE_FPS. Pure, so tests read it.
 */
export const HOVER_FPS = 30;

export type Gate = { now: number; last: number; still: boolean; busy: boolean; hidden: boolean; over: boolean; dragging: boolean; dirty: boolean; idleFps: number };

/** Should this animation frame draw the board? At most once per frame, and only as often as what is going on needs. */
export function wantsDraw(g: Gate): boolean {
  if (g.hidden) return false;
  /* A drag that moved since the last draw: draw this frame (once, however many pointer moves came in). */
  if (g.dirty) return true;
  if (g.still || !g.busy) return false;
  if (g.dragging) return true;
  const fps = g.over ? HOVER_FPS : g.idleFps;
  return g.now - g.last >= 1000 / fps - 2;
}
