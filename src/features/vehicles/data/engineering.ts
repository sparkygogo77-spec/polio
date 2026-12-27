/**
 * The sums behind /vehicles. Pure functions: each one returns a value or a plain error, never NaN or Infinity.
 * US units on the outside (lb, lb-ft, mph, in) because that is how these cars are sold; watts inside the hybrid sums.
 */
import type { DriveInput, DrivenWheels, DriveSolution, EngineSpec, Gearbox, RearAxle, Result, VehicleData } from "../types.ts";
import { POWER_SPLIT } from "./vehicles.ts";

/** Horsepower = lb-ft x rpm / 5252. */
export const HP_RPM = 5252;
export const KW_PER_HP = 0.745699872;
const NM_PER_LBFT = 1.3558179483;
const N_PER_LBF = 4.4482216153;
const MPS_PER_MPH = 0.44704;
const RAD_PER_RPM = Math.PI / 30;
/** Dry-road tyre grip. An estimate, the same for every car so the layouts can be compared fairly. */
export const DRY_GRIP = 0.9;

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** The first bad number, named in plain words; null when all are fine. */
function bad(values: Record<string, number>, rule: "positive" | "zero-or-more" | "finite" = "positive"): { ok: false; error: string } | null {
  for (const [name, v] of Object.entries(values)) {
    if (typeof v !== "number" || !Number.isFinite(v)) return no(`${name} must be a normal number.`);
    if (rule === "positive" && v <= 0) return no(`${name} must be more than zero.`);
    if (rule === "zero-or-more" && v < 0) return no(`${name} cannot be negative.`);
  }
  return null;
}

/* ---------------------------- 1. Engine and motor curves ---------------------------- */

export function torqueAtPower(hp: number, rpm: number): Result<number> {
  return bad({ Power: hp, "Engine speed": rpm }) ?? ok((hp * HP_RPM) / rpm);
}

/**
 * Full-throttle torque, modelled between the two published points.
 *
 * Between them: T = Tpeak - drop x u^n. The power n is the one that makes power level off exactly at its
 * published peak, so the curve touches both published figures and passes neither.
 */
export function engineTorque(engine: EngineSpec, rpm: number): Result<number> {
  const err = bad({ "Engine speed": rpm });
  if (err) return err;
  const idle = engine.idleRpm.value, redline = engine.redlineRpm.value;
  if (rpm < idle || rpm > redline) return no(`This engine runs from ${idle} to ${redline} rpm.`);
  const top = engine.torqueLbFt.value;
  const from = engine.torqueRpm.value, to = engine.torqueRpmEnd?.value ?? from;
  const powerRpm = engine.hpRpm.value;
  const atPower = (engine.hp.value * HP_RPM) / powerRpm;
  if (rpm < from) return ok(top * (1 - 0.6 * ((from - rpm) / from) ** 2));
  if (rpm <= to) return ok(top);
  if (rpm <= powerRpm) {
    const drop = top - atPower;
    const n = ((atPower / powerRpm) * (powerRpm - to)) / drop;
    return ok(top - drop * ((rpm - to) / (powerRpm - to)) ** n);
  }
  const past = (rpm - powerRpm) / powerRpm;
  return ok(((engine.hp.value * (1 - 4 * past * past)) * HP_RPM) / rpm);
}

/** Electric motor: full torque from standstill, then the same power at falling torque. */
export function motorTorque(torqueNm: number, powerKw: number, rpm: number): Result<number> {
  const err = bad({ "Motor torque": torqueNm, "Motor power": powerKw }) ?? bad({ "Motor speed": rpm }, "zero-or-more");
  if (err) return err;
  return ok(rpm === 0 ? torqueNm : Math.min(torqueNm, (powerKw * 1000) / (rpm * RAD_PER_RPM)));
}

/* ---------------------------- 2. Gears and road speed ---------------------------- */

export function wheelTorque(torque: number, gear: number, low: number, axle: number, efficiency: number): Result<number> {
  const err = bad({ Torque: torque }, "zero-or-more") ?? bad({ "Gear ratio": gear, "Low range": low, "Axle ratio": axle, Efficiency: efficiency });
  if (err) return err;
  if (efficiency > 1) return no("Efficiency cannot be more than 1.");
  return ok(torque * gear * low * axle * efficiency);
}

