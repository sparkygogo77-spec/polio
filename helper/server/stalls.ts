/**
 * 🫀 HELPERSTEADY: the Helper's own record of when it could not answer, so "it keeps turning off" has a time and a length next
 * time. A clock that should tick every second and came late by `overMs` was held up that long. One line a minute at most.
 */
export function watchStalls(say: (line: string) => void, overMs = 2500, now: () => number = Date.now): () => void {
  let last = now(), said = 0, held = 0, times = 0;
  const t = setInterval(() => {
    const at = now(), late = at - last - 1000;
    last = at;
    if (late > 5 * 60_000) return; // the PC slept
    if (late > overMs) { held = Math.max(held, late); times++; }
    if (times && at - said >= 60_000) { say(`Held up: nothing was answered for ${(held / 1000).toFixed(1)} s${times > 1 ? ` (the longest of ${times})` : ""}`); said = at; held = 0; times = 0; }
  }, 1000);
  t.unref?.();
  return () => clearInterval(t);
}
