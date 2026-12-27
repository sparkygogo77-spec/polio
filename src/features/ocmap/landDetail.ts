/** Fine folds of light and shade on steep land, seen only from close up. Brightness only: the height colours keep their hue. No Three.js. */

/** The most the land's brightness may change, up or down. */
export const DETAIL_LIMIT = 0.12;

const ramp = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** How much of the detail shows with the camera this far off: all at the closest zoom, none from halfway to the full-county view. */
export function detailStrength(away: number, closest: number, fullCounty: number): number {
  return 1 - ramp(0, 0.5, (away - closest) / Math.max(1, fullCounty - closest));
}

// DETAIL_GLSL is these same sums for the graphics card: change both together.

const fract = (v: number) => v - Math.floor(v);

/** A steady random number, 0 to 1, for each whole-number spot. */
function speck(ix: number, iz: number): number {
  const a = fract(ix * 0.1031);
  const b = fract(iz * 0.1031);
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2 * d) * (a + d));
}

/** Smooth random hills, 0 to 1, one unit apart. */
function bumps(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const u = ramp(0, 1, x - ix);
  const v = ramp(0, 1, z - iz);
  const north = speck(ix, iz) * (1 - u) + speck(ix + 1, iz) * u;
  const south = speck(ix, iz + 1) * (1 - u) + speck(ix + 1, iz + 1) * u;
  return north * (1 - v) + south * v;
}

/** One size of fold lit from the north-west, about -1 to 1. Turned by its own angle, and gone before it is under two pixels wide. */
function folds(x: number, z: number, size: number, turnCos: number, turnSin: number, unitsPerPx: number): number {
  const u = (x * turnCos - z * turnSin) / size;
  const v = (x * turnSin + z * turnCos) / size;
  const du = 0.3 * (turnCos - turnSin);
  const dv = 0.3 * (turnSin + turnCos);
  return (bumps(u + du, v + dv) - bumps(u - du, v - dv)) * (1 - ramp(0.25, 0.5, unitsPerPx / size));
}

/** What to multiply the land's colour by. `grade` is its steepness (1 is 45 degrees in life) and `strength` how much shows. */
export function landDetail(x: number, z: number, grade: number, unitsPerPx: number, strength: number): number {
  const all =
    folds(x, z, 0.9, 0.8, 0.6, unitsPerPx) * 2.2 + folds(x, z, 0.41, 0.28, 0.96, unitsPerPx) * 1.7 + folds(x, z, 0.19, -0.6, 0.8, unitsPerPx) * 1.1;
  const steep = 0.05 + 0.95 * ramp(0.05, 0.25, grade);
  return 1 + DETAIL_LIMIT * Math.min(1, Math.max(-1, all)) * steep * strength;
}

export const DETAIL_GLSL = `
float speck(float ix, float iz) {
  float a = fract(ix * 0.1031);
  float b = fract(iz * 0.1031);
  float d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2.0 * d) * (a + d));
}
float bumps(float x, float z) {
  float ix = floor(x);
  float iz = floor(z);
  float u = smoothstep(0.0, 1.0, x - ix);
  float v = smoothstep(0.0, 1.0, z - iz);
  float north = speck(ix, iz) * (1.0 - u) + speck(ix + 1.0, iz) * u;
  float south = speck(ix, iz + 1.0) * (1.0 - u) + speck(ix + 1.0, iz + 1.0) * u;
  return north * (1.0 - v) + south * v;
}
float folds(float x, float z, float size, float turnCos, float turnSin, float unitsPerPx) {
  float u = (x * turnCos - z * turnSin) / size;
  float v = (x * turnSin + z * turnCos) / size;
  float du = 0.3 * (turnCos - turnSin);
  float dv = 0.3 * (turnSin + turnCos);
  return (bumps(u + du, v + dv) - bumps(u - du, v - dv)) * (1.0 - smoothstep(0.25, 0.5, unitsPerPx / size));
}
float landDetail(float x, float z, float grade, float unitsPerPx, float strength) {
  float all = folds(x, z, 0.9, 0.8, 0.6, unitsPerPx) * 2.2 + folds(x, z, 0.41, 0.28, 0.96, unitsPerPx) * 1.7 + folds(x, z, 0.19, -0.6, 0.8, unitsPerPx) * 1.1;
  float steep = 0.05 + 0.95 * smoothstep(0.05, 0.25, grade);
  return 1.0 + ${DETAIL_LIMIT} * min(1.0, max(-1.0, all)) * steep * strength;
}
`;
