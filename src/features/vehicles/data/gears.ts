/**
 * What the gears do on /vehicles: road speed in each gear, the drop in engine speed at each change up, and the spread.
 * Pure functions, no browser. Each returns a value or a plain error, never NaN or a made-up number. Every ratio is
 * the one already in vehicles.ts.
 */
import type { Gearbox, Result, Spec, VehicleData } from "../types.ts";
import { KW_PER_HP, TEST_MPH, cvtRatio, getGearbox, powerSplit, roadSpeed, shiftPoints, solveDrive, sunSpeed, wheelRpmAt, type SameTestRow } from "./engineering.ts";
import { steadyUse } from "./energy.ts";
import { POWER_SPLIT } from "./vehicles.ts";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });
const guessed = (...specs: readonly (Spec | null | undefined)[]): boolean => specs.some((s) => s?.status === "estimated");

function bad(values: Record<string, number>, zeroOk = false): { ok: false; error: string } | null {
  for (const [name, v] of Object.entries(values)) {
    if (typeof v !== "number" || !Number.isFinite(v)) return no(`${name} must be a normal number.`);
    if (zeroOk ? v < 0 : v <= 0) return no(zeroOk ? `${name} cannot be negative.` : `${name} must be more than zero.`);
  }
  return null;
}

export interface GearSetup { gearboxId: string; /** Used instead of the gearbox's own final ratio. */ axleRatio?: number; lowRange?: boolean }

/** The final ratio in use, low range included, and whether it is a guess. */
function finalDrive(v: VehicleData, box: Gearbox, i: GearSetup): Result<{ ratio: number; est: boolean }> {
  const axle = i.axleRatio ?? box.axle.value, low = i.lowRange && v.lowRange ? v.lowRange : null;
  return bad({ "Final ratio": axle, "Low range": low?.value ?? 1 }) ?? ok({ ratio: axle * (low?.value ?? 1), est: guessed(box.axle, low) || axle !== box.axle.value });
}

/** How far the engine speed falls at a change up. The share depends only on the two ratios: 1 - next / this. */
export function changeUp(rpm: number, ratio: number, next: number): Result<{ dropRpm: number; dropPct: number; toRpm: number }> {
  const err = bad({ "Engine speed": rpm, "This gear": ratio, "Next gear": next });
  if (err) return err;
  if (next >= ratio) return no("The next gear must be taller than this one.");
  const share = 1 - next / ratio;
  return ok({ dropRpm: rpm * share, dropPct: share * 100, toRpm: rpm * (1 - share) });
}

/** First ratio over top ratio: how much wider the whole box reaches than one gear. */
export function gearSpread(ratios: readonly number[]): Result<number> {
  if (ratios.length < 2) return no("A spread needs at least two ratios.");
  const err = bad(Object.fromEntries(ratios.map((r, n) => [`Gear ${n + 1}`, r])));
  if (err) return err;
  const spread = ratios[0]! / ratios[ratios.length - 1]!;
  return spread > 1 ? ok(spread) : no("Each gear must be taller than the one before.");
}

export interface GearRow {
  gear: number;
  ratio: Spec;
  /** At the redline: worked out, not a claim the car can reach it. */
  topMph: number;
  topEst: boolean;
  /** The change up out of this gear, made at the redline. Null in top gear. */
  drop: { rpm: number; pct: number; rpmEst: boolean; pctEst: boolean } | null;
}
export interface GearTable { rows: GearRow[]; spread: number; spreadEst: boolean }

/** Every gear of a stepped gearbox. */
export function gearTable(v: VehicleData, i: GearSetup): Result<GearTable> {
  if (v.kind !== "stepped" || !v.engine) return no("This car has no separate gears to list.");
  const box = getGearbox(v, i.gearboxId), final = finalDrive(v, box, i), redline = v.engine.redlineRpm;
  if (!final.ok) return final;
  const spread = gearSpread(box.ratios.map((r) => r.value));
  if (!spread.ok) return spread;
  const rows: GearRow[] = [];
  for (const [n, ratio] of box.ratios.entries()) {
    const top = roadSpeed(redline.value, ratio.value * final.value.ratio, v.tyreDiameterIn.value), next = box.ratios[n + 1];
    if (!top.ok) return top;
    const up = next ? changeUp(redline.value, ratio.value, next.value) : null;
    if (up && !up.ok) return up;
    rows.push({
      gear: n + 1, ratio, topMph: top.value, topEst: final.value.est || guessed(ratio, redline, v.tyreDiameterIn),
      drop: up ? { rpm: up.value.dropRpm, pct: up.value.dropPct, rpmEst: guessed(ratio, next, redline), pctEst: guessed(ratio, next) } : null,
    });
  }
  return ok({ rows, spread: spread.value, spreadEst: guessed(box.ratios[0], box.ratios[box.ratios.length - 1]) });
}

