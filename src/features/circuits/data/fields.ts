/**
 * The FAR field of a thin half-wave dipole antenna standing along +Y, in free space.
 *
 * "Far" means many wavelengths out, where only the travelling wave is left. Close to the
 * antenna there are extra stored fields that this file leaves out on purpose, so it must
 * not be used as a picture of the space right beside the rods.
 *
 *   E = 60 I0 / r * cos((pi/2) cos th) / sin th * sin(w t - k r),   along theta
 *   B = E / c,                                                      along phi, in step with E
 */
import { SPEED_OF_LIGHT } from "./solver.ts";

/** Impedance of free space over 2 pi, in ohms: mu0 c / (2 pi) = 2e-7 c. */
export const FAR_FIELD_OHMS = 2e-7 * SPEED_OF_LIGHT;

export const FAR_FIELD_NOTE = "Far field only: arrows start one wavelength out. The stored fields right beside the rods are not drawn.";

export interface DipoleSource {
  frequencyHz: number;
  /** Peak current at the middle of the antenna, in amps. */
  currentA: number;
}

/** A field sample. Reused between calls, so filling hundreds of arrows allocates nothing. */
export interface FieldSample {
  e: [number, number, number];
  b: [number, number, number];
  /** Signed size of E along theta right now, V/m. */
  eSigned: number;
  /** Largest |E| this spot ever sees, V/m. */
  ePeak: number;
}

export const createFieldSample = (): FieldSample => ({ e: [0, 0, 0], b: [0, 0, 0], eSigned: 0, ePeak: 0 });

/** Share of the strongest direction, 0 along the rods and 1 straight out from them. */
export function dipolePattern(theta: number): number {
  if (!Number.isFinite(theta)) return 0;
  const s = Math.abs(Math.sin(theta));
  /* Both halves of the fraction go to 0 on the axis; the ratio goes to 0 too (as pi/4 * sin th). */
  if (s < 1e-6) return 0;
  return Math.abs(Math.cos((Math.PI / 2) * Math.cos(theta))) / s;
}

/** Peak E at distance r (metres) and angle theta from the rods, in V/m. */
export function peakFieldAt(src: DipoleSource, r: number, theta: number): number {
  if (!(r > 0) || !Number.isFinite(r) || !Number.isFinite(src.currentA)) return 0;
  return ((FAR_FIELD_OHMS * Math.abs(src.currentA)) / r) * dipolePattern(theta);
}

/** E and B at a point (metres from the antenna's middle) and time (seconds), written into `out`. */
export function sampleDipoleField(src: DipoleSource, x: number, y: number, z: number, time: number, out: FieldSample): FieldSample {
  out.e[0] = out.e[1] = out.e[2] = 0;
  out.b[0] = out.b[1] = out.b[2] = 0;
  out.eSigned = 0;
  out.ePeak = 0;
  const flat = Math.hypot(x, z);
  const r = Math.hypot(flat, y);
  if (!(r > 0) || !Number.isFinite(r) || !Number.isFinite(time) || !(src.frequencyHz > 0) || !Number.isFinite(src.frequencyHz)) return out;
  if (flat / r < 1e-6) return out;
  const peak = peakFieldAt(src, r, Math.atan2(flat, y));
  /* Counted in turns, with whole turns dropped first, so gigahertz over long times stays exact enough. */
  const turns = src.frequencyHz * time - (src.frequencyHz * r) / SPEED_OF_LIGHT;
  const e = peak * Math.sin(2 * Math.PI * (turns - Math.floor(turns)));
  const phiX = z / flat, phiZ = -x / flat;
  /* theta-hat = phi-hat x r-hat, so E x B always points outward. */
  out.e[0] = (e * (-phiZ * y)) / r;
  out.e[1] = (e * (phiZ * x - phiX * z)) / r;
  out.e[2] = (e * (phiX * y)) / r;
  const b = e / SPEED_OF_LIGHT;
  out.b[0] = b * phiX;
  out.b[2] = b * phiZ;
  out.eSigned = e;
  out.ePeak = peak;
  return out;
}