/** Crawl ratio: how many times the engine turns for one turn of the wheels in the lowest gear. */
export function crawlRatio(gear: number, low: number, axle: number): Result<number> {
  return bad({ "Gear ratio": gear, "Low range": low, "Axle ratio": axle }) ?? ok(gear * low * axle);
}

/** Road speed in mph. 63,360 inches in a mile, 60 minutes in an hour. */
export function roadSpeed(rpm: number, ratio: number, tyreIn: number): Result<number> {
  return bad({ "Engine speed": rpm, "Total ratio": ratio, "Tyre height": tyreIn }) ?? ok(((rpm / ratio) * Math.PI * tyreIn * 60) / 63360);
}

export function wheelRpmAt(mph: number, tyreIn: number): Result<number> {
  return bad({ "Road speed": mph }, "zero-or-more") ?? bad({ "Tyre height": tyreIn }) ?? ok((mph * 63360) / (Math.PI * tyreIn * 60));
}

/** The engine speed to change up at: where the next gear pulls at least as hard, or the redline. */
export function shiftPoints(engine: EngineSpec, ratios: readonly number[]): Result<number[]> {
  if (ratios.length < 2) return no("Shift points need at least two gears.");
  const err = bad(Object.fromEntries(ratios.map((r, i) => [`Gear ${i + 1}`, r])));
  if (err) return err;
  const redline = engine.redlineRpm.value;
  const points: number[] = [];
  for (let i = 0; i + 1 < ratios.length; i++) {
    const step = ratios[i + 1]! / ratios[i]!;
    if (step >= 1) return no("Each gear must be taller than the one before.");
    let at = redline;
    for (let rpm = Math.max(engine.torqueRpm.value, engine.idleRpm.value / step); rpm < redline; rpm += 10) {
      const here = engineTorque(engine, rpm), next = engineTorque(engine, rpm * step);
      if (here.ok && next.ok && next.value * step >= here.value) { at = rpm; break; }
    }
    points.push(Math.round(at));
  }
  return ok(points);
}

/** A CVT picks any ratio inside its range; outside it, the engine speed has to give way. */
export function cvtRatio(range: readonly [number, number], wantedRpm: number, outputRpm: number): Result<number> {
  const err = bad({ "Lowest ratio": range[0], "Highest ratio": range[1], "Wanted engine speed": wantedRpm }) ?? bad({ "Output speed": outputRpm }, "zero-or-more");
  if (err) return err;
  const [low, high] = range[0] >= range[1] ? range : [range[1], range[0]];
  return ok(outputRpm === 0 ? low : Math.min(low, Math.max(high, wantedRpm / outputRpm)));
}

/* ---------------------------- 3. Hybrid power split and braking ---------------------------- */

/** Zs x sun + Zr x ring = (Zs + Zr) x carrier. Solved for the sun (the generator). Speeds may be negative. */
export function sunSpeed(sunTeeth: number, ringTeeth: number, carrierRpm: number, ringRpm: number): Result<number> {
  return bad({ "Sun teeth": sunTeeth, "Ring teeth": ringTeeth }) ?? bad({ "Carrier speed": carrierRpm, "Ring speed": ringRpm }, "finite")
    ?? ok(((sunTeeth + ringTeeth) * carrierRpm - ringTeeth * ringRpm) / sunTeeth);
}

/** Engine torque always divides the same way, whatever the speeds. */
export function splitTorque(sunTeeth: number, ringTeeth: number, engine: number): Result<{ ring: number; sun: number }> {
  return bad({ "Sun teeth": sunTeeth, "Ring teeth": ringTeeth }) ?? bad({ "Engine torque": engine }, "zero-or-more")
    ?? ok({ ring: (engine * ringTeeth) / (sunTeeth + ringTeeth), sun: (engine * sunTeeth) / (sunTeeth + ringTeeth) });
}