/** Engine or motor speed at one road speed through one total ratio. */
export function rpmAt(mph: number, totalRatio: number, tyreIn: number): Result<number> {
  const err = bad({ "Total ratio": totalRatio });
  if (err) return err;
  const wheel = wheelRpmAt(mph, tyreIn);
  return wheel.ok ? ok(wheel.value * totalRatio) : wheel;
}

export interface CvtBand { low: number; high: number; /** The belt leaves its lowest ratio here, and reaches its highest there. */ lowMph: number; highMph: number; est: boolean }

/** A belt box has no steps: at one engine speed it slides through its whole band between these two road speeds. */
export function cvtBand(v: VehicleData, rpm: number, i: GearSetup): Result<CvtBand> {
  const box = getGearbox(v, i.gearboxId);
  if (v.kind !== "cvt" || box.ratios.length !== 2) return no("Only a belt gearbox has a band of ratios.");
  const final = finalDrive(v, box, i);
  if (!final.ok) return final;
  const range = [box.ratios[0]!.value, box.ratios[1]!.value] as const;
  /* Asked at a standstill and at a very high speed, the belt goes to each of its ends. */
  const low = cvtRatio(range, rpm, 0);
  if (!low.ok) return low;
  const high = cvtRatio(range, rpm, rpm * 1000);
  if (!high.ok) return high;
  const from = roadSpeed(rpm, low.value * final.value.ratio, v.tyreDiameterIn.value), to = roadSpeed(rpm, high.value * final.value.ratio, v.tyreDiameterIn.value);
  if (!from.ok) return from;
  if (!to.ok) return to;
  return ok({ low: low.value, high: high.value, lowMph: from.value, highMph: to.value, est: final.value.est || guessed(...box.ratios, v.tyreDiameterIn) });
}

/** The hybrid: engine speed comes from the power asked for, and the sun gear turns to whatever makes the two fit. */
export function hybridSpeeds(v: VehicleData, mph: number, throttle: number): Result<{ engineRpm: number; ringRpm: number; sunRpm: number }> {
  if (v.kind !== "hybrid") return no("Only the hybrid has a power split.");
  const now = solveDrive(v, { throttle, brake: 0, rpm: 0, mph, gear: 1, gearboxId: v.gearboxes[0]!.id, lowRange: false, loadLb: 0 });
  if (!now.ok) return now;
  const { engineRpm, ringRpm, engineHp, wheelKw } = now.value, sun = POWER_SPLIT.sunTeeth.value, ring = POWER_SPLIT.ringTeeth.value;
  const speed = sunSpeed(sun, ring, engineRpm, ringRpm);
  if (!speed.ok) return speed;
  const split = powerSplit(sun, ring, engineHp * KW_PER_HP, engineRpm, ringRpm, wheelKw);
  return split.ok ? ok({ engineRpm, ringRpm, sunRpm: speed.value }) : split;
}

export interface RpmLine { points: (readonly [number, number])[]; est: boolean }

/**
 * Engine or motor speed (up) against road speed (across), up to `toMph`.
 * Stepped boxes change up at the page's own full-throttle shift points. The throttle does not move those in our model,
 * because it cuts the pull of every gear alike. It does move the belt box and the hybrid.
 */
