/**
 * Where the fuel or charge goes at one steady speed, and in one stop. Pure functions, no browser.
 * Each returns a value or a plain error, never NaN, Infinity or a made-up number.
 */
import type { EngineSpec, FuelUse, OfficialUse, Result, Spec, TownStop, VehicleData, VehicleId } from "../types.ts";
import {
  DRIVER_LB, DRY_GRIP, HP_RPM, KW_PER_HP, MPS_PER_MPH, N_PER_LBF, axleLoads, drivePull, emptyWeight, engineTorque, getGearbox, gradePull, gripLimitedPull, motorBraking, roadLoad, splitBraking, wheelRpmAt,
  type SameTestRow, TEST_MPH,
} from "./engineering.ts";

const guess = (value: number, unit: string, why: string): Spec => ({ value, unit, source: `Estimate: ${why}`, status: "estimated" });
const read = (value: number, unit: string, source: string, note: string): Spec => ({ value, unit, source, status: "sourced", note });

/** The numbers every car shares in these sums. */
export const ENERGY = {
  otherKw: guess(0.5, "kW", "lights, pumps and electronics, the same for every car."),
  engineBest: guess(0.4, "of fuel", "the share a normal engine turns into work before its own rubbing and pumping."),
  hybridBest: guess(0.44, "of fuel", "the same share for the Camry's engine, which is built to waste less."),
  rubbingKpa: guess(150, "kPa", "how hard an engine works just to turn itself, for its size."),
  hybridLeastKw: guess(15, "kW", "the least the Camry's engine runs at. Below that it stops and starts."),
  gallonKwh: guess(33.7, "kWh per gallon", "the usual figure for gasoline. Its page was not opened."),
  steadyRpm: guess(1300, "rpm", "the slowest a calm driver lets the engine turn."),
  hybridRpm: guess(1200, "rpm", "the slowest the Camry's engine runs while it is on."),
  townStartG: guess(0.12, "g", "a calm start."),
  townStopG: guess(0.15, "g", "a calm stop."),
  spinning: guess(1.04, "times the weight", "wheels, shafts and engine have to be spun up too."),
  regenEndsMph: guess(5, "mph", "motors stop taking energy back just before the car stands still."),
} as const;

const FEG = "https://www.fueleconomy.gov/feg/";
const mpg = (city: number, highway: number, combined: number, source: string, note: string) => ({
  city: read(city, "mpg", source, note), highway: read(highway, "mpg", source, note), combined: read(combined, "mpg", source, note),
});

/** Official label figures. The Civic's was not confirmed, so it is left empty rather than guessed. */
export const OFFICIAL: Record<VehicleId, OfficialUse> = {
  f150: { about: "2025 truck, same engine", ...mpg(16, 24, 19, `${FEG}bymodel/2025_Ford_F150.shtml`, "2025 page, 3.5L, 4WD.") },
  wrangler: { about: "2025 Wrangler, manual", gearboxId: "manual", ...mpg(16, 22, 19, `${FEG}bymodel/2025_Jeep_Wrangler.shtml`, "2025 page, manual.") },
  civic: { about: "not confirmed for the 2.0L Civic." },
  camry: { about: "2025 Camry LE, front-wheel drive", ...mpg(53, 50, 51, `${FEG}bymodel/2025_Toyota_Camry.shtml`, "2025 page, LE, front-wheel drive.") },
  "model-y": { about: "2024 Model Y Long Range", combined: read(29, "kWh per 100 miles", `${FEG}Find.do?action=sbs&id=48474`, "2024 car.") },
  mustang: { about: "2024 Mustang GT, manual. Read in a review, not on the EPA's page", gearboxId: "manual", ...mpg(14, 23, 17, "https://AutoGuide.com/auto/manufacturers/ford/2024-ford-mustang-gt-review-first-drive-44607091", "2024 car, read in a review.") },
};

const no = (error: string): { ok: false; error: string } => ({ ok: false, error });
const kwPerLbf = (mph: number) => (N_PER_LBF * mph * MPS_PER_MPH) / 1000;

/** The most an engine can make at one speed, kW. Zero outside the speeds it runs at. */
function fullKw(engine: EngineSpec, rpm: number): number {
  const t = engineTorque(engine, rpm);
  return t.ok ? ((t.value * rpm) / HP_RPM) * KW_PER_HP : 0;
}

export interface SteadyInput { gearboxId: string; mph: number; gradePct?: number; loadLb?: number; axleRatio?: number }

