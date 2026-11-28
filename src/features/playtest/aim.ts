/**
 * 🎮 PLAYTEST part 1 (J, 28 Nov 2026: "a crosshair in the model for where the actual center would be for the game
 * because the 2nd web swing click anchor seems to be a very click flick and im not sure if it is accurate"):
 * for a baked web take, each moment a web leaves the hand, how far the anchor was from where the crosshair pointed,
 * and how fast the view was turning to get there.
 *
 * Pure maths on samples of the take (no three.js), so a test or the mod can run it too.
 * Units: blocks, seconds, degrees.
 */
export type Vec3 = [number, number, number];

/** One look at the take at time t: the eye and where it looks (the crosshair), the line, the anchor pad. */
export type AimSample = {
  t: number;
  eye: Vec3;
  /** Where the 1st-person view looks: the crosshair's direction (any length). */
  forward: Vec3;
  /** The web line is out of the hand (drawn). */
  line: boolean;
  /** The anchor pad: where it is and whether it is shown (scaled up). */
  pad: Vec3 | null;
  padOn: boolean;
};

export type AimShot = {
  /** Which web of the take, 1-based. */
  n: number;
  /** Seconds into the take the web left the hand. */
  t: number;
  /** Where it stuck. */
  anchor: Vec3;
  /** Blocks from the eye to the anchor. */
  distance: number;
  /** Angle between the crosshair and the anchor at the shot, degrees. 0 = dead centre. */
  offDeg: number;
  /** How fast the view was turning just before the shot (fastest over the last 0.25 s), degrees a second. */
  turnDegPerS: number;
  /** How far the view turned in the 0.25 s before the shot, degrees. */
  turnedDeg: number;
  /** Where the crosshair pointed at the shot, at the anchor's distance (for the marker). */
  aimPoint: Vec3;
};

/** How far back "just before the shot" reaches, seconds: about a quick flick of the mouse. */
export const FLICK_WINDOW = 0.25;
/** An anchor counts as new when the pad has moved this far (blocks) or comes back after being hidden. */
const NEW_ANCHOR = 0.5;
/** How long after the line leaves the hand the anchor may take to show (line flight at 160 blocks/s over 50 blocks is 0.31 s). */
const ANCHOR_WAIT = 0.4;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: Vec3): Vec3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Angle between two directions, degrees. */
export const angleDeg = (a: Vec3, b: Vec3) => {
  const x = norm(a), y = norm(b);
  const d = Math.max(-1, Math.min(1, x[0] * y[0] + x[1] * y[1] + x[2] * y[2]));
  return (Math.acos(d) * 180) / Math.PI;
};

/** Finds each web shot in the samples (in time order) and measures the aim. */
export function findShots(samples: AimSample[]): AimShot[] {
  const shots: AimShot[] = [];
  let lastAnchor: Vec3 | null = null;
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i]!;
    if (!s.line || samples[i - 1]!.line) continue;
    /* The line just left the hand. Its anchor: the pad when it next shows at a new place. */
    let anchor: Vec3 | null = null;
    for (let j = i; j < samples.length && samples[j]!.t - s.t <= ANCHOR_WAIT; j++) {
      const p = samples[j]!.pad;
      if (!p || !samples[j]!.padOn) continue;
      const wasHidden = j > 0 && !samples[j - 1]!.padOn;
      if (!lastAnchor || len(sub(p, lastAnchor)) > NEW_ANCHOR || wasHidden) { anchor = p; break; }
    }
    if (!anchor) continue;
    lastAnchor = anchor;
    const toAnchor = sub(anchor, s.eye);
    const distance = len(toAnchor);
    const offDeg = angleDeg(s.forward, toAnchor);
    let turnDegPerS = 0, turnedDeg = 0;
    for (let j = i; j > 0 && s.t - samples[j - 1]!.t <= FLICK_WINDOW + 1e-9; j--) {
      const a = samples[j - 1]!, b = samples[j]!;
      const dt = b.t - a.t;
      if (dt > 0) turnDegPerS = Math.max(turnDegPerS, angleDeg(a.forward, b.forward) / dt);
      turnedDeg = angleDeg(a.forward, s.forward);
    }
    const f = norm(s.forward);
    shots.push({
      n: shots.length + 1, t: s.t, anchor, distance, offDeg, turnDegPerS, turnedDeg,
      aimPoint: [s.eye[0] + f[0] * distance, s.eye[1] + f[1] * distance, s.eye[2] + f[2] * distance],
    });
  }
  return shots;
}

/** One plain line for J: "2nd web: 38° off the crosshair, view turning 420°/s". */
export function aimWords(s: AimShot): string {
  const nth = ["1st", "2nd", "3rd"][s.n - 1] ?? `${s.n}th`;
  return `${nth} web: ${Math.round(s.offDeg)}° off the crosshair · view turning ${Math.round(s.turnDegPerS)}°/s · ${s.distance.toFixed(1)} blocks`;
}