export function rpmLine(v: VehicleData, i: GearSetup, throttle: number, toMph: number): Result<RpmLine> {
  const err = bad({ "Chart speed": toMph }) ?? bad({ Throttle: throttle }, true);
  if (err) return err;
  if (throttle > 1) return no("Throttle goes from 0 to 1.");
  const box = getGearbox(v, i.gearboxId), final = finalDrive(v, box, i), tyre = v.tyreDiameterIn.value;
  if (!final.ok) return final;
  const points: (readonly [number, number])[] = [];
  if (v.kind === "stepped" && v.engine) {
    const ratios = box.ratios.map((r) => r.value), shifts = shiftPoints(v.engine, ratios);
    if (!shifts.ok) return shifts;
    let from = 0;
    for (const [n, ratio] of ratios.entries()) {
      const start = rpmAt(from, ratio * final.value.ratio, tyre), upAt = shifts.value[n] ?? v.engine.redlineRpm.value;
      const end = roadSpeed(upAt, ratio * final.value.ratio, tyre);
      if (!start.ok) return start;
      if (!end.ok) return end;
      if (n) points.push([from, start.value]);
      else {
        /* From rest the clutch or converter slips, so the engine never turns slower than its idle. */
        const idle = v.engine.idleRpm.value, grips = roadSpeed(idle, ratio * final.value.ratio, tyre);
        if (!grips.ok) return grips;
        points.push([0, idle], [Math.min(toMph, grips.value), idle]);
      }
      if (end.value >= toMph) { points.push([toMph, (upAt * toMph) / end.value]); break; }
      points.push([end.value, upAt]);
      from = end.value;
    }
    /* Where the engine changes up comes from our model of its pull. */
    return ok({ points, est: true });
  }
  if (v.kind === "electric") {
    const motor = v.motors?.front ?? v.motors?.rear;
    if (!motor) return no("This car needs a motor.");
    for (const mph of [0, toMph]) {
      const rpm = rpmAt(mph, motor.ratio.value, tyre);
      if (!rpm.ok) return rpm;
      points.push([mph, rpm.value]);
    }
    return ok({ points, est: guessed(motor.ratio, v.tyreDiameterIn) });
  }
  for (let mph = 0; mph <= toMph; mph++) {
    const now = v.kind === "hybrid" ? hybridSpeeds(v, mph, throttle)
      : solveDrive(v, { throttle, brake: 0, rpm: 0, mph, gear: 1, gearboxId: box.id, lowRange: false, loadLb: 0, axleRatio: i.axleRatio });
    /* Past the speed the engine can turn to, the line just ends. */
    if (!now.ok) { if (mph) break; return now; }
    points.push([mph, now.value.engineRpm]);
  }
  return ok({ points, est: true });
}

/** One plain sentence on how this gearbox works. General knowledge. */
export function howItWorks(v: VehicleData, gearboxId: string): string {
  const box = getGearbox(v, gearboxId);
  if (v.kind === "cvt") return "A steel belt runs between two cone pulleys that squeeze and open, so the ratio slides and the engine can stay at one speed while the car gets faster.";
  if (v.kind === "hybrid") return "One planetary gear set joins the engine, a generator and the wheels, so the generator's speed sets the engine's speed and no gear is ever changed.";
  if (v.kind === "electric") return "A motor pulls from standstill and turns very fast, so one fixed gear is enough and motor speed rises in a straight line with road speed.";
  if (box.id === "manual") return "Pairs of gears of different size sit on two side-by-side shafts, and you use the clutch and lever to choose which pair carries the drive.";
  return `A torque converter lets the engine turn while the car stands still, and clutches hold different parts of the planetary gear sets to make ${box.ratios.length} gears.`;
}

/** Two more lines for the side-by-side table. Where a figure does not apply it says so in words. */
export function gearsTest(v: VehicleData, gearboxId: string, axleRatio?: number): SameTestRow[] {
  const box = getGearbox(v, gearboxId), spread = gearSpread(box.ratios.map((r) => r.value));
  const use = steadyUse(v, { gearboxId, mph: TEST_MPH, axleRatio }), motor = v.motors?.front ?? v.motors?.rear;
  const turning = v.kind === "electric" && motor ? rpmAt(TEST_MPH, motor.ratio.value, v.tyreDiameterIn.value) : use.ok ? ok(use.value.rpm) : use;
  return [
    { key: "spread", label: "Gear spread, first ratio over top ratio", unit: ": 1", digits: 2, est: guessed(...box.ratios), value: spread.ok ? spread.value : null,
      ...(spread.ok ? { note: v.kind === "cvt" ? "no steps" : `${box.ratios.length} gears` } : { says: v.kind === "electric" ? "does not apply: one fixed gear" : "does not apply: no gears to change" }) },
    { key: "rpm", label: `Engine or motor speed, steady ${TEST_MPH} mph`, unit: "rpm", digits: 0, est: true, value: turning.ok ? turning.value : null, error: turning.ok ? undefined : turning.error,
      note: v.kind === "electric" ? "motor" : v.kind === "hybrid" ? "engine, when it runs" : use.ok && use.value.gear ? `engine, gear ${use.value.gear}` : "engine" },
  ];
}
