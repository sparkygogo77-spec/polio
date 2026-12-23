/**
 * 🪟 LATESIZE (J, 22 Dec 2026: "when i drag the builder tab the sandbox goes black and seems to reaload on every move"):
 * giving a 3D canvas a new size empties it, and a ResizeObserver speaks after this frame was drawn but before the browser
 * paints. Sized there, the browser paints one empty (black) picture for every step of a drag. So the watcher only marks
 * the size as due, and the next frame takes it just before it draws: the old picture stands until the new one is ready.
 * The model view, the hand and Play each did this by hand (`sizeDue`); this is the same rule for every small stage.
 * No three import: tests/c122-opus-audit.mjs.
 */
export interface LateSize {
  /** The box changed: take it at the next frame. */
  mark: () => void;
  /** Called just before drawing. True when a new size was taken. */
  settle: () => boolean;
}

/** `take` sets the size; `ask` asks for a frame, for a stage that only draws when something changed. */
export function lateSize(take: () => void, ask?: () => void): LateSize {
  let due = false;
  return {
    mark: () => { due = true; ask?.(); },
    settle: () => { if (!due) return false; due = false; take(); return true; },
  };
}

/**
 * Told when the window lands on a screen with other pixels (or the zoom changes). A ResizeObserver says nothing then when
 * the box keeps its CSS size, so a view kept the first screen's sharpness. Returns how to stop.
 */
export function watchDpr(on: (dpr: number) => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  let asked: MediaQueryList | null = null;
  const hit = () => { watch(); on(window.devicePixelRatio || 1); };
  const stop = () => { asked?.removeEventListener("change", hit); asked = null; };
  /* The question names one pixel ratio, so it is asked anew for each. */
  const watch = () => { stop(); asked = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`); asked.addEventListener("change", hit); };
  watch();
  return stop;
}