/** The engine speed and gear a calm driver, or the car itself, would pick for this power. Null when nothing can make it. */
function engineSpeed(v: VehicleData, engine: EngineSpec, i: SteadyInput, wheelRpm: number, needKw: number): { rpm: number; gear?: number } | null {
  const box = getGearbox(v, i.gearboxId), axle = i.axleRatio ?? box.axle.value;
  const least = ENERGY.steadyRpm.value;
  if (v.kind === "stepped") {
    for (let n = box.ratios.length - 1; n >= 0; n--) {
      const rpm = wheelRpm * box.ratios[n]!.value * axle;
      if (rpm >= least && fullKw(engine, rpm) >= needKw) return { rpm, gear: n + 1 };
    }
    /* At a crawl the clutch or converter slips in first gear. Above that, no gear is left to try. */
    return wheelRpm * box.ratios[0]!.value * axle < least && fullKw(engine, least) >= needKw ? { rpm: least, gear: 1 } : null;
  }
  const from = v.kind === "cvt" ? Math.max(least, wheelRpm * axle * box.ratios[1]!.value) : ENERGY.hybridRpm.value;
  /* Past its power peak an engine only makes less. A CVT is also held by its lowest ratio. */
  const to = Math.max(from, Math.min(engine.hpRpm.value, v.kind === "cvt" ? wheelRpm * axle * box.ratios[0]!.value : Infinity));
  for (let rpm = from; rpm <= to; rpm += 25) if (0.75 * fullKw(engine, rpm) >= needKw) return { rpm };
  /* Working harder than it likes to: flat out at the fastest useful speed. */
  return fullKw(engine, to) >= needKw ? { rpm: to } : null;
}

/** Fuel or charge to hold one steady speed, warm, and where every bit of it goes. */
export function steadyUse(v: VehicleData, i: SteadyInput): Result<FuelUse> {
  const load = i.loadLb ?? 0, gradePct = i.gradePct ?? 0, { mph } = i;
  for (const [name, n] of [["Road speed", mph], ["Load", load], ["Hill", gradePct]] as const) {
    if (!Number.isFinite(n)) return no(`${name} must be a normal number.`);
    if (n < 0) return no(`${name} cannot be negative.`);
  }
  const box = getGearbox(v, i.gearboxId), axle = i.axleRatio ?? box.axle.value;
  if (!Number.isFinite(axle) || axle <= 0) return no("Axle ratio must be more than zero.");
  const empty = emptyWeight(v, box), weight = empty.lb + load;
  const drag = roadLoad(box.roadLoad, mph);
  if (!drag.ok) return drag;
  const hill = gradePull(weight, gradePct);
  if (!hill.ok) return hill;
  const wheel = wheelRpmAt(mph, v.tyreDiameterIn.value);
  if (!wheel.ok) return wheel;
  if (mph > 0) {
    const pressing = weight * Math.cos(Math.atan(gradePct / 100)), pull = drag.value.lbf + hill.value;
    const grip = gripLimitedPull(v.driven, pressing, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, DRY_GRIP);
    if (!grip.ok) return grip;
    if (pull > grip.value) return no("This hill is too steep for the tyres to hold.");
    if (pull > drivePull(v, box, axle, mph, load)) return no(`The ${v.name} cannot hold ${Math.round(mph)} mph here: it does not have the pull.`);
  }
  const movingKw = drag.value.lbf * kwPerLbf(mph), climbingKw = hill.value * kwPerLbf(mph);
  const gearsKw = (movingKw + climbingKw) * (1 / v.efficiency.value - 1), otherKw = ENERGY.otherKw.value;
  const needKw = movingKw + climbingKw + gearsKw + otherKw;

  let totalKw = needKw, rpm = 0, gear: number | undefined;
  if (v.engine) {
    const engine = v.engine, hybrid = v.kind === "hybrid";
    const burn = (kw: number, at: number) => (kw + (ENERGY.rubbingKpa.value * engine.litres.value * at) / 1000 / 120) / (hybrid ? ENERGY.hybridBest : ENERGY.engineBest).value;
    const least = hybrid ? ENERGY.hybridLeastKw.value : 0;
    const makeKw = Math.max(needKw, least);
    /* Standing still a plain engine idles. The hybrid's runs now and then to keep its battery up. */
    const pick = mph === 0 && !hybrid ? { rpm: engine.idleRpm.value, gear: undefined } : engineSpeed(v, engine, i, wheel.value, makeKw);
    if (!pick) return no(`The ${v.name} cannot hold ${Math.round(mph)} mph here: its engine cannot make the power.`);
    ({ rpm, gear } = pick);
    totalKw = burn(makeKw, rpm) * (needKw / makeKw);
  }
  const engineKw = v.engine ? totalKw - needKw : 0;
  const gallonsPerHour = v.engine ? totalKw / ENERGY.gallonKwh.value : null;
  return { ok: true, value: {
    mph, needKw, totalKw, rpm, gear, gallonsPerHour,
    mpg: gallonsPerHour !== null && mph > 0 ? mph / gallonsPerHour : null,
    kwhPer100: mph > 0 ? (totalKw / mph) * 100 : null,
    partTime: v.kind === "hybrid" && needKw < ENERGY.hybridLeastKw.value,
    parts: { moving: movingKw, climbing: climbingKw, gears: gearsKw, other: otherKw, engine: engineKw },
    /* What the radiator is there for: engine heat, or the motors' and gears' losses in an electric car. */
    heatKw: v.engine ? engineKw : gearsKw,
  } };
}

