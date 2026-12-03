/**
 * 🎬 ANIMPLAY (J, 3 Dec 2026: "Fov is wrong"): Play's field of view, the game's way. Minecraft's own default is 70°
 * ("Normal"); its slider runs 30 to 110 ("Quake Pro"). One kept number for every Play: the sandbox walk and Play's own
 * block world. Sprinting widens it by 15% and flying by 10%, as the game does.
 *
 * No imports: tests/animplay.mjs runs this file as it is.
 */
export const FOV_DEFAULT = 70;
export const FOV_MIN = 30;
export const FOV_MAX = 110;
/** The game draws your hand at 70° whatever the world's view is (GameRenderer.renderItemInHand). */
export const HAND_FOV = 70;
const KEY = "polio.play.fov.v1";

export function clampFov(v: number): number {
  return Number.isFinite(v) ? Math.max(FOV_MIN, Math.min(FOV_MAX, Math.round(v))) : FOV_DEFAULT;
}

/** The view J last chose (70 until he moves the slider). */
export function keptFov(): number {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? FOV_DEFAULT : clampFov(Number(v));
  } catch { return FOV_DEFAULT; }
}

/**
 * 🎞 ANIMAUDIT (J: one view setting): the view J chose with the slider, or null while he has never moved it. The model
 * view's 1st person follows it once he has; until then it keeps the Quake Pro 110° he asked for on 29 Nov. Read from
 * the browser once, then held (it is asked for every frame).
 */
let chosen: number | null | undefined;
export function chosenFov(): number | null {
  if (chosen === undefined) {
    try { const v = localStorage.getItem(KEY); chosen = v === null ? null : clampFov(Number(v)); } catch { chosen = null; }
  }
  return chosen;
}

export function keepFov(v: number): number {
  const f = clampFov(v);
  chosen = f;
  try { localStorage.setItem(KEY, String(f)); } catch { /* private window */ }
  return f;
}

/** The view right now: the kept one, wider while sprinting or flying. */
export function fovNow(base: number, p: { sprinting?: boolean; flying?: boolean }): number {
  return base * (p.flying ? 1.1 : p.sprinting ? 1.15 : 1);
}

/**
 * How much wider (and taller) a thing fixed to the eye must be drawn under a world view of `fov` to sit on screen
 * where the game's 70° hand pass would put it.
 */
export function handScale(fov: number): number {
  return Math.tan((fov * Math.PI) / 360) / Math.tan((HAND_FOV * Math.PI) / 360);
}
