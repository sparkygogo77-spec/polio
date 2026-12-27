/**
 * ⚡ BUILDERFAST (12 Dec 2026): is anybody here? Nobody has moved the pointer, pressed, scrolled or typed for a while, or
 * the tab is hidden: the Builder rests, and what only moves for its own sake (rings, glows, a standing world) holds
 * where it is. The first move wakes everything in the same frame, from where it stood.
 *
 *   calm   20 s untouched: the rings, the orbit and the endless glows; ages count every 15 s instead of every second
 *   still  a model view or a brought-in site: 3 minutes, or 45 s once another window has the keyboard
 *
 * A browser driven by a test never rests (a test watches without touching) unless it sets `window.__restMs`.
 */
export type Rest = "calm" | "still";

const CALM_MS = 20_000, STILL_MS = 180_000, STILL_AWAY_MS = 45_000, LOOK_MS = 5000;
type Win = Window & { __restMs?: Partial<Record<Rest, number>> };

const resting: Record<Rest, boolean> = { calm: false, still: false };
const heard: Record<Rest, Set<(rest: boolean) => void>> = { calm: new Set(), still: new Set() };
let touched = 0, started = false;
let at = "";

const limit = (r: Rest): number => {
  const asked = (window as Win).__restMs?.[r];
  if (typeof asked === "number") return asked;
  if (navigator.webdriver) return Infinity;
  return r === "calm" ? CALM_MS : document.hasFocus() ? STILL_MS : STILL_AWAY_MS;
};
function set(r: Rest, on: boolean) {
  if (resting[r] === on) return;
  resting[r] = on;
  for (const fn of [...heard[r]]) { try { fn(on); } catch (e) { console.error("[builder] at rest", e); } }
}
function look() {
  const idle = performance.now() - touched;
  for (const r of ["calm", "still"] as const) set(r, document.hidden || idle >= limit(r));
  hold();
}
function touch(e?: Event) {
  /* The browser sends a move of its own when the page shifts under a pointer that stands still: not a hand. */
  /* With the mouse taken by a view (Play), its place on the screen never changes: there the movement itself tells. */
  const turned = e?.type === "pointermove" && !!document.pointerLockElement && !!((e as PointerEvent).movementX || (e as PointerEvent).movementY);
  if (e?.type === "pointermove" && !turned) { const p = e as PointerEvent, k = `${p.screenX},${p.screenY}`; if (k === at) return; at = k; }
  touched = performance.now();
  if ((resting.calm || resting.still) && !document.hidden) { set("calm", false); set("still", false); hold(); }
}

/** Once per page (the first thing that asks starts it). */
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  touched = performance.now();
  for (const k of ["pointermove", "pointerdown", "wheel", "keydown", "touchstart", "focus", "dragover"]) window.addEventListener(k, touch, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? look() : touch()));
  window.setInterval(look, LOOK_MS);
}

/** Somebody is here though no hand moved (a chat is working in J's Builder): as good as a touch. */
export function stir() { start(); touch(); }

/** Is it resting now? */
export function atRest(r: Rest): boolean { start(); return resting[r]; }
/** Told on every change; returns how to stop listening. */
export function onRest(r: Rest, fn: (rest: boolean) => void): () => void {
  start();
  heard[r].add(fn);
  return () => { heard[r].delete(fn); };
}

/* ---- the endless animations ---------------------------------------------------------------------------------
   One glow that never ends makes the browser draw the whole window again 60 times a second. At rest they hold; one
   that ends by itself (a card sliding in, a fade) always plays. A style's own animation is held by a style (never
   `pause()`, which would stop the page's own play-state rules from working on it ever after). */
const HOLD = "data-rest-hold";
const held = new Set<Element>(), paused = new Set<Animation>();
function hold() {
  if (!resting.calm) {
    for (const el of held) el.removeAttribute(HOLD);
    for (const a of paused) { try { if (a.playState === "paused") a.play(); } catch { /* its element is gone */ } }
    held.clear(); paused.clear();
    return;
  }
  for (const a of document.getAnimations?.() ?? []) {
    if (a.playState !== "running") continue;
    const fx = a.effect as KeyframeEffect | null, el = fx?.target;
    if (!el || fx.getComputedTiming().iterations !== Infinity) continue;
    /* What is on the board is J's own site: it plays until a model view would stop too. */
    if (!resting.still && el.closest("[data-frame]")) continue;
    if (typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation) { el.setAttribute(HOLD, ""); held.add(el); }
    else { a.pause(); paused.add(a); }
  }
}
/* The `:not(#…)` only adds weight: the board's own "these parts play" rule is `!important` too (`BOARD_MOTION_CSS`). */
const STRONG = `[${HOLD}]:not(#rest#rest#rest)`;
export const HOLD_CSS = `${STRONG},${STRONG}::before,${STRONG}::after{animation-play-state:paused!important}`;

/** The shell starts it, with the one style rule it needs. */
export function installAtRest(): () => void {
  start();
  const s = document.createElement("style");
  s.setAttribute("data-at-rest", "");
  s.textContent = HOLD_CSS;
  document.head.append(s);
  return () => s.remove();
}

/** A frame loop that stands while the Builder rests and goes on with the first move. Returns how to end it. */
export function frameLoop(fn: (now: number) => void, r: Rest = "still"): () => void {
  let raf = 0, gone = false;
  const go = (now: number) => { raf = 0; if (gone) return; fn(now); if (!raf && !gone && !atRest(r)) raf = requestAnimationFrame(go); };
  const off = onRest(r, (rest) => { if (!rest && !raf && !gone) raf = requestAnimationFrame(go); });
  raf = requestAnimationFrame(go);
  return () => { gone = true; cancelAnimationFrame(raf); off(); };
}
/** `setInterval` for a panel of a model view: it stands while the view does (a hidden tab included). */
export function viewInterval(fn: () => void, ms: number): number {
  return window.setInterval(() => { if (!atRest("still")) fn(); }, ms);
}

/**
 * `setInterval` for what is only worth doing while somebody can see it (a read for a panel, an age, a measure): a hidden
 * tab skips its turns. Cleared with `clearInterval`, like any other.
 */
export function shownInterval(fn: () => void, ms: number): number {
  return window.setInterval(() => { if (!document.hidden) fn(); }, ms);
}