export interface PowerSplit {
  sunRpm: number;
  /** Straight through the gears to the wheels. */
  directKw: number;
  /** Positive while the generator makes power; negative when it is being driven. */
  generatorKw: number;
  motorKw: number;
  /** Positive when the battery gives, negative when it fills. */
  batteryKw: number;
}

/** Loss-free, so engine + battery = wheels exactly. */
export function powerSplit(sunTeeth: number, ringTeeth: number, engineKw: number, engineRpm: number, ringRpm: number, wheelKw: number): Result<PowerSplit> {
  const err = bad({ "Engine power": engineKw, "Engine speed": engineRpm, "Ring speed": ringRpm, "Wheel power": wheelKw }, "zero-or-more");
  if (err) return err;
  if (engineKw > 0 && engineRpm === 0) return no("A stopped engine cannot make power.");
  const sun = sunSpeed(sunTeeth, ringTeeth, engineRpm, ringRpm);
  if (!sun.ok) return sun;
  const torqueNm = engineRpm > 0 ? (engineKw * 1000) / (engineRpm * RAD_PER_RPM) : 0;
  const split = splitTorque(sunTeeth, ringTeeth, torqueNm);
  if (!split.ok) return split;
  const directKw = (split.value.ring * ringRpm * RAD_PER_RPM) / 1000;
  const generatorKw = (split.value.sun * sun.value * RAD_PER_RPM) / 1000;
  const motorKw = wheelKw - directKw;
  return ok({ sunRpm: sun.value, directKw, generatorKw, motorKw, batteryKw: motorKw - generatorKw });
}

export interface RegenInput {
  /** Braking force asked for, lbf. */
  demandLbf: number;
  mph: number;
  motorForceLbf: number;
  motorKw: number;
  batteryKw: number;
  /** Most the wheels with motors can hold. */
  gripLbf: number;
}

export function splitBraking(i: RegenInput): Result<{ regenLbf: number; frictionLbf: number; regenKw: number; limit: "demand" | "motor" | "battery" | "grip" | "stopped" }> {
  const err = bad({ "Braking force": i.demandLbf, "Road speed": i.mph, "Motor force": i.motorForceLbf, "Motor power": i.motorKw, "Battery limit": i.batteryKw, Grip: i.gripLbf }, "zero-or-more");
  if (err) return err;
  if (i.mph === 0) return ok({ regenLbf: 0, frictionLbf: i.demandLbf, regenKw: 0, limit: "stopped" });
  const kwPerLbf = (N_PER_LBF * i.mph * MPS_PER_MPH) / 1000;
  const caps = [
    ["demand", i.demandLbf],
    ["motor", Math.min(i.motorForceLbf, i.motorKw / kwPerLbf)],
    ["battery", i.batteryKw / kwPerLbf],
    ["grip", i.gripLbf],
  ] as const;
  const [limit, regenLbf] = caps.reduce((a, b) => (b[1] < a[1] ? b : a));
  return ok({ regenLbf, frictionLbf: i.demandLbf - regenLbf, regenKw: regenLbf * kwPerLbf, limit });
}

/* ---------------------------- 4. Weight transfer and grip ---------------------------- */

/** Positive g is speeding up. Once an axle is carrying nothing it has lifted, and cannot give any more. */
export function axleLoads(weightLb: number, frontShare: number, accelG: number, cgIn: number, wheelbaseIn: number): Result<{ frontLb: number; rearLb: number; lifted: "front" | "rear" | null }> {
  const err = bad({ Weight: weightLb, "Front share": frontShare, "Height of the balance point": cgIn, Wheelbase: wheelbaseIn }) ?? bad({ Acceleration: accelG }, "finite");
  if (err) return err;
  if (frontShare >= 1) return no("Front share must be less than 1.");
  const front = weightLb * frontShare - (weightLb * accelG * cgIn) / wheelbaseIn;
  const frontLb = Math.min(weightLb, Math.max(0, front));
  return ok({ frontLb, rearLb: weightLb - frontLb, lifted: front <= 0 ? "front" : front >= weightLb ? "rear" : null });
}