/** Use against speed for the chart. Speeds the car cannot hold are left out. */
export function useCurve(v: VehicleData, i: Omit<SteadyInput, "mph">, unit: "mpg" | "kwh", from = 20, to = 80): (readonly [number, number])[] {
  const points: (readonly [number, number])[] = [];
  for (let mph = from; mph <= to; mph++) {
    const r = steadyUse(v, { ...i, mph });
    const y = r.ok ? (unit === "mpg" ? r.value.mpg : r.value.kwhPer100) : null;
    if (y !== null) points.push([mph, y]);
  }
  return points;
}

/** The town test: half a mile with one start and one stop. */
export const TOWN = { mph: 30, miles: 0.5 } as const;
const G = 9.80665, KG_PER_LB = 0.45359237, METRES_PER_MILE = 1609.344;

/** Energy at the wheels for half a mile with one stop: what drag takes, what the brakes burn, what the battery gets. */
export function townStop(v: VehicleData, gearboxId: string): Result<TownStop> {
  const box = getGearbox(v, gearboxId), empty = emptyWeight(v, box);
  const lb = empty.lb + DRIVER_LB, moved = lb * ENERGY.spinning.value;
  const top = TOWN.mph * MPS_PER_MPH, startA = ENERGY.townStartG.value * G, stopA = ENERGY.townStopG.value * G;
  const cruise = roadLoad(box.roadLoad, TOWN.mph);
  if (!cruise.ok) return cruise;
  const loads = axleLoads(lb, empty.frontShare, -ENERGY.townStopG.value, v.cgHeightIn.value, v.wheelbaseIn.value);
  if (!loads.ok) return loads;
  const most = v.motors ? motorBraking(v, loads.value) : null;
  const steadyM = TOWN.miles * METRES_PER_MILE - (top * top) / 2 / startA - (top * top) / 2 / stopA;
  let dragJ = cruise.value.lbf * N_PER_LBF * steadyM, brakesJ = 0, caughtJ = 0;
  const n = 600, dv = top / n;
  for (let k = 0; k < n; k++) {
    const mps = (k + 0.5) * dv, mph = mps / MPS_PER_MPH;
    const drag = roadLoad(box.roadLoad, mph);
    if (!drag.ok) return drag;
    const slowM = (mps * dv) / stopA;
    dragJ += drag.value.lbf * N_PER_LBF * ((mps * dv) / startA + slowM);
    /* Drag does part of the slowing for free; the rest is asked of the motors, then the brakes. */
    const demandLbf = Math.max(0, moved * ENERGY.townStopG.value - drag.value.lbf);
    let motorLbf = 0;
    if (most && v.batteryChargeKw && mph > ENERGY.regenEndsMph.value) {
      const split = splitBraking({ demandLbf, mph, ...most, batteryKw: v.batteryChargeKw.value });
      if (!split.ok) return split;
      motorLbf = split.value.regenLbf;
    }
    caughtJ += motorLbf * N_PER_LBF * slowM;
    brakesJ += (demandLbf - motorLbf) * N_PER_LBF * slowM;
  }
  const batteryJ = caughtJ * v.efficiency.value;
  return { ok: true, value: {
    motionKj: (0.5 * moved * KG_PER_LB * top * top) / 1000, dragKj: dragJ / 1000, brakesKj: brakesJ / 1000,
    batteryKj: batteryJ / 1000, lostKj: (caughtJ - batteryJ) / 1000, wheelsKj: (dragJ + brakesJ + caughtJ) / 1000,
  } };
}

/** The two energy lines of the same-test table. */
export function energyTest(v: VehicleData, gearboxId: string, axleRatio?: number): SameTestRow[] {
  const use = steadyUse(v, { gearboxId, mph: TEST_MPH, axleRatio }), stop = townStop(v, gearboxId);
  return [
    { key: "use", label: `Fuel or charge used at ${TEST_MPH} mph`, unit: "kWh per 100 miles", digits: 1, est: true, value: use.ok ? use.value.kwhPer100 : null, error: use.ok ? undefined : use.error,
      note: use.ok && use.value.mpg !== null ? `${use.value.mpg.toFixed(1)} mpg` : undefined },
    { key: "stop-loss", label: `Energy thrown away in one calm stop from ${TOWN.mph} mph, ${DRIVER_LB} lb driver`, unit: "kJ", digits: 0, est: true, value: stop.ok ? stop.value.brakesKj : null, error: stop.ok ? undefined : stop.error },
  ];
}
