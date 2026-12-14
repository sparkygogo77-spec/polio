/**
 * 🔨 ANVILFORGE (J, 12 Dec 2026): the sun's light in the sandbox, really worked out. The hour gives the sun's place on its
 * arc; its height gives how much air the light comes through (Kasten and Young's air mass), and each colour loses what
 * that much air scatters out of it (Rayleigh, more of the blue; plus haze). So noon is white and hard, evening is long,
 * low and orange, and at night the moon's thin blue light takes over from the other side.
 *
 * Import-free: tests/anvilforge.mjs runs this file as it is.
 */
export type RGB = [number, number, number];
export type Daylight = {
  /** towards what lights the world (the sun, or the moon at night) */ dir: RGB;
  /** degrees over the horizon (the sun's, under 0 at night) */ height: number;
  /** its colour, the strongest channel 1 */ colour: RGB;
  /** times the plain noon light */ power: number;
  /** times the plain light of the sky */ sky: number;
  top: RGB; horizon: RGB; moon: boolean;
};
const RAD = Math.PI / 180;
/** The noon sun stands this far off straight up (about the place the fixed sun had). */
const TILT = 28;
/** What one thickness of clean air takes out of red, green and blue (680, 550 and 440 nm), and haze out of all. */
const AIR: RGB = [0.043, 0.098, 0.235], HAZE = 0.07;
/** The game's clear-sky sun tint (the pack's noon colour, its strongest channel 1). */
const TINT: RGB = [1, 0.846, 0.577];

export const START_HOUR = 10.5;
/** A day in the game: 20 minutes. */
export const DAY_S = 1200;

/** Thicknesses of air at a height over the horizon: 1 straight up, about 38 at the horizon. */
export function airMass(deg: number): number { const h = Math.max(0, deg); return 1 / (Math.sin(h * RAD) + 0.50572 * Math.pow(h + 6.07995, -1.6364)); }
const through = (deg: number): RGB => { const m = airMass(deg); return AIR.map((a) => Math.exp(-(a + HAZE) * m)) as RGB; };
const NOON = through(90 - TILT);
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Towards the sun at an hour (0..24): up in the east (+x) at 6, over the south (+z) at 12, down in the west at 18. */
export function sunDir(hour: number): RGB {
  const a = ((hour - 6) / 12) * Math.PI, c = Math.cos(a), s = Math.sin(a);
  return [c, s * Math.cos(TILT * RAD), s * Math.sin(TILT * RAD)];
}
/** Linear colours of the sky: day (J's reference sky), the low sun's, and night. */
const DAY_TOP: RGB = [0.105, 0.27, 0.686], DAY_LOW: RGB = [0.584, 0.716, 0.863], DUSK_LOW: RGB = [0.86, 0.34, 0.12], DUSK_TOP: RGB = [0.09, 0.12, 0.33], NIGHT_TOP: RGB = [0.004, 0.007, 0.022], NIGHT_LOW: RGB = [0.012, 0.018, 0.045];

/** 💎 LIGHTLAB: the light workshop turns the sun round the world (degrees) and makes its sky brighter or darker. */
export const SKYSET = { turn: 0, sky: 1 };
export function daylight(hour: number): Daylight {
  const d = dayOf(hour); if (!SKYSET.turn && SKYSET.sky === 1) return d;
  const a = SKYSET.turn * RAD, c = Math.cos(a), s = Math.sin(a), [x, y, z] = d.dir, k = (v: RGB): RGB => [v[0] * SKYSET.sky, v[1] * SKYSET.sky, v[2] * SKYSET.sky];
  return { ...d, dir: [x * c + z * s, y, z * c - x * s], sky: d.sky * SKYSET.sky, top: k(d.top), horizon: k(d.horizon) };
}
function dayOf(hour: number): Daylight {
  const d = sunDir(hour), height = Math.asin(Math.max(-1, Math.min(1, d[1]))) / RAD;
  const day = smooth(-7, 14, height), dusk = smooth(-9, 1, height) * (1 - smooth(4, 26, height));
  const top = mix(mix(NIGHT_TOP, DAY_TOP, day), DUSK_TOP, dusk * 0.6), horizon = mix(mix(NIGHT_LOW, DAY_LOW, day), DUSK_LOW, dusk * 0.85);
  const sky = 0.1 + 0.9 * day;
  if (height > -1.5) {
    const t = through(height), raw = t.map((v, i) => (v / NOON[i]!) * TINT[i]!) as RGB, most = Math.max(...raw);
    /* the disc goes under the horizon over the last two degrees */
    return { dir: height > 0.5 ? d : norm([d[0], Math.sin(0.5 * RAD), d[2]]), height, colour: raw.map((v) => v / most) as RGB, power: most * smooth(-1.5, 3, height), sky, top, horizon, moon: false };
  }
  const up: RGB = [-d[0], -d[1], -d[2]];
  return { dir: norm([up[0], Math.max(0.08, up[1]), up[2]]), height, colour: [0.62, 0.76, 1], power: 0.16 * smooth(-1.5, -9, height), sky, top, horizon, moon: true };
}
const norm = (a: RGB): RGB => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clockOf = (hour: number) => { const m = Math.round((((hour % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