/** The most the tyres can pull with, allowing for the weight the pull itself moves. All-wheel drive is the ideal case. */
export function gripLimitedPull(driven: DrivenWheels, weightLb: number, frontShare: number, cgIn: number, wheelbaseIn: number, grip: number): Result<number> {
  const err = bad({ Weight: weightLb, "Front share": frontShare, "Height of the balance point": cgIn, Wheelbase: wheelbaseIn, Grip: grip });
  if (err) return err;
  if (frontShare >= 1) return no("Front share must be less than 1.");
  const all = grip * weightLb;
  const k = (grip * cgIn) / wheelbaseIn;
  if (driven === "all") return ok(all);
  if (driven === "front") return ok((all * frontShare) / (1 + k));
  return ok(k >= 1 ? all : Math.min(all, (all * (1 - frontShare)) / (1 - k)));
}

/* ---------------------------- 5. Suspension ---------------------------- */

const deg = (rad: number) => (rad * 180) / Math.PI;

/** One wheel goes over a bump. On a solid axle both wheels lean together; otherwise the far wheel does not notice. */
export function bumpTilt(axle: RearAxle, bumpIn: number, trackIn: number, travelIn: number): Result<{ hitWheelDeg: number; otherWheelDeg: number; usedIn: number; atLimit: boolean }> {
  const err = bad({ Bump: bumpIn }, "zero-or-more") ?? bad({ Track: trackIn, "Suspension travel": travelIn });
  if (err) return err;
  const usedIn = Math.min(bumpIn, travelIn);
  const lean = deg(Math.atan2(usedIn, trackIn));
  /* An independent wheel leans a little by itself. A quarter of the solid-axle lean is an estimate. */
  return ok({ hitWheelDeg: axle === "solid" ? lean : lean / 4, otherWheelDeg: axle === "solid" ? lean : 0, usedIn, atLimit: bumpIn >= travelIn });
}

export function bodyRoll(weightLb: number, cornerG: number, armIn: number, springs: number, bar: number, barOn: boolean): Result<number> {
  const err = bad({ Weight: weightLb, "Roll arm": armIn, "Spring stiffness": springs }) ?? bad({ Cornering: cornerG, "Sway bar stiffness": bar }, "zero-or-more");
  return err ?? ok((weightLb * cornerG * (armIn / 12)) / (springs + (barOn ? bar : 0)));
}

/* ---------------------------- 6. Towing ---------------------------- */

export interface TowInput {
  truckLb: number;
  frontShare: number;
  cargoLb: number;
  trailerLb: number;
  /** Share of the trailer resting on the hitch, 0 to 1. */
  tongueShare: number;
  wheelbaseIn: number;
  hitchBehindAxleIn: number;
  gcwrLb: number;
}

/** A teaching sum. Not for real towing decisions: payload, axle, tyre and hitch limits are all left out. */
export function towing(i: TowInput): Result<{ tongueLb: number; frontLb: number; rearLb: number; combinedLb: number; spareLb: number; withinGcwr: boolean }> {
  const err = bad({ "Truck weight": i.truckLb, "Front share": i.frontShare, Wheelbase: i.wheelbaseIn, "Combined limit": i.gcwrLb })
    ?? bad({ Cargo: i.cargoLb, Trailer: i.trailerLb, "Tongue share": i.tongueShare, "Hitch distance": i.hitchBehindAxleIn }, "zero-or-more");
  if (err) return err;
  if (i.frontShare >= 1 || i.tongueShare > 1) return no("Shares must be less than 1.");
  const tongueLb = i.trailerLb * i.tongueShare;
  const onAxles = i.truckLb + i.cargoLb + tongueLb;
  /* Cargo sits on the rear axle. The hitch hangs behind it, so it also levers the front up. */
  const front = i.truckLb * i.frontShare - (tongueLb * i.hitchBehindAxleIn) / i.wheelbaseIn;
  const frontLb = Math.max(0, front);
  const combinedLb = i.truckLb + i.cargoLb + i.trailerLb;
  return ok({ tongueLb, frontLb, rearLb: onAxles - frontLb, combinedLb, spareLb: i.gcwrLb - combinedLb, withinGcwr: combinedLb <= i.gcwrLb });
}

