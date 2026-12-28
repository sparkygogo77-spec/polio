/**
 * Steering sums for /vehicles: turning circle, front wheel angles, and a bend at speed. Pure functions: a value or a
 * plain error, never NaN or Infinity.
 *
 * Every wheel rolls round one turning centre, which lies on the line of the back axle. The published turning circle is
 * taken as the path of the outer front wheel (est.): the width of the tyre is left out.
 */
import type { Result, VehicleData } from "../types.ts";
import { DRY_GRIP, MPS_PER_MPH, type SameTestRow } from "./engineering.ts";

const G = 9.80665, M_PER_FT = 0.3048, DEG = 180 / Math.PI;
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });
const bad = (values: Record<string, number>, zeroOk = false): { ok: false; error: string } | null => {
  for (const [name, n] of Object.entries(values)) {
    if (typeof n !== "number" || !Number.isFinite(n)) return no(`${name} must be a normal number.`);
    if (zeroOk ? n < 0 : n <= 0) return no(`${name} ${zeroOk ? "cannot be negative" : "must be more than zero"}.`);
  }
  return null;
};

export interface Steer {
  /** Degrees each front wheel turns. The inner one is always the larger. */
  outerDeg: number;
  innerDeg: number;
  /** How far the back wheels cut inside the front ones, same unit as the wheelbase. */
  cutIn: number;
  /** Null when the car runs straight and there is no turning centre. */
  path: null | {
    outerFront: number;
    outerRear: number;
    innerRear: number;
    /** From the car's middle line sideways to the turning centre. */
    centre: number;
  };
}

/** Wheel angles at a share `s` of full steering, 0 to 1. Lengths all in one unit; `radius` is half the turning circle. */
export function steerAngles(wheelbase: number, track: number, radius: number, s = 1): Result<Steer> {
  const err = bad({ Wheelbase: wheelbase, Track: track, "Turning radius": radius }) ?? bad({ Steering: s }, true);
  if (err) return err;
  if (s > 1) return no("Steering runs from 0 (straight) to 1 (full).");
  if (radius <= wheelbase || Math.sqrt(radius ** 2 - wheelbase ** 2) <= track) return no("This turning circle is too small for a car this long and wide.");
  if (s === 0) return ok({ outerDeg: 0, innerDeg: 0, cutIn: 0, path: null });
  const outer = Math.asin(wheelbase / radius) * s;
  const outerRear = wheelbase / Math.tan(outer), innerRear = outerRear - track;
  /* A steering angle too small to have a turning centre within reach counts as straight. */
  if (!Number.isFinite(outerRear)) return ok({ outerDeg: 0, innerDeg: 0, cutIn: 0, path: null });
  return ok({
    outerDeg: outer * DEG, innerDeg: Math.atan(wheelbase / innerRear) * DEG, cutIn: wheelbase * Math.tan(outer / 2),
    path: { outerFront: wheelbase / Math.sin(outer), outerRear, innerRear, centre: outerRear - track / 2 },
  });
}

/** The same for one of our cars. Lengths come back in ft. */
export function carSteer(v: VehicleData, s = 1): Result<Steer> {
  return steerAngles(v.wheelbaseIn.value / 12, v.trackIn.value / 12, v.steering.circleFt.value / 2, s);
}

/** A check on the angles, where both figures are published: half the hand-wheel travel over the ratio. Null when one is missing. */
export function averageAngleCheck(v: VehicleData): { fromRatioDeg: number; oursDeg: number } | null {
  const { ratio, turns } = v.steering, full = carSteer(v);
  if (!ratio || !turns || !full.ok) return null;
  return { fromRatioDeg: (turns.value * 180) / ratio.value, oursDeg: (full.value.outerDeg + full.value.innerDeg) / 2 };
}

export interface Bend {
  /** Sideways g this speed asks for. */
  g: number;
  /** The fastest the bend can be taken. Weight cancels out, so it is the same for every car on the same tyres. */
  limitMph: number;
  tooFast: boolean;
  /** Moved from the inner to the outer wheels. Past the grip limit the tyres slide, so it stops growing there. */
  movedLb: number;
  /** Sideways g that would tip a stiff body over. The real one is lower. */
  tipG: number;
}

export function bendAtSpeed(mph: number, radiusFt: number, weightLb: number, cgHeightIn: number, trackIn: number, grip = DRY_GRIP): Result<Bend> {
  const err = bad({ "Road speed": mph }, true) ?? bad({ "Bend radius": radiusFt, Weight: weightLb, "Balance point height": cgHeightIn, Track: trackIn, Grip: grip });
  if (err) return err;
  const radius = radiusFt * M_PER_FT, g = (mph * MPS_PER_MPH) ** 2 / (G * radius);
  if (!Number.isFinite(g)) return no("Road speed is too high to work out.");
  return ok({
    g, limitMph: Math.sqrt(grip * G * radius) / MPS_PER_MPH, tooFast: g > grip,
    movedLb: (weightLb * Math.min(g, grip) * cgHeightIn) / trackIn, tipG: trackIn / (2 * cgHeightIn),
  });
}

/** Two more lines for the side-by-side table. */
export function steeringTest(v: VehicleData): SameTestRow[] {
  const { circleFt } = v.steering, full = carSteer(v);
  return [
    { key: "circle", label: "Turning circle, kerb to kerb", unit: "ft", digits: 1, est: circleFt.status === "estimated", value: circleFt.value },
    { key: "cut-in", label: "Back wheels cut inside the front, full steering", unit: "ft", digits: 2, est: true, value: full.ok ? full.value.cutIn : null, error: full.ok ? undefined : full.error },
  ];
}
