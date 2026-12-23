/**
 * 🧯 C117 (P0: "Models → Cards turns white"): a browser keeps about 16 live 3D pictures and takes the oldest away when
 * one more is asked for. Every Floor ↔ Cards press left one behind (`renderer.dispose()` frees what was drawn, not the
 * picture itself), so after a few presses the main view was the oldest and went white. Two halves, used by every small
 * stage of the hub: `letGo` gives the picture back when its canvas has left the page, and `watchContext` stops drawing
 * while one is taken away and draws again when it is back. No three import: tests/c117-builder-p0-fixes.mjs.
 */
type Canvas = Pick<HTMLCanvasElement, "addEventListener" | "removeEventListener">;
export type ContextCare = { lost: () => boolean; stop: () => void };

export function watchContext(canvas: Canvas, on: { onLost?: () => void; onRestored?: () => void } = {}): ContextCare {
  let lost = false;
  /* Without preventDefault the browser never gives it back. */
  const gone = (e: Event) => { e.preventDefault(); if (lost) return; lost = true; on.onLost?.(); };
  const back = () => { if (!lost) return; lost = false; on.onRestored?.(); };
  canvas.addEventListener("webglcontextlost", gone);
  canvas.addEventListener("webglcontextrestored", back);
  return { lost: () => lost, stop: () => { canvas.removeEventListener("webglcontextlost", gone); canvas.removeEventListener("webglcontextrestored", back); } };
}

type Held = { domElement: { isConnected: boolean }; dispose: () => void; forceContextLoss: () => void };
/**
 * Frees a stage's renderer and, once its canvas is off the page, the 3D picture with it. A tick later, because React
 * mounts a view twice in development: the second stage draws on the same canvas, and a picture forced lost there would
 * leave it black.
 */
export function letGo(renderer: Held, later: (f: () => void) => unknown = (f) => setTimeout(f, 0)) {
  renderer.dispose();
  later(() => { if (!renderer.domElement.isConnected) renderer.forceContextLoss(); });
}