/* ---------------------------- The whole car at one moment ---------------------------- */

export function getGearbox(v: VehicleData, id: string): Gearbox {
  return v.gearboxes.find((b) => b.id === id) ?? v.gearboxes[0]!;
}

/** Weight of the empty car and how much of it is on the front, for the gearbox chosen. */
export function emptyWeight(v: VehicleData, box: Gearbox): { lb: number; frontShare: number } {
  const lb = box.curbLb?.value ?? v.curbLb.value;
  return { lb, frontShare: box.frontLb ? box.frontLb.value / lb : v.frontShare.value };
}

/** Most the Camry's engine and battery give together, from Toyota's 225 hp total. */
const HYBRID_TOTAL_KW = 225 * KW_PER_HP;
/** Below this wheel power, or this speed, the hybrid runs on its battery alone. An estimate. */
const ENGINE_OFF_KW = 12;

/** The slowest engine speed that can make this power. */
function rpmForPower(engine: EngineSpec, kw: number): number {
  const hp = kw / KW_PER_HP;
  const end = engine.hpRpm.value;
  for (let rpm = engine.idleRpm.value; rpm < end; rpm += 25) {
    const t = engineTorque(engine, rpm);
    if (t.ok && (t.value * rpm) / HP_RPM >= hp) return rpm;
  }
  return end;
}

