/**
 * The sums behind /vehicles. Pure functions: each one returns a value or a plain error, never NaN or Infinity.
 * US units on the outside (lb, lb-ft, mph, in) because that is how these cars are sold; watts inside the hybrid sums.
 */
import type { DriveInput, DrivenWheels, DriveSolution, EngineSpec, Gearbox, RearAxle, Result, RoadLoad, VehicleData } from "../types.ts";
import { POWER_SPLIT } from "./vehicles.ts";

/** Horsepower = lb-ft x rpm / 5252. */
export const HP_RPM = 5252;
export const KW_PER_HP = 0.745699872;
export const NM_PER_LBFT = 1.3558179483;
export const N_PER_LBF = 4.4482216153;
export const MPS_PER_MPH = 0.44704;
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

/* ---------------------------- 7. Drag ---------------------------- */

/** Air and rolling drag from the EPA's three numbers, and the power it takes. Nothing drags on a parked car. */
export function roadLoad(load: RoadLoad, mph: number): Result<{ lbf: number; hp: number }> {
  const err = bad({ A: load.a.value, B: load.b.value, C: load.c.value }, "finite") ?? bad({ "Road speed": mph }, "zero-or-more");
  if (err) return err;
  if (mph === 0) return ok({ lbf: 0, hp: 0 });
  const lbf = load.a.value + load.b.value * mph + load.c.value * mph * mph;
  if (lbf < 0) return no("These drag numbers do not fit this speed.");
  return ok({ lbf, hp: (lbf * mph) / 375 });
}

