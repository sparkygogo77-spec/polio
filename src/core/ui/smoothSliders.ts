/**
 * 🧰 SANDPANELS (J, 9 Dec: "make sure all slider bars in the biulder dont cause lag when using them"): every slider in
 * the Builder (`<input type="range">`) hands its drag to the page at most once per painted frame. While a slider is
 * dragged the browser can fire its input event several times between two frames, and each one re-drew the panel and
 * re-ran whatever the slider drives (a world, a sim, a model); now the first of a frame goes at once and the rest of
 * that frame wait and go as one, with the newest value, before the next frame. The release (`change`) always lands
 * with the final value. A slider can opt out with `data-smooth="off"`.
 *
 * Installed once, by the app shell, on `window` in the capture phase (before React's own listener on its root).
 */
const passing = new WeakSet<Event>();
let goneThisFrame = new WeakSet<Element>();
/** The sliders waiting for the next frame, with the value the hand left each at (a redraw meanwhile may reset it). */
const held = new Map<HTMLInputElement, string>();
let raf = 0;

const setValue = typeof window === "undefined" ? undefined : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
const isRange = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.type === "range";

function send(el: HTMLInputElement, value?: string) {
  /* the prototype's own setter: React watches the element's, and would take this for its own redraw and skip onChange */
  if (value !== undefined && el.value !== value) setValue?.call(el, value);
  const ev = new Event("input", { bubbles: true });
  passing.add(ev);
  el.dispatchEvent(ev);
}

function frame() {
  raf = 0;
  goneThisFrame = new WeakSet();
  const list = [...held];
  held.clear();
  for (const [el, v] of list) { goneThisFrame.add(el); if (el.isConnected) send(el, v); }
  if (list.length) raf = requestAnimationFrame(frame);
}

function onInput(e: Event) {
  const el = e.target;
  if (!isRange(el) || passing.has(e) || el.dataset.smooth === "off") return;
  if (!goneThisFrame.has(el)) { goneThisFrame.add(el); if (!raf) raf = requestAnimationFrame(frame); return; }
  e.stopImmediatePropagation();
  held.set(el, el.value);
  if (!raf) raf = requestAnimationFrame(frame);
}

/** The release: a value still waiting goes first, so the change lands on the newest value. */
function onChange(e: Event) {
  const el = e.target;
  if (!isRange(el) || !held.has(el)) return;
  held.delete(el);
  send(el, el.value);
}

let installed = false;
export function installSmoothSliders(): () => void {
  if (installed || typeof window === "undefined") return () => {};
  installed = true;
  window.addEventListener("input", onInput, true);
  window.addEventListener("change", onChange, true);
  return () => { installed = false; window.removeEventListener("input", onInput, true); window.removeEventListener("change", onChange, true); if (raf) cancelAnimationFrame(raf); raf = 0; held.clear(); };
}