export function solveDrive(v: VehicleData, i: DriveInput): Result<DriveSolution> {
  const err = bad({ Throttle: i.throttle, Brake: i.brake, "Engine speed": i.rpm, "Road speed": i.mph, Load: i.loadLb }, "zero-or-more");
  if (err) return err;
  if (i.throttle > 1 || i.brake > 1) return no("Throttle and brake go from 0 to 1.");
  const box = getGearbox(v, i.gearboxId);
  const axle = i.axleRatio ?? box.axle.value;
  const tyre = v.tyreDiameterIn.value;
  const radiusFt = tyre / 24;
  const empty = emptyWeight(v, box);
  const weight = empty.lb + i.loadLb;
  const throttle = i.brake > 0 ? 0 : i.throttle;
  const out: DriveSolution = {
    mph: i.mph, engineRpm: 0, engineTorqueLbFt: 0, engineHp: 0, ratio: axle, wheelTorqueLbFt: 0, forceLbf: 0, gripLimitLbf: 0,
    slipping: false, accelG: 0, frontLb: 0, rearLb: 0, wheelRpm: 0, shaftRpm: 0, sunRpm: 0, carrierRpm: 0, ringRpm: 0, motorRpm: 0,
    generatorKw: 0, motorKw: 0, batteryKw: 0, wheelKw: 0, regenLbf: 0, frictionLbf: 0, flow: { engine: 0, drive: 0, battery: 0 },
  };
  const pull = gripLimitedPull(v.driven, weight, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
  if (!pull.ok) return pull;
  out.gripLimitLbf = pull.value;

  if (v.kind === "stepped") {
    const gear = box.ratios[i.gear - 1]?.value;
    if (!v.engine || gear === undefined) return no(`This gearbox has gears 1 to ${box.ratios.length}.`);
    const low = i.lowRange && v.lowRange ? v.lowRange.value : 1;
    const crawl = crawlRatio(gear, low, axle);
    if (!crawl.ok) return crawl;
    const mph = roadSpeed(i.rpm, crawl.value, tyre);
    if (!mph.ok) return mph;
    const torque = engineTorque(v.engine, i.rpm);
    if (!torque.ok) return torque;
    out.mph = mph.value;
    out.engineRpm = i.rpm;
    out.engineTorqueLbFt = torque.value * throttle;
    out.ratio = crawl.value;
    out.shaftRpm = i.rpm / (gear * low);
    const wt = wheelTorque(out.engineTorqueLbFt, gear, low, axle, v.efficiency.value);
    if (!wt.ok) return wt;
    out.wheelTorqueLbFt = wt.value;
  } else if (v.kind === "cvt") {
    if (!v.engine) return no("This car needs an engine.");
    const wheel = wheelRpmAt(i.mph, tyre);
    if (!wheel.ok) return wheel;
    const wanted = 1300 + throttle * (v.engine.hpRpm.value - 1300);
    const ratio = cvtRatio([box.ratios[0]!.value, box.ratios[1]!.value], wanted, wheel.value * axle);
    if (!ratio.ok) return ratio;
    /* At walking pace the torque converter slips, so the engine never drops under its idle speed. */
    out.engineRpm = Math.min(v.engine.redlineRpm.value, Math.max(v.engine.idleRpm.value, wheel.value * axle * ratio.value));
    const torque = engineTorque(v.engine, out.engineRpm);
    if (!torque.ok) return torque;
    out.engineTorqueLbFt = torque.value * throttle;
    out.ratio = ratio.value * axle;
    out.shaftRpm = wheel.value * axle;
    out.wheelTorqueLbFt = out.engineTorqueLbFt * out.ratio * v.efficiency.value;
  } else {
    const wheel = wheelRpmAt(i.mph, tyre);
    if (!wheel.ok) return wheel;
    let motorWheelTorque = 0;
    for (const m of [v.motors?.front, v.motors?.rear]) {
      if (!m) continue;
      const t = motorTorque(m.torqueNm.value, m.powerKw.value, wheel.value * m.ratio.value);
      if (!t.ok) return t;
      motorWheelTorque += (t.value / NM_PER_LBFT) * m.ratio.value;
    }
    out.motorRpm = wheel.value * (v.motors?.front ?? v.motors!.rear!).ratio.value;
    if (v.kind === "electric") {
      out.wheelTorqueLbFt = motorWheelTorque * v.efficiency.value * throttle;
    } else {
      out.ringRpm = out.shaftRpm = wheel.value * axle;
      /* The engine helps through the ring, but the total can never pass 225 hp. */
      const direct = v.engine!.torqueLbFt.value * (POWER_SPLIT.ringTeeth.value / (POWER_SPLIT.ringTeeth.value + POWER_SPLIT.sunTeeth.value)) * axle;
      const cap = i.mph > 0 ? ((HYBRID_TOTAL_KW / KW_PER_HP) * HP_RPM) / wheel.value : Infinity;
      out.wheelTorqueLbFt = Math.min(motorWheelTorque + direct, cap) * throttle;
    }
  }

  const wheel = wheelRpmAt(out.mph, tyre);
  if (!wheel.ok) return wheel;
  out.wheelRpm = wheel.value;
  const wanted = out.wheelTorqueLbFt / radiusFt;
  out.slipping = wanted > out.gripLimitLbf;
  out.forceLbf = Math.min(wanted, out.gripLimitLbf);
  out.accelG = out.forceLbf / weight;
  const kwPerLbf = (N_PER_LBF * out.mph * MPS_PER_MPH) / 1000;
  out.wheelKw = out.forceLbf * kwPerLbf;

  if (i.brake > 0) {
    const demand = i.brake * DRY_GRIP * weight;
    /* A parked car has nothing to slow, so its axles keep their resting loads. */
    out.accelG = out.mph > 0 ? -demand / weight : 0;
    out.frictionLbf = demand;
    if (v.batteryChargeKw && v.motors) {
      const loads = axleLoads(weight, empty.frontShare, out.accelG, v.cgHeightIn.value, v.wheelbaseIn.value);
      if (!loads.ok) return loads;
      let force = 0, power = 0, held = 0;
      for (const [m, lb] of [[v.motors.front, loads.value.frontLb], [v.motors.rear, loads.value.rearLb]] as const) {
        if (!m) continue;
        force += ((m.torqueNm.value / NM_PER_LBFT) * m.ratio.value) / radiusFt;
        power += m.powerKw.value;
        held += lb * DRY_GRIP;
      }
      const split = splitBraking({ demandLbf: demand, mph: out.mph, motorForceLbf: force, motorKw: power, batteryKw: v.batteryChargeKw.value, gripLbf: held });
      if (!split.ok) return split;
      out.regenLbf = split.value.regenLbf;
      out.frictionLbf = split.value.frictionLbf;
      out.motorKw = -split.value.regenKw;
      out.batteryKw = -split.value.regenKw;
      if (split.value.regenLbf > 0) out.flow = { engine: 0, drive: -1, battery: -1 };
    }
    if (v.kind === "hybrid") {
      const sun = sunSpeed(POWER_SPLIT.sunTeeth.value, POWER_SPLIT.ringTeeth.value, 0, out.ringRpm);
      if (sun.ok) out.sunRpm = sun.value;
    }
  } else if (v.kind === "electric") {
    out.motorKw = out.batteryKw = out.wheelKw / v.efficiency.value;
    if (out.forceLbf > 0) out.flow = { engine: 0, drive: 1, battery: 1 };
  } else if (v.kind === "hybrid" && v.engine) {
    const engineKw = out.wheelKw > ENGINE_OFF_KW ? Math.min(out.wheelKw, v.engine.hp.value * KW_PER_HP) : 0;
    out.engineRpm = engineKw > 0 ? rpmForPower(v.engine, engineKw) : 0;
    const split = powerSplit(POWER_SPLIT.sunTeeth.value, POWER_SPLIT.ringTeeth.value, engineKw, out.engineRpm, out.ringRpm, out.wheelKw);
    if (!split.ok) return split;
    out.engineHp = engineKw / KW_PER_HP;
    out.engineTorqueLbFt = engineKw > 0 ? (out.engineHp * HP_RPM) / out.engineRpm : 0;
    out.carrierRpm = out.engineRpm;
    out.sunRpm = split.value.sunRpm;
    out.generatorKw = split.value.generatorKw;
    out.motorKw = split.value.motorKw;
    out.batteryKw = split.value.batteryKw;
    if (out.forceLbf > 0) out.flow = { engine: engineKw > 0 ? 1 : 0, drive: 1, battery: Math.abs(out.batteryKw) < 0.05 ? 0 : Math.sign(out.batteryKw) };
  } else if (out.forceLbf > 0) {
    out.flow = { engine: 1, drive: 1, battery: 0 };
  }
  if (v.kind === "stepped" || v.kind === "cvt") out.engineHp = (out.engineTorqueLbFt * out.engineRpm) / HP_RPM;

  const loads = axleLoads(weight, empty.frontShare, out.accelG, v.cgHeightIn.value, v.wheelbaseIn.value);
  if (!loads.ok) return loads;
  out.frontLb = loads.value.frontLb;
  out.rearLb = loads.value.rearLb;
  return ok(out);
}

/** Most pull at the road for each speed, best gear at every point, for the chart. Stops where the car runs out of gearing. */
export function forceCurve(v: VehicleData, gearboxId: string, axleRatio?: number, topMph = 120, step = 2): { mph: number; lbf: number }[] {
  const box = getGearbox(v, gearboxId);
  const base = { throttle: 1, brake: 0, loadLb: 0, gearboxId: box.id, lowRange: false, axleRatio };
  const points: { mph: number; lbf: number }[] = [];
  for (let mph = step; mph <= topMph; mph += step) {
    let best = 0;
    if (v.kind === "stepped" && v.engine) {
      const wheel = wheelRpmAt(mph, v.tyreDiameterIn.value);
      if (!wheel.ok) continue;
      box.ratios.forEach((r, n) => {
        const rpm = wheel.value * r.value * (axleRatio ?? box.axle.value);
        /* Setting off, the clutch or converter slips, so first gear can be used from 1,500 rpm up. */
        const used = n === 0 ? Math.max(1500, rpm) : rpm;
        const torque = engineTorque(v.engine!, used);
        if (torque.ok) best = Math.max(best, (torque.value * r.value * (axleRatio ?? box.axle.value) * v.efficiency.value) / (v.tyreDiameterIn.value / 24));
      });
      const grip = gripLimitedPull(v.driven, emptyWeight(v, box).lb, emptyWeight(v, box).frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
      if (grip.ok) best = Math.min(best, grip.value);
    } else {
      const r = solveDrive(v, { ...base, rpm: 0, mph, gear: 1 });
      if (r.ok) best = r.value.forceLbf;
    }
    if (best > 0) points.push({ mph, lbf: best });
  }
  return points;
}