/** The share of a car's weight that pulls it back down a hill. */
export function gradePull(weightLb: number, percent: number): Result<number> {
  return bad({ Weight: weightLb }) ?? bad({ Hill: percent }, "zero-or-more") ?? ok(weightLb * Math.sin(Math.atan(percent / 100)));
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

/**
 * Setting off hard, the CVT's torque converter slips and lets the engine rev up to where it pulls best.
 * At half throttle or less it stays at idle, so gentle driving reads as before. An estimate: the converter's
 * own extra torque is left out.
 */
function cvtFloorRpm(engine: EngineSpec, throttle: number): number {
  const idle = engine.idleRpm.value;
  return idle + (engine.torqueRpm.value - idle) * Math.max(0, throttle * 2 - 1);
}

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

/** The most the motors could slow the car: their own limits, and the grip of the wheels they turn. */
export function motorBraking(v: VehicleData, loads: { frontLb: number; rearLb: number }): { motorForceLbf: number; motorKw: number; gripLbf: number } {
  const out = { motorForceLbf: 0, motorKw: 0, gripLbf: 0 };
  for (const [m, lb] of [[v.motors?.front, loads.frontLb], [v.motors?.rear, loads.rearLb]] as const) {
    if (!m) continue;
    out.motorForceLbf += ((m.torqueNm.value / NM_PER_LBFT) * m.ratio.value) / (v.tyreDiameterIn.value / 24);
    out.motorKw += m.powerKw.value;
    out.gripLbf += lb * DRY_GRIP;
  }
  return out;
}

export function solveDrive(v: VehicleData, i: DriveInput): Result<DriveSolution> {
  const err = bad({ Throttle: i.throttle, Brake: i.brake, "Engine speed": i.rpm, "Road speed": i.mph, Load: i.loadLb }, "zero-or-more");
  if (err) return err;
  if (i.throttle > 1 || i.brake > 1) return no("Throttle and brake go from 0 to 1.");
  const gradePct = i.gradePct ?? 0;
  const slip = i.slipMph;
  const err2 = bad({ Hill: gradePct, "Road speed": slip ?? 0 }, "zero-or-more");
  if (err2) return err2;
  const box = getGearbox(v, i.gearboxId);
  const axle = i.axleRatio ?? box.axle.value;
  const tyre = v.tyreDiameterIn.value;
  const radiusFt = tyre / 24;
  const empty = emptyWeight(v, box);
  const weight = empty.lb + i.loadLb;
  /* A slope presses the car into the road a little less than flat ground does. Exactly the full weight at 0%. */
  const pressing = weight * Math.cos(Math.atan(gradePct / 100));
  const grade = gradePull(weight, gradePct);
  if (!grade.ok) return grade;
  const throttle = i.brake > 0 ? 0 : i.throttle;
  const out: DriveSolution = {
    mph: i.mph, engineRpm: 0, engineTorqueLbFt: 0, engineHp: 0, ratio: axle, wheelTorqueLbFt: 0, forceLbf: 0, gripLimitLbf: 0,
    slipping: false, accelG: 0, dragLbf: 0, dragHp: 0, gradeLbf: grade.value, holdHp: 0, netG: 0, frontLb: 0, rearLb: 0, wheelRpm: 0, shaftRpm: 0, sunRpm: 0, carrierRpm: 0, ringRpm: 0, motorRpm: 0,
    generatorKw: 0, motorKw: 0, batteryKw: 0, wheelKw: 0, regenLbf: 0, frictionLbf: 0, flow: { engine: 0, drive: 0, battery: 0 },
  };
  const pull = gripLimitedPull(v.driven, pressing, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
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
    out.mph = slip ?? mph.value;
    out.engineRpm = i.rpm;
    out.engineTorqueLbFt = torque.value * throttle;
    out.ratio = crawl.value;
    const slipping = wheelRpmAt(out.mph, tyre);
    if (!slipping.ok) return slipping;
    out.shaftRpm = slip === undefined ? i.rpm / (gear * low) : slipping.value * axle;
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
    out.engineRpm = Math.min(v.engine.redlineRpm.value, Math.max(cvtFloorRpm(v.engine, throttle), wheel.value * axle * ratio.value));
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

  /* Force between tyres and road, as a share of weight. It is what shifts weight from axle to axle, on a hill too. */
  let roadG = out.accelG;
  if (i.brake > 0) {
    const demand = i.brake * DRY_GRIP * pressing;
    /* A parked car has nothing to slow, so its axles keep their resting loads. */
    out.accelG = out.mph > 0 ? -demand / weight : 0;
    roadG = out.mph > 0 ? out.accelG : Math.min(demand, grade.value) / weight;
    out.frictionLbf = demand;
    if (v.batteryChargeKw && v.motors) {
      const loads = axleLoads(pressing, empty.frontShare, roadG * (weight / pressing), v.cgHeightIn.value, v.wheelbaseIn.value);
      if (!loads.ok) return loads;
      const split = splitBraking({ demandLbf: demand, mph: out.mph, ...motorBraking(v, loads.value), batteryKw: v.batteryChargeKw.value });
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

  const loads = axleLoads(pressing, empty.frontShare, roadG * (weight / pressing), v.cgHeightIn.value, v.wheelbaseIn.value);
  if (!loads.ok) return loads;
  const drag = roadLoad(box.roadLoad, out.mph);
  if (!drag.ok) return drag;
  out.dragLbf = drag.value.lbf;
  out.dragHp = drag.value.hp;
  out.holdHp = ((out.gradeLbf + out.dragLbf) * out.mph) / 375;
  /* A parked car with its brakes on stays put, unless the hill is stronger than they are. */
  out.netG = i.brake > 0 && out.mph === 0 ? roadG - grade.value / weight : out.accelG - out.dragLbf / weight - grade.value / weight;
  out.frontLb = loads.value.frontLb;
  out.rearLb = loads.value.rearLb;
  return ok(out);
}

/** Setting off, a stepped gearbox's clutch or converter slips and lets the engine turn at least this fast. An estimate. */
export const PULL_AWAY_RPM = 1500;

export interface DriveAtExtra { brake?: number; gradePct?: number; axleRatio?: number }

/**
 * Any car at a chosen road speed, in a gear a calm driver would use: the highest one that keeps the engine at or
 * above 1,500 rpm, else first gear. Low range is left out.
 */
export function driveAt(v: VehicleData, gearboxId: string, mph: number, throttle: number, loadLb: number, extra: DriveAtExtra = {}): Result<DriveSolution & { gear: number }> {
  const err = bad({ "Road speed": mph }, "zero-or-more");
  if (err) return err;
  const box = getGearbox(v, gearboxId);
  const axle = extra.axleRatio ?? box.axle.value;
  const input: DriveInput = { throttle, brake: extra.brake ?? 0, rpm: 0, mph, gear: 1, gearboxId: box.id, lowRange: false, loadLb, axleRatio: axle, gradePct: extra.gradePct };
  const wheel = wheelRpmAt(mph, v.tyreDiameterIn.value);
  if (!wheel.ok) return wheel;
  if (v.engine && (v.kind === "stepped" || v.kind === "cvt")) {
    const top = box.ratios[box.ratios.length - 1]!.value;
    if (wheel.value * top * axle > v.engine.redlineRpm.value) return no(`The ${v.name} cannot go ${Math.round(mph)} mph: its engine would pass its redline in top gear.`);
  }
  if (v.kind === "stepped" && v.engine) {
    const at = (n: number) => wheel.value * box.ratios[n]!.value * axle;
    let n = box.ratios.length - 1;
    while (n > 0 && at(n) < PULL_AWAY_RPM) n--;
    input.gear = n + 1;
    input.rpm = Math.max(at(n), throttle > 0 && input.brake === 0 ? PULL_AWAY_RPM : v.engine.idleRpm.value);
    input.slipMph = mph;
  }
  const r = solveDrive(v, input);
  return r.ok ? ok({ ...r.value, gear: input.gear }) : r;
}

/** Most pull the engine or motors can send to the road at one speed, in the best gear, before any grip limit. */
export function drivePull(v: VehicleData, box: Gearbox, axle: number, mph: number, loadLb: number, low = 1): number {
  const radiusFt = v.tyreDiameterIn.value / 24;
  if (v.kind !== "stepped" || !v.engine) {
    const r = solveDrive(v, { throttle: 1, brake: 0, loadLb, gearboxId: box.id, lowRange: false, axleRatio: axle, rpm: 0, mph, gear: 1 });
    return r.ok ? r.value.wheelTorqueLbFt / radiusFt : 0;
  }
  const wheel = wheelRpmAt(mph, v.tyreDiameterIn.value);
  if (!wheel.ok) return 0;
  let best = 0;
  box.ratios.forEach((r, n) => {
    const rpm = wheel.value * r.value * low * axle;
    /* Setting off, the clutch or converter slips, so first gear can be used from 1,500 rpm up. */
    const torque = engineTorque(v.engine!, n === 0 ? Math.max(PULL_AWAY_RPM, rpm) : rpm);
    if (torque.ok) best = Math.max(best, (torque.value * r.value * low * axle * v.efficiency.value) / radiusFt);
  });
  return best;
}

/** How a car with a motor at each end shares its pull at one speed. Null when one engine or motor does it all. */
export function motorShare(v: VehicleData, mph: number): { front: number; rear: number } | null {
  const { front, rear } = v.motors ?? {};
  const wheel = wheelRpmAt(mph, v.tyreDiameterIn.value);
  if (!front || !rear || !wheel.ok) return null;
  const at = (m: typeof front) => {
    const t = motorTorque(m.torqueNm.value, m.powerKw.value, wheel.value * m.ratio.value);
    return t.ok ? t.value * m.ratio.value : 0;
  };
  const f = at(front), r = at(rear);
  return { front: f / (f + r), rear: r / (f + r) };
}

/** The same pull cut to dry tyre grip. Zero where the car has run out of gearing. */
function mostPull(v: VehicleData, box: Gearbox, axle: number, mph: number, loadLb: number, low = 1): number {
  const best = drivePull(v, box, axle, mph, loadLb, low);
  const empty = emptyWeight(v, box);
  const grip = gripLimitedPull(v.driven, empty.lb + loadLb, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
  return grip.ok ? Math.min(best, grip.value) : best;
}

export interface Hill { percent: number; heldBy: "pull" | "grip" }

/**
 * The steepest hill this car can hold a speed on, full throttle in its best gear. The pull left after drag gives the
 * sine of the angle; grip-limited pull over weight is already the tangent of the steepest angle the tyres allow.
 */
export function steepestHill(v: VehicleData, gearboxId: string, mph: number, loadLb: number, lowRange = false, axleRatio?: number): Result<Hill> {
  const err = bad({ "Road speed": mph, Load: loadLb }, "zero-or-more");
  if (err) return err;
  const box = getGearbox(v, gearboxId);
  const empty = emptyWeight(v, box);
  const weight = empty.lb + loadLb;
  const drag = roadLoad(box.roadLoad, mph);
  if (!drag.ok) return drag;
  const grip = gripLimitedPull(v.driven, weight, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
  if (!grip.ok) return grip;
  const pull = mostPull(v, box, axleRatio ?? box.axle.value, mph, loadLb, lowRange && v.lowRange ? v.lowRange.value : 1);
  const sine = Math.max(0, (pull - drag.value.lbf) / weight);
  const byPull = sine >= 1 ? Infinity : Math.tan(Math.asin(sine));
  const byGrip = grip.value / weight;
  return ok(byPull < byGrip ? { percent: byPull * 100, heldBy: "pull" } : { percent: byGrip * 100, heldBy: "grip" });
}

/** Most pull at the road for each speed, for the chart. Stops where the car runs out of gearing. */
export function forceCurve(v: VehicleData, gearboxId: string, axleRatio?: number, topMph = 120, step = 2): { mph: number; lbf: number }[] {
  const box = getGearbox(v, gearboxId);
  const points: { mph: number; lbf: number }[] = [];
  for (let mph = step; mph <= topMph; mph += step) {
    const lbf = mostPull(v, box, axleRatio ?? box.axle.value, mph, 0);
    if (lbf > 0) points.push({ mph, lbf });
  }
  return points;
}

/** The driver in the "0 to 60, worked out" sum. */
export const DRIVER_LB = 180;
/** Wheels, shafts and engine have to be spun up too: about 4% extra. An estimate. */
const SPINNING_PARTS = 1.04;
const FPS_PER_MPH = 22 / 15;
const GRAVITY_FPS2 = 32.174;

/** Seconds from standstill to `toMph`, and the speed along the way, full throttle, drag taken off. No pauses to change gear and no launch tricks. */
export function accelerationRun(v: VehicleData, gearboxId: string, axleRatio?: number, toMph = 60, withDrag = true): Result<{ seconds: number; steps: { seconds: number; mph: number }[] }> {
  const err = bad({ "Speed to reach": toMph });
  if (err) return err;
  const box = getGearbox(v, gearboxId);
  const axle = axleRatio ?? box.axle.value;
  const slugs = ((emptyWeight(v, box).lb + DRIVER_LB) * SPINNING_PARTS) / GRAVITY_FPS2;
  const steps = Math.ceil(toMph * 2);
  const dv = toMph / steps;
  let seconds = 0;
  const trace = [{ seconds: 0, mph: 0 }];
  for (let i = 0; i < steps; i++) {
    const mph = (i + 0.5) * dv;
    const drag = roadLoad(box.roadLoad, mph);
    if (!drag.ok) return drag;
    const spare = mostPull(v, box, axle, mph, DRIVER_LB) - (withDrag ? drag.value.lbf : 0);
    if (spare <= 0) return no(`This car cannot reach ${toMph} mph in this sum.`);
    seconds += (slugs * dv * FPS_PER_MPH) / spare;
    trace.push({ seconds, mph: (i + 1) * dv });
  }
  return ok({ seconds, steps: trace });
}

/** The speed where full pull and drag are equal. Not a top speed: real cars are held lower by a limiter or their tyres. */
export function balanceSpeed(v: VehicleData, gearboxId: string, axleRatio?: number): Result<{ mph: number; lbf: number }> {
  const box = getGearbox(v, gearboxId);
  const axle = axleRatio ?? box.axle.value;
  const spare = (mph: number) => {
    const d = roadLoad(box.roadLoad, mph);
    return mostPull(v, box, axle, mph, 0) - (d.ok ? d.value.lbf : 0);
  };
  let low = 1;
  while (low < 400 && spare(low + 1) > 0) low++;
  if (mostPull(v, box, axle, low + 1, 0) <= 0) return no(`Drag never catches the pull: the engine runs out of revs in top gear at about ${low} mph.`);
  let high = low + 1;
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (spare(mid) > 0) low = mid; else high = mid;
  }
  const drag = roadLoad(box.roadLoad, low);
  return drag.ok ? ok({ mph: low, lbf: drag.value.lbf }) : drag;
}

/* ---------------------------- 8. Power chart ---------------------------- */

/** One place on a power chart. `at` is engine rpm, or road mph for an electric car. */
export interface PowerPoint { at: number; lbft: number; hp: number }

/** Torque and power from idle to redline. The published peaks are always points on the line. */
export function enginePowerCurve(engine: EngineSpec, step = 50): PowerPoint[] {
  const idle = engine.idleRpm.value, redline = engine.redlineRpm.value;
  const speeds = new Set([redline, engine.torqueRpm.value, engine.torqueRpmEnd?.value ?? engine.torqueRpm.value, engine.hpRpm.value]);
  for (let rpm = idle; rpm < redline; rpm += step) speeds.add(rpm);
  return [...speeds].sort((a, b) => a - b).flatMap((at) => {
    const t = engineTorque(engine, at);
    return t.ok ? [{ at, lbft: t.value, hp: (t.value * at) / HP_RPM }] : [];
  });
}

/** Both motors together against road speed, before gearing and losses. */
export function motorPowerCurve(v: VehicleData, topMph = 120, step = 2): PowerPoint[] {
  const motors = [v.motors?.front, v.motors?.rear].filter((m) => m !== undefined);
  const points: PowerPoint[] = [];
  for (let at = 0; at <= topMph; at += step) {
    const wheel = wheelRpmAt(at, v.tyreDiameterIn.value);
    if (!wheel.ok) continue;
    let lbft = 0, hp = 0;
    for (const m of motors) {
      const rpm = wheel.value * m.ratio.value;
      const t = motorTorque(m.torqueNm.value, m.powerKw.value, rpm);
      if (!t.ok) continue;
      lbft += t.value / NM_PER_LBFT;
      hp += ((t.value / NM_PER_LBFT) * rpm) / HP_RPM;
    }
    points.push({ at, lbft, hp });
  }
  return points;
}

/* ---------------------------- 9. Brake heat ---------------------------- */

const KG_PER_LB = 0.45359237;
/** Heat to warm 1 kg of cast iron by 1 degree C. */
const IRON_J_PER_KG_C = 460;
export const AIR_F = 70;

/** Energy of a moving car, kJ. */
export function motionEnergyKj(weightLb: number, mph: number): Result<number> {
  return bad({ Weight: weightLb }) ?? bad({ "Road speed": mph }, "zero-or-more") ?? ok((0.5 * weightLb * KG_PER_LB * (mph * MPS_PER_MPH) ** 2) / 1000);
}

export interface BrakeStopInput {
  gearboxId: string;
  loadLb: number;
  mph: number;
  /** How hard, in g. */
  brakeG: number;
  /** Weight of one disc at each end. */
  frontDiscLb: number;
  rearDiscLb: number;
  /** Stops in a row with no cooling between them. */
  stops: number;
  /** False works out the same stop as if the motors did nothing. */
  motorsHelp?: boolean;
}

export interface BrakeStop {
  /** For one stop. */
  energyKj: number;
  recoveredKj: number;
  frontKj: number;
  rearKj: number;
  /** After every stop, starting from a 70 F day. */
  frontF: number;
  rearF: number;
}

/** Where the energy of a stop goes. Drag is left out, so the discs get slightly more than they would on the road. */
export function brakeStop(v: VehicleData, i: BrakeStopInput): Result<BrakeStop> {
  const err = bad({ "Road speed": i.mph, Load: i.loadLb }, "zero-or-more")
    ?? bad({ "Braking": i.brakeG, "Front disc weight": i.frontDiscLb, "Rear disc weight": i.rearDiscLb, Stops: i.stops });
  if (err) return err;
  if (i.brakeG > DRY_GRIP) return no(`The tyres can only hold ${DRY_GRIP} g.`);
  const empty = emptyWeight(v, getGearbox(v, i.gearboxId));
  const weight = empty.lb + i.loadLb;
  const energy = motionEnergyKj(weight, i.mph);
  if (!energy.ok) return energy;
  const loads = axleLoads(weight, empty.frontShare, -i.brakeG, v.cgHeightIn.value, v.wheelbaseIn.value);
  if (!loads.ok) return loads;
  let recoveredKj = 0;
  if (v.batteryChargeKw && v.motors && i.motorsHelp !== false && i.mph > 0) {
    const most = motorBraking(v, loads.value);
    const demandLbf = i.brakeG * weight;
    const n = 200;
    for (let k = 0; k < n; k++) {
      const split = splitBraking({ demandLbf, mph: (i.mph * (k + 0.5)) / n, ...most, batteryKw: v.batteryChargeKw.value });
      if (!split.ok) return split;
      /* Energy goes with speed squared, so each slice holds (2k + 1) / n^2 of the total. */
      recoveredKj += energy.value * ((2 * k + 1) / (n * n)) * (split.value.regenLbf / demandLbf);
    }
  }
  /* Rounding can leave a hair under zero when the motors take it all. */
  const heat = Math.max(0, energy.value - recoveredKj);
  const frontKj = (heat * loads.value.frontLb) / weight, rearKj = heat - frontKj;
  /* Two discs share each axle's heat. */
  const hot = (kj: number, discLb: number) => AIR_F + ((i.stops * kj * 1000) / (2 * discLb * KG_PER_LB * IRON_J_PER_KG_C)) * 1.8;
  return ok({ energyKj: energy.value, recoveredKj, frontKj, rearKj, frontF: hot(frontKj, i.frontDiscLb), rearF: hot(rearKj, i.rearDiscLb) });
}

/* ---------------------------- 10. The same test for two cars ---------------------------- */

/** One firm stop: from 60 mph at 0.6 g. */
export const FIRM_STOP = { mph: 60, brakeG: 0.6 } as const;
export const TEST_MPH = 70;
export const TEST_CORNER_G = 0.5;
export const TEST_HILL_MPH = 5;

export type SameTestKey = "weight" | "share" | "pull" | "sixty" | "drag" | "hold" | "lean" | "disc" | "recovered" | "hill" | "ice-pull" | "ice-hill" | "use" | "stop-loss" | "circle" | "cut-in" | "spread" | "rpm" | "push" | "piston";
/** `value` is null when the sum has no answer; `error` then says why. For "share" it is the front share in percent. */
export interface SameTestRow { key: SameTestKey; label: string; unit: string; value: number | null; error?: string; digits: number; est: boolean; /** Said beside the number: a switch that was on for it. */ note?: string; /** Said instead of a number, where the figure does not apply to this car. */ says?: string }

/** Every line of the side-by-side table for one car, with nobody and nothing in it. */
export function sameTest(v: VehicleData, gearboxId: string, axleRatio?: number): SameTestRow[] {
  const box = getGearbox(v, gearboxId);
  const empty = emptyWeight(v, box);
  const drag = roadLoad(box.roadLoad, TEST_MPH);
  const dragEst = [box.roadLoad.a, box.roadLoad.b, box.roadLoad.c].some((x) => x.status === "estimated");
  const off = driveAt(v, box.id, 0, 1, 0, { axleRatio });
  const sixty = accelerationRun(v, box.id, axleRatio);
  const lean = bodyRoll(empty.lb, TEST_CORNER_G, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, true);
  const stop = brakeStop(v, { gearboxId: box.id, loadLb: 0, ...FIRM_STOP, stops: 1, frontDiscLb: v.discLb.front.value, rearDiscLb: v.discLb.rear.value });
  const hill = steepestHill(v, box.id, TEST_HILL_MPH, 0, v.lowRange !== null, axleRatio);
  const row = <T>(key: SameTestKey, label: string, unit: string, digits: number, est: boolean, r: Result<T>, of: (x: T) => number): SameTestRow =>
    r.ok ? { key, label, unit, digits, est, value: of(r.value) } : { key, label, unit, digits, est, value: null, error: r.error };
  return [
    row("weight", "Empty weight", "lb", 0, (box.curbLb ?? v.curbLb).status === "estimated", ok(empty.lb), (x) => x),
    row("share", "Weight front / rear", "%", 0, (box.frontLb ?? v.frontShare).status === "estimated", ok(empty.frontShare * 100), (x) => x),
    row("pull", "Pull setting off, full throttle", "lbf", 0, true, off, (x) => x.forceLbf),
    row("sixty", `0 to 60, worked out, ${DRIVER_LB} lb driver`, "s", 1, true, sixty, (x) => x.seconds),
    row("drag", `Drag at ${TEST_MPH} mph`, "lbf", 0, dragEst, drag, (x) => x.lbf),
    row("hold", `Power to hold ${TEST_MPH} mph`, "hp", 1, dragEst, drag, (x) => x.hp),
    row("lean", `Lean at ${TEST_CORNER_G} g, sway bar on`, "°", 1, true, lean, (x) => x),
    row("disc", `Front disc after one firm stop from ${FIRM_STOP.mph} mph`, "°F", 0, true, stop, (x) => x.frontF),
    row("recovered", "Energy taken back in that stop", "kJ", 0, v.motors !== null, stop, (x) => x.recoveredKj),
    row("hill", `Steepest hill at ${TEST_HILL_MPH} mph${v.lowRange ? ", low range" : ""}`, "%", 0, true, hill, (x) => x.percent),
  ];
}

/* ---------------------------- 11. A long downhill ---------------------------- */

export interface Downhill {
  /** Everything the car must shed to keep a steady speed. */
  totalKw: number;
  motorsKw: number;
  brakesKw: number;
  /** After one mile with no cooling, from a 70 F day. */
  frontF: number;
}

/** Holding a steady speed down a hill. Engine braking is not counted, and the battery is taken to have room. */
export function downhillHeat(v: VehicleData, i: { gearboxId: string; loadLb: number; mph: number; gradePct: number; frontDiscLb: number }): Result<Downhill> {
  const err = bad({ "Road speed": i.mph, Load: i.loadLb }, "zero-or-more") ?? bad({ "Front disc weight": i.frontDiscLb });
  if (err) return err;
  const box = getGearbox(v, i.gearboxId);
  const empty = emptyWeight(v, box);
  const weight = empty.lb + i.loadLb;
  const grade = gradePull(weight, i.gradePct);
  if (!grade.ok) return grade;
  const drag = roadLoad(box.roadLoad, i.mph);
  if (!drag.ok) return drag;
  const demandLbf = Math.max(0, grade.value - drag.value.lbf);
  if (i.mph === 0 || demandLbf === 0) return ok({ totalKw: 0, motorsKw: 0, brakesKw: 0, frontF: AIR_F });
  const pressing = weight * Math.cos(Math.atan(i.gradePct / 100));
  if (demandLbf > DRY_GRIP * pressing) return no("The tyres cannot hold a steady speed down this hill.");
  const loads = axleLoads(pressing, empty.frontShare, -demandLbf / pressing, v.cgHeightIn.value, v.wheelbaseIn.value);
  if (!loads.ok) return loads;
  let regenLbf = 0;
  if (v.motors && v.batteryChargeKw) {
    const split = splitBraking({ demandLbf, mph: i.mph, ...motorBraking(v, loads.value), batteryKw: v.batteryChargeKw.value });
    if (!split.ok) return split;
    regenLbf = split.value.regenLbf;
  }
  const kwPerLbf = (N_PER_LBF * i.mph * MPS_PER_MPH) / 1000;
  const brakesKw = (demandLbf - regenLbf) * kwPerLbf;
  /* One mile takes 3600 / mph seconds. Two discs share the front axle's heat. */
  const frontKj = (brakesKw * (3600 / i.mph) * loads.value.frontLb) / pressing;
  const frontF = AIR_F + ((frontKj * 1000) / (2 * i.frontDiscLb * KG_PER_LB * IRON_J_PER_KG_C)) * 1.8;
  return ok({ totalKw: demandLbf * kwPerLbf, motorsKw: regenLbf * kwPerLbf, brakesKw, frontF });
}
