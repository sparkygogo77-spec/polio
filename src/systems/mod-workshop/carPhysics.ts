/**
 * Universal Modification Workshop — car physics (pure TypeScript, no Three.js, no Builder imports).
 *
 * One rule runs through this file: the untouched car reproduces the pack's own published numbers, and
 * every part changes a *cause* (air pressure, temperature, weight, tyre load…), never a stat directly.
 * The results then fall out of the same small simulations, so parts interact: a big turbo is slow off
 * the line because it is still waiting for boost, not because someone typed a lower launch score.
 *
 * Coefficients are readable estimates for comparing builds, not laboratory data for a specific car.
 */
import type {
  AeroKind,
  BrakeKind,
  BrakeStopPoint,
  BuildSelections,
  BumpSamplePoint,
  CarBaseSpecs,
  CarInductionKind,
  CarPhysicsReport,
  CauseEffectNote,
  CoolingKind,
  DiffKind,
  DynoPoint,
  ExhaustKind,
  HeatPullPoint,
  ModdableItemPack,
  ModOption,
  SuspensionKind,
  TireKind,
  TuningKnobSpec,
} from "./types";

/* ------------------------------------------------------------------ */
/* Guards (shared with boatPhysics)                                    */
/* ------------------------------------------------------------------ */

/** A finite number inside [lo, hi], or the fallback when the input is not a usable number. */
export function safeNum(v: unknown, fallback: number, lo: number, hi: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.min(hi, Math.max(lo, n));
}

/** Like safeNum for a physical spec that must be positive: zero and negatives are bad data, not small values. */
export function safeSpec(v: unknown, fallback: number, lo: number, hi: number): number {
  return safeNum(typeof v === "number" && v > 0 ? v : fallback, fallback, lo, hi);
}

/** Round for display; never NaN, Infinity or -0. */
export function tidy(v: number, digits = 0): number {
  if (!Number.isFinite(v)) return 0;
  const p = 10 ** digits;
  return Math.round(v * p) / p + 0;
}

export function smoothstep(lo: number, hi: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function matchKind<K extends string>(option: ModOption | undefined, kinds: readonly K[]): K | undefined {
  if (!option) return undefined;
  for (const text of [option.id, option.visualVariant]) {
    const exact = kinds.find((k) => k === text);
    if (exact) return exact;
  }
  // Packs may prefix an id ("brakes-carbon-ceramic"). Longest first so a short kind never shadows a long one.
  return [...kinds].sort((a, b) => b.length - a.length).find((k) => String(option.id).includes(k));
}

function slotOptions(pack: ModdableItemPack, slotId: string): readonly ModOption[] {
  return pack?.slots?.find((s) => s?.id === slotId)?.options ?? [];
}

/** Turn whatever is selected for a slot into a kind the solver knows; anything unknown means "stock". */
export function resolveKind<K extends string>(
  pack: ModdableItemPack,
  slotId: string,
  raw: unknown,
  kinds: readonly K[],
  stock: K,
): K {
  const direct = kinds.find((k) => k === raw);
  if (direct) return direct;
  const option = slotOptions(pack, slotId).find((o) => o?.id === raw);
  return matchKind(option, kinds) ?? stock;
}

/** The pack's option that represents a kind, so weights shown on its card are the weights we simulate. */
export function optionForKind<K extends string>(
  pack: ModdableItemPack,
  slotId: string,
  kind: K,
  kinds: readonly K[],
): ModOption | undefined {
  return slotOptions(pack, slotId).find((o) => matchKind(o, kinds) === kind);
}

/** Weight of the chosen part minus the stock part: from the pack when it says, else our own estimate. */
export function massDelta<K extends string>(
  pack: ModdableItemPack,
  slotId: string,
  kind: K,
  stock: K,
  kinds: readonly K[],
  estimate: Record<K, number>,
): number {
  if (kind === stock) return 0;
  const chosen = optionForKind(pack, slotId, kind, kinds)?.massDeltaLb;
  const base = optionForKind(pack, slotId, stock, kinds)?.massDeltaLb;
  const value = Number.isFinite(chosen) ? (chosen as number) - safeNum(base, 0, -500, 500) : estimate[kind] - estimate[stock];
  return safeNum(value, 0, -500, 500);
}

/* ------------------------------------------------------------------ */
/* Part data                                                           */
/* ------------------------------------------------------------------ */

const INDUCTIONS = ["na", "small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"] as const satisfies readonly CarInductionKind[];
const BRAKES = ["stock-iron", "slotted-big-brake", "carbon-ceramic"] as const satisfies readonly BrakeKind[];
const TIRES = ["street-all-season", "summer-hp", "semi-slick"] as const satisfies readonly TireKind[];
const DIFFS = ["open", "helical-lsd", "clutch-2way-lsd"] as const satisfies readonly DiffKind[];
const SUSPENSIONS = ["stock", "sport-springs", "coilovers"] as const satisfies readonly SuspensionKind[];
const COOLINGS = ["stock", "big-fmic-radiator"] as const satisfies readonly CoolingKind[];
const EXHAUSTS = ["stock", "high-flow-exhaust"] as const satisfies readonly ExhaustKind[];
const AEROS = ["stock", "track-aero"] as const satisfies readonly AeroKind[];

interface InductionData {
  lagSec: number;
  thresholdRpm: number;
  psi: number;
  minPsi: number;
  maxPsi: number;
  /** How much of the extra pressure becomes torque. */
  charge: number;
  /** Compressor efficiency: lower means the same pressure arrives hotter. */
  compressorEff: number;
  /** Share of boost lost by redline because the turbo is too small to keep up. */
  choke: number;
  glowF: number;
  massLb: number;
}

const INDUCTION: Record<CarInductionKind, InductionData> = {
  na: { lagSec: 0, thresholdRpm: 0, psi: 0, minPsi: 0, maxPsi: 0, charge: 0, compressorEff: 1, choke: 0, glowF: 0, massLb: 0 },
  "small-single-turbo": { lagSec: 0.28, thresholdRpm: 2400, psi: 12, minPsi: 4, maxPsi: 20, charge: 0.8, compressorEff: 0.68, choke: 0.42, glowF: 1300, massLb: 28 },
  "big-single-turbo": { lagSec: 0.95, thresholdRpm: 4200, psi: 22, minPsi: 6, maxPsi: 32, charge: 0.95, compressorEff: 0.7, choke: 0, glowF: 1550, massLb: 46 },
  "twin-turbo": { lagSec: 0.42, thresholdRpm: 2800, psi: 16, minPsi: 5, maxPsi: 25, charge: 0.88, compressorEff: 0.72, choke: 0.14, glowF: 1350, massLb: 42 },
  supercharger: { lagSec: 0, thresholdRpm: 0, psi: 10, minPsi: 4, maxPsi: 15, charge: 0.85, compressorEff: 0.62, choke: 0, glowF: 0, massLb: 68 },
};

interface BrakeData {
  coldBite: number;
  warmBite: number;
  /** Rotor temperature where the pads start working properly / are fully awake. */
  wakeF: readonly [number, number];
  fadeStartF: number;
  fadePerF: number;
  heatPerStopF: number;
  unsprungLb: number;
}

const BRAKE: Record<BrakeKind, BrakeData> = {
  "stock-iron": { coldBite: 0.98, warmBite: 1, wakeF: [150, 350], fadeStartF: 800, fadePerF: 0.0009, heatPerStopF: 168, unsprungLb: 0 },
  "slotted-big-brake": { coldBite: 0.97, warmBite: 1.03, wakeF: [150, 400], fadeStartF: 1150, fadePerF: 0.0009, heatPerStopF: 138, unsprungLb: 4 },
  "carbon-ceramic": { coldBite: 0.78, warmBite: 1.06, wakeF: [250, 520], fadeStartF: 1550, fadePerF: 0.0005, heatPerStopF: 196, unsprungLb: -12 },
};

const TIRE: Record<TireKind, { grip: number; wetKeep: number; unsprungLb: number }> = {
  "street-all-season": { grip: 0.92, wetKeep: 0.82, unsprungLb: 0 },
  "summer-hp": { grip: 1.02, wetKeep: 0.76, unsprungLb: 0 },
  "semi-slick": { grip: 1.15, wetKeep: 0.6, unsprungLb: -1 },
};

/** Share of the drive tyres' grip that reaches the road when one side is slipperier than the other. */
const DIFF_GRIP: Record<DiffKind, number> = { open: 0.8, "helical-lsd": 0.9, "clutch-2way-lsd": 0.96 };
const DIFF_CORNER: Record<DiffKind, number> = { open: 0.985, "helical-lsd": 1.005, "clutch-2way-lsd": 1 };

const MASS = {
  induction: Object.fromEntries(INDUCTIONS.map((k) => [k, INDUCTION[k].massLb])) as Record<CarInductionKind, number>,
  brakes: Object.fromEntries(BRAKES.map((k) => [k, BRAKE[k].unsprungLb * 4])) as Record<BrakeKind, number>,
  tires: { "street-all-season": 0, "summer-hp": 0, "semi-slick": -4 } as Record<TireKind, number>,
  suspension: { stock: 0, "sport-springs": -3, coilovers: -12 } as Record<SuspensionKind, number>,
  differential: { open: 0, "helical-lsd": 6, "clutch-2way-lsd": 11 } as Record<DiffKind, number>,
  cooling: { stock: 0, "big-fmic-radiator": 24 } as Record<CoolingKind, number>,
  exhaust: { stock: 0, "high-flow-exhaust": -28 } as Record<ExhaustKind, number>,
  aero: { stock: 0, "track-aero": 22 } as Record<AeroKind, number>,
};

const UNSPRUNG_SUSPENSION: Record<SuspensionKind, number> = { stock: 0, "sport-springs": 0, coilovers: -2 };

const AMBIENT_F = 77;
const G_FT = 32.174;

/* ------------------------------------------------------------------ */
/* Inputs → clean, resolved build                                      */
/* ------------------------------------------------------------------ */

interface CleanSpecs {
  drivetrain: "RWD" | "FWD" | "AWD";
  weight: number;
  front: number;
  wheelbase: number;
  cg: number;
  hp: number;
  hpRpm: number;
  tq: number;
  tqRpm: number;
  redline: number;
  idle: number;
  unsprung: number;
  cdaFt2: number;
  gears: number[];
  finalDrive: number;
  wheelFt: number;
}

interface CarParts {
  induction: CarInductionKind;
  brakes: BrakeKind;
  tires: TireKind;
  suspension: SuspensionKind;
  differential: DiffKind;
  cooling: CoolingKind;
  exhaust: ExhaustKind;
  aero: AeroKind;
}

function cleanSpecs(pack: ModdableItemPack): CleanSpecs {
  const s = (pack?.specs ?? {}) as Partial<CarBaseSpecs>;
  const redline = safeSpec(s.redlineRpm, 6500, 2500, 12000);
  const idle = safeSpec(s.idleRpm, 750, 400, redline * 0.4);
  const hpRpm = safeSpec(s.baseHpRpm, redline * 0.92, idle + 800, redline);
  const cda = safeSpec(s.dragCdA, 0.68, 0.2, 40);
  const gears = (Array.isArray(s.gearRatios) ? s.gearRatios : []).filter((g) => Number.isFinite(g) && g > 0.2 && g < 8);
  return {
    drivetrain: s.drivetrain === "FWD" || s.drivetrain === "AWD" ? s.drivetrain : "RWD",
    weight: safeSpec(s.curbWeightLb?.value, 3300, 1000, 12000),
    front: safeSpec(s.frontWeightPct?.value, 52, 25, 75) / 100,
    wheelbase: safeSpec(s.wheelbaseIn?.value, 106, 60, 200),
    cg: safeSpec(s.cgHeightIn?.value, 20, 10, 45),
    hp: safeSpec(s.baseHp?.value, 300, 20, 3000),
    hpRpm,
    tq: safeSpec(s.baseTorqueLbFt?.value, 290, 20, 3000),
    tqRpm: safeSpec(s.baseTorqueRpm, hpRpm * 0.7, idle + 200, hpRpm - 200),
    redline,
    idle,
    unsprung: safeSpec(s.cornerUnsprungLb, 95, 30, 250),
    // Packs may give drag area in m² (around 0.7) or ft² (around 7).
    cdaFt2: cda < 2.5 ? cda * 10.764 : cda,
    gears: gears.length ? [...gears].sort((a, b) => b - a) : [3.6, 2.2, 1.5, 1.15, 0.9, 0.72],
    finalDrive: safeSpec(s.finalDrive, 3.5, 1.5, 8),
    wheelFt: safeSpec(pack?.rig?.wheelRadiusM, 0.33, 0.2, 0.6) * 3.2808,
  };
}

function stockParts(pack: ModdableItemPack): CarParts {
  const s = (pack?.specs ?? {}) as Partial<CarBaseSpecs>;
  const known = <K extends string>(v: unknown, kinds: readonly K[], fallback: K) => kinds.find((k) => k === v) ?? fallback;
  return {
    induction: known<CarInductionKind>(s.stockInduction, INDUCTIONS, "na"),
    brakes: known<BrakeKind>(s.stockBrakes, BRAKES, "stock-iron"),
    tires: known<TireKind>(s.stockTires, TIRES, "street-all-season"),
    suspension: known<SuspensionKind>(s.stockSuspension, SUSPENSIONS, "stock"),
    differential: known<DiffKind>(s.stockDiff, DIFFS, "open"),
    cooling: known<CoolingKind>(s.stockCooling, COOLINGS, "stock"),
    exhaust: known<ExhaustKind>(s.stockExhaust, EXHAUSTS, "stock"),
    aero: known<AeroKind>(s.stockAero, AEROS, "stock"),
  };
}

function resolveParts(pack: ModdableItemPack, selections: BuildSelections, stock: CarParts): CarParts {
  const raw = selections?.slots ?? {};
  return {
    induction: resolveKind<CarInductionKind>(pack, "induction", raw.induction, INDUCTIONS, stock.induction),
    brakes: resolveKind<BrakeKind>(pack, "brakes", raw.brakes, BRAKES, stock.brakes),
    tires: resolveKind<TireKind>(pack, "tires", raw.tires, TIRES, stock.tires),
    suspension: resolveKind<SuspensionKind>(pack, "suspension", raw.suspension, SUSPENSIONS, stock.suspension),
    differential: resolveKind<DiffKind>(pack, "differential", raw.differential, DIFFS, stock.differential),
    cooling: resolveKind<CoolingKind>(pack, "cooling", raw.cooling, COOLINGS, stock.cooling),
    exhaust: resolveKind<ExhaustKind>(pack, "exhaust", raw.exhaust, EXHAUSTS, stock.exhaust),
    aero: resolveKind<AeroKind>(pack, "aero", raw.aero, AEROS, stock.aero),
  };
}

function findKnob(pack: ModdableItemPack, id: string): TuningKnobSpec | undefined {
  for (const slot of pack?.slots ?? []) {
    const knob = slot?.knobs?.find((k) => k?.id === id);
    if (knob) return knob;
  }
  return undefined;
}

/** The knob's value, clamped to its own range; undefined when neither the build nor the pack has one. */
function knobValue(knob: TuningKnobSpec | undefined, tuning: Record<string, number> | undefined, id: string): number | undefined {
  const raw = tuning?.[id];
  const typed = typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
  if (!knob) return typed;
  const lo = safeNum(knob.min, -1e4, -1e4, 1e4);
  return safeNum(typed, safeNum(knob.defaultValue, lo, -1e4, 1e4), lo, Math.max(lo, safeNum(knob.max, 1e4, -1e4, 1e4)));
}

interface Setup {
  /** Requested boost in psi for a given induction kind. */
  boostFor: (kind: CarInductionKind) => number;
  heightIn: number;
  stiffness: number;
  /** Degrees the wheel tops lean inward (always positive = helpful direction). */
  leanDeg: number;
  /** Same angle in the sign the pack's slider uses, for the readout and the 3D wheels. */
  camberShown: number;
  ignoredKnobs: boolean;
}

function readSetup(pack: ModdableItemPack, tuning: Record<string, number> | undefined, parts: CarParts): Setup {
  const boostKnob = findKnob(pack, "boostTarget");
  const boostRaw = knobValue(boostKnob, tuning, "boostTarget");
  const unit = String(boostKnob?.unit ?? "psi").toLowerCase();
  const boostFor = (kind: CarInductionKind) => {
    const d = INDUCTION[kind];
    if (kind === "na") return 0;
    let psi = d.psi;
    if (boostRaw !== undefined) {
      // A psi slider adds to or takes from the fitted part's own pressure, so an untouched slider keeps each option's character.
      if (unit.includes("psi")) psi = boostKnob ? d.psi + (boostRaw - safeNum(boostKnob.defaultValue, boostRaw, -1e4, 1e4)) : boostRaw;
      else if (unit.includes("%")) psi = d.psi * (boostRaw / 100);
      else psi = d.psi * (boostRaw / safeSpec(boostKnob?.defaultValue, 1, 0.01, 1e4));
    }
    return safeNum(psi, d.psi, d.minPsi, d.maxPsi);
  };

  const coilovers = parts.suspension === "coilovers";

  // Height slider: "-2 … +1" is a change, "0 … 3" is inches of drop, "4 … 7" is an actual ride height.
  const heightKnob = findKnob(pack, "rideHeightIn");
  const toDelta = (v: number) => {
    if (!heightKnob || heightKnob.min < 0) return v;
    return heightKnob.min >= 2 ? v - heightKnob.defaultValue : -v;
  };
  const heightRaw = knobValue(heightKnob, tuning, "rideHeightIn");
  const typedHeight = heightRaw === undefined ? -1.2 : toDelta(heightRaw);
  const heightIn = coilovers ? safeNum(typedHeight, 0, -4, 3) : parts.suspension === "sport-springs" ? -1 : 0;

  const stiffKnob = findKnob(pack, "stiffness");
  const stiffRaw = knobValue(stiffKnob, tuning, "stiffness");
  let stiffness = 0.5;
  if (stiffRaw !== undefined) {
    if (stiffKnob && stiffKnob.max > stiffKnob.min) stiffness = (stiffRaw - stiffKnob.min) / (stiffKnob.max - stiffKnob.min);
    else stiffness = stiffRaw / (stiffRaw <= 1 ? 1 : stiffRaw <= 10 ? 10 : 100);
  }
  stiffness = safeNum(stiffness, 0.5, 0, 1);

  // Camber: a slider that goes below zero uses the workshop sign (negative = tops lean in).
  const camberKnob = findKnob(pack, "camberDeg");
  const camberRaw = knobValue(camberKnob, tuning, "camberDeg");
  const negativeIsIn = camberKnob ? camberKnob.min < 0 : camberRaw === undefined || camberRaw <= 0;
  const wantedLean = camberRaw === undefined ? (coilovers ? 1.8 : 0.7) : negativeIsIn ? -camberRaw : camberRaw;
  // Factory arms only have a little adjustment; coilovers with top mounts open it up.
  const reach = coilovers ? 5 : parts.suspension === "sport-springs" ? 2 : 1.5;
  const leanDeg = safeNum(wantedLean, 0.7, -2, reach);

  const moved = (knob: TuningKnobSpec | undefined, value: number | undefined) =>
    knob !== undefined && value !== undefined && Math.abs(value - knob.defaultValue) > 1e-6;
  return {
    boostFor,
    heightIn,
    stiffness,
    leanDeg,
    camberShown: negativeIsIn ? -leanDeg : leanDeg,
    ignoredKnobs: (!coilovers && (moved(heightKnob, heightRaw) || moved(stiffKnob, stiffRaw))) || (moved(camberKnob, camberRaw) && wantedLean > reach + 1e-6),
  };
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

/** A torque curve through a torque peak and a power peak. */
function torqueShape(s: CleanSpecs, tq: number, tqRpm: number, atHp: number, rpm: number): number {
  if (rpm <= tqRpm) return tq * (0.62 + 0.38 * smoothstep(s.idle * 0.6, tqRpm, rpm));
  if (rpm <= s.hpRpm) return tq + (atHp - tq) * smoothstep(tqRpm, s.hpRpm, rpm);
  return atHp * (s.hpRpm / rpm) ** 2.2;
}

function thresholdRpm(s: CleanSpecs, kind: CarInductionKind, stock: CarInductionKind, exhaust: ExhaustKind): number {
  const base = INDUCTION[kind].thresholdRpm;
  if (base === 0) return 0;
  // A factory turbo is matched to its engine: it must be awake by the torque peak the maker publishes.
  const matched = kind === stock ? Math.min(base, s.tqRpm) : base;
  return Math.max(s.idle + 200, Math.min(matched, s.redline * 0.8) - (exhaust === "high-flow-exhaust" ? 300 : 0));
}

/** Share of peak boost available at an engine speed, once the turbo has had time to spin up. */
function boostShare(s: CleanSpecs, kind: CarInductionKind, threshold: number, rpm: number): number {
  if (kind === "na") return 0;
  const x = rpm / s.redline;
  if (kind === "supercharger") return 0.7 + 0.3 * Math.min(1, x);
  const d = INDUCTION[kind];
  return smoothstep(threshold * 0.5, threshold * 1.08, rpm) * (1 - d.choke * smoothstep(0.6, 1, x));
}

const beltShare = (kind: CarInductionKind, x: number) => (kind === "supercharger" ? 0.12 + 0.06 * Math.min(1, x) ** 2 : 0);

function breathing(exhaust: ExhaustKind, kind: CarInductionKind, x: number): number {
  if (exhaust === "stock") return 1;
  return 1.005 + (kind === "na" || kind === "supercharger" ? 0.045 : 0.065) * x * x;
}

/** Intake air temperature on hard pull number `pull`. */
function intakeTempF(kind: CarInductionKind, psi: number, cooling: CoolingKind, pull: number): number {
  const big = cooling !== "stock";
  const pressureRatio = 1 + psi / 14.7;
  const rise = ((pressureRatio ** 0.283 - 1) / INDUCTION[kind].compressorEff) * (AMBIENT_F + 460);
  const straightAway = rise * (big ? 0.12 : 0.32) + 8;
  const soaked = rise * (big ? 0.15 : 0.62) + (big ? 8 : 18);
  return AMBIENT_F + straightAway + soaked * (1 - Math.exp(-(pull - 1) / 2.2));
}

/** Hot air is thinner, and a boosted engine also has to back its spark off to protect itself. */
function heatFactor(kind: CarInductionKind, iatF: number): number {
  return Math.max(0.5, 1 - (kind === "na" ? 0.0009 : 0.0022) * Math.max(0, iatF - 100));
}

interface EngineResult {
  dyno: DynoPoint[];
  peakHp: number;
  peakHpRpm: number;
  peakTq: number;
  peakTqRpm: number;
  peakBoost: number;
  threshold: number;
  lag: number;
  beltHp: number;
  heat: HeatPullPoint[];
  glowF: number;
  torqueAt: (rpm: number, spool: number) => number;
}

function solveEngine(s: CleanSpecs, parts: CarParts, stock: CarParts, setup: Setup, stockSetup: Setup): EngineResult {
  const kind = parts.induction;
  const psi = setup.boostFor(kind);
  const stockPsi = stockSetup.boostFor(stock.induction);
  const threshold = thresholdRpm(s, kind, stock.induction, parts.exhaust);
  const stockThreshold = thresholdRpm(s, stock.induction, stock.induction, stock.exhaust);

  const gain = (k: CarInductionKind, p: number, thr: number, rpm: number) =>
    1 + (p / 14.7) * INDUCTION[k].charge * boostShare(s, k, thr, rpm);
  const net = (k: CarInductionKind, p: number, thr: number, rpm: number) =>
    gain(k, p, thr, rpm) * (1 - beltShare(k, rpm / s.redline));

  const atHp = (s.hp * 5252) / s.hpRpm;
  // The bare engine underneath: what it would make breathing on its own.
  const bareAtHp = atHp / net(stock.induction, stockPsi, stockThreshold, s.hpRpm);
  const bareTqRpm = Math.min(s.hpRpm - 200, Math.max(s.tqRpm, s.redline * 0.62));
  const heatNow = heatFactor(kind, intakeTempF(kind, psi, parts.cooling, 1));
  const heatStock = heatFactor(stock.induction, intakeTempF(stock.induction, stockPsi, stock.cooling, 1));

  const torqueAt = (rpm: number, spool: number) => {
    const x = rpm / s.redline;
    const base =
      kind === stock.induction
        ? (torqueShape(s, s.tq, s.tqRpm, atHp, rpm) * net(kind, psi, threshold, rpm)) / net(kind, stockPsi, stockThreshold, rpm)
        : (stock.induction === "na"
            ? torqueShape(s, s.tq, s.tqRpm, atHp, rpm)
            : torqueShape(s, bareAtHp * 1.12, bareTqRpm, bareAtHp, rpm)) * net(kind, psi, threshold, rpm);
    const breath = breathing(parts.exhaust, kind, x) / breathing(stock.exhaust, stock.induction, x);
    const full = (base * breath * heatNow) / heatStock;
    const g = gain(kind, psi, threshold, rpm);
    return (full / g) * (1 + (g - 1) * spool);
  };

  let peakHp = 0;
  let peakHpRpm = s.idle;
  let peakTq = 0;
  let peakTqRpm = s.idle;
  let peakBoost = 0;
  const look = (rpm: number) => {
    const tq = torqueAt(rpm, 1);
    const hp = (tq * rpm) / 5252;
    if (hp > peakHp) [peakHp, peakHpRpm] = [hp, rpm];
    if (tq > peakTq) [peakTq, peakTqRpm] = [tq, rpm];
    peakBoost = Math.max(peakBoost, psi * boostShare(s, kind, threshold, rpm));
  };
  for (let rpm = s.idle; rpm < s.redline; rpm += 25) look(rpm);
  for (const rpm of [s.tqRpm, s.hpRpm, s.redline]) look(rpm);

  const dyno: DynoPoint[] = [];
  const step = Math.max(100, Math.ceil((s.redline - s.idle) / 80 / 50) * 50);
  for (let rpm = s.idle; ; rpm = Math.min(s.redline, rpm + step)) {
    const tq = torqueAt(rpm, 1);
    dyno.push({
      rpm: tidy(rpm),
      hp: tidy((tq * rpm) / 5252, 1),
      torqueLbFt: tidy(tq, 1),
      boostPsi: tidy(psi * boostShare(s, kind, threshold, rpm), 1),
    });
    if (rpm >= s.redline) break;
  }

  const driveline = s.drivetrain === "AWD" ? 0.82 : s.drivetrain === "FWD" ? 0.88 : 0.86;
  const heat: HeatPullPoint[] = [];
  for (let pull = 1; pull <= 6; pull++) {
    const iatF = intakeTempF(kind, psi, parts.cooling, pull);
    const kept = heatFactor(kind, iatF) / heatNow;
    heat.push({ pull, iatF: tidy(iatF), whp: tidy(peakHp * driveline * kept, 1), retainedPct: tidy(kept * 100, 1) });
  }

  const d = INDUCTION[kind];
  const lag =
    d.lagSec === 0
      ? 0
      : d.lagSec * (0.9 + (0.1 * psi) / d.psi) * (parts.exhaust === "stock" ? 1 : 0.9) + (parts.cooling === "stock" ? 0 : 0.04);
  const belt = beltShare(kind, peakHpRpm / s.redline);
  return {
    dyno,
    peakHp,
    peakHpRpm,
    peakTq,
    peakTqRpm,
    peakBoost,
    threshold,
    lag,
    beltHp: (peakHp / (1 - belt)) * belt,
    heat,
    glowF: d.glowF === 0 ? 0 : safeNum(d.glowF - 12 * (d.psi - psi) - (parts.exhaust === "stock" ? 0 : 50), d.glowF, 1000, 1550),
    torqueAt,
  };
}

/* ------------------------------------------------------------------ */
/* Whole car                                                           */
/* ------------------------------------------------------------------ */

function unsprungDelta<K extends string>(
  pack: ModdableItemPack,
  slotId: string,
  kind: K,
  stock: K,
  kinds: readonly K[],
  estimate: Record<K, number>,
): number {
  if (kind === stock) return 0;
  // Card values are per corner; anything too large to hang on one corner is a whole-car total.
  const perCorner = (v: number) => (Math.abs(v) > 20 ? v / 4 : v);
  const chosen = optionForKind(pack, slotId, kind, kinds)?.unsprungDeltaLb;
  const base = optionForKind(pack, slotId, stock, kinds)?.unsprungDeltaLb;
  const value = Number.isFinite(chosen)
    ? perCorner(chosen as number) - perCorner(safeNum(base, 0, -200, 200))
    : estimate[kind] - estimate[stock];
  return safeNum(value, 0, -30, 30);
}

const mapUnsprung = <K extends string>(data: Record<K, { unsprungLb: number }>) =>
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, (v as { unsprungLb: number }).unsprungLb])) as Record<K, number>;
const UNSPRUNG_BRAKES = mapUnsprung(BRAKE);
const UNSPRUNG_TIRES = mapUnsprung(TIRE);

function solveBrakes(kind: BrakeKind, tireGrip: number, weight: number): BrakeStopPoint[] {
  const b = BRAKE[kind];
  const stops: BrakeStopPoint[] = [];
  let temp = 120;
  for (let stop = 1; stop <= 8; stop++) {
    const start = temp;
    const end = start + b.heatPerStopF * (weight / 3400);
    const awake = b.coldBite + (b.warmBite - b.coldBite) * smoothstep(b.wakeF[0], b.wakeF[1], start);
    const bite = Math.max(0.45, awake - b.fadePerF * Math.max(0, (start + end) / 2 - b.fadeStartF));
    stops.push({
      stop,
      rotorTempF: tidy(end),
      distanceFt: tidy(88 ** 2 / (2 * G_FT * tireGrip * bite), 1),
      biteFactor: tidy(bite, 3),
    });
    // Rolling back up to speed sheds a little heat before the next stop.
    temp = end - (end - AMBIENT_F) * 0.055;
  }
  return stops;
}

function solveBump(s: CleanSpecs, parts: CarParts, setup: Setup, weight: number, unsprung: number, springRate: number) {
  const sprungSlug = Math.max(200, weight / 4 - unsprung) / G_FT;
  const stockSprung = Math.max(200, s.weight / 4 - s.unsprung) / G_FT;
  const spring = (2 * Math.PI * 1.35) ** 2 * stockSprung * springRate;
  let damping = parts.suspension === "coilovers" ? 0.42 - 0.2 * (setup.stiffness - 0.5) ** 2 : parts.suspension === "sport-springs" ? 0.29 : 0.3;
  // Past about 1.6" of drop the suspension runs out of travel and bounces off its rubber stops.
  damping *= 1 - Math.min(0.55, 0.26 * Math.max(0, -setup.heightIn - 1.6));
  // A heavy wheel keeps moving after the bump and drags the body along, so it uses up the shock's work.
  const useful = Math.max(0.35, 1 - (2.2 * unsprung) / (sprungSlug * G_FT));

  const bodyFreq = Math.sqrt(spring / sprungSlug);
  const bodyDecay = damping * useful * bodyFreq;
  const wheelSlug = unsprung / G_FT;
  const wheelDecay = (damping * Math.sqrt(spring * sprungSlug)) / wheelSlug;
  const wheelFreq = Math.sqrt((16800 + spring) / wheelSlug);
  const envelope = (t: number) => 3 * (0.6 * Math.exp(-bodyDecay * t) + 0.4 * Math.exp(-wheelDecay * t));

  let lo = 0;
  let hi = 6;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (envelope(mid) > 0.15) lo = mid;
    else hi = mid;
  }
  const curve: BumpSamplePoint[] = [];
  for (let ms = 0; ms <= 1500; ms += 15) {
    const t = ms / 1000;
    const body = 0.6 * Math.exp(-bodyDecay * t) * Math.cos(bodyFreq * t);
    const wheel = 0.4 * Math.exp(-wheelDecay * t) * Math.cos(wheelFreq * t);
    curve.push({ ms, displacementIn: tidy(3 * (body + wheel), 3) });
  }
  return { settleMs: hi * 1000, curve };
}

/** Drive away from a stop: tyres, gears, air drag and turbo wait all argue at every instant. */
function solveLaunch(s: CleanSpecs, engine: EngineResult, weight: number, tractionG: number, cdaFt2: number): number {
  const dt = 0.02;
  const massSlug = (weight / G_FT) * 1.06;
  const driveline = s.drivetrain === "AWD" ? 0.82 : s.drivetrain === "FWD" ? 0.88 : 0.86;
  const launchRpm = s.redline * 0.42;
  let v = 0;
  let gear = 0;
  let spool = engine.lag > 0 ? 0.3 : 1;
  let shifting = 0;
  for (let t = 0; t < 60; t += dt) {
    const rpmIn = (g: number) => ((v / s.wheelFt) * (s.gears[g] ?? 1) * s.finalDrive * 60) / (2 * Math.PI);
    if (shifting <= 0 && gear < s.gears.length - 1 && rpmIn(gear) > s.redline * 0.985) {
      gear++;
      shifting = 0.16;
      // Lifting to shift lets a turbo slow down; the bigger it is, the more it has to win back.
      spool *= 1 - Math.min(0.55, engine.lag * 0.5);
    }
    if (engine.lag > 0) spool += (1 - spool) * (1 - Math.exp((-dt * 2.3) / engine.lag));
    let thrust = 0;
    if (shifting > 0) shifting -= dt;
    else {
      const rpm = Math.max(gear === 0 ? launchRpm : s.idle, rpmIn(gear));
      if (rpm <= s.redline * 1.02) {
        thrust = (engine.torqueAt(rpm, spool) * (s.gears[gear] ?? 1) * s.finalDrive * driveline) / s.wheelFt;
      }
      thrust = Math.min(thrust, tractionG * weight);
    }
    const mph = v / 1.46667;
    const accel = (thrust - 0.00256 * cdaFt2 * mph * mph - 0.012 * weight * Math.min(1, v)) / massSlug;
    const next = Math.max(0, v + accel * dt);
    if (next >= 88) return t + (dt * (88 - v)) / (next - v);
    v = next;
  }
  return 60;
}

type CarNumbers = Omit<CarPhysicsReport, "causeNotes">;
interface Solved {
  report: CarNumbers;
  setup: Setup;
  /** Share of first-gear push the drive tyres can actually put down (1 = all of it). */
  pushUsed: number;
}

function solveCar(pack: ModdableItemPack, s: CleanSpecs, parts: CarParts, stock: CarParts, tuning: Record<string, number> | undefined, wet: boolean): Solved {
  const setup = readSetup(pack, tuning, parts);
  const stockSetup = readSetup(pack, undefined, stock);
  const engine = solveEngine(s, parts, stock, setup, stockSetup);

  // Weight, and where on the car it sits (1 = over the nose).
  const driveNose = s.drivetrain === "FWD" ? 0.95 : 0.1;
  const deltas: [number, number, string][] = [
    [massDelta(pack, "induction", parts.induction, stock.induction, INDUCTIONS, MASS.induction), 0.98, "induction"],
    [massDelta(pack, "brakes", parts.brakes, stock.brakes, BRAKES, MASS.brakes), 0.55, "brakes"],
    [massDelta(pack, "tires", parts.tires, stock.tires, TIRES, MASS.tires), 0.5, "tires"],
    [massDelta(pack, "suspension", parts.suspension, stock.suspension, SUSPENSIONS, MASS.suspension), 0.5, "suspension"],
    [massDelta(pack, "differential", parts.differential, stock.differential, DIFFS, MASS.differential), driveNose, "differential"],
    [massDelta(pack, "cooling", parts.cooling, stock.cooling, COOLINGS, MASS.cooling), 1, "cooling"],
    [massDelta(pack, "exhaust", parts.exhaust, stock.exhaust, EXHAUSTS, MASS.exhaust), 0.35, "exhaust"],
    [massDelta(pack, "aero", parts.aero, stock.aero, AEROS, MASS.aero), 0.45, "aero"],
  ];
  let weight = s.weight;
  let noseLb = s.weight * s.front;
  for (const [lb, share, slotId] of deltas) {
    const kind = parts[slotId as keyof CarParts];
    const cardShare = slotOptions(pack, slotId).find((o) => matchKind(o, [kind]) === kind)?.frontMassShare;
    weight += lb;
    noseLb += lb * safeNum(cardShare, share, 0, 1);
  }
  weight = Math.max(800, weight);
  const front = safeNum(noseLb / weight, s.front, 0.2, 0.8);

  const unsprung = Math.max(
    20,
    s.unsprung +
      unsprungDelta(pack, "brakes", parts.brakes, stock.brakes, BRAKES, UNSPRUNG_BRAKES) +
      unsprungDelta(pack, "tires", parts.tires, stock.tires, TIRES, UNSPRUNG_TIRES) +
      unsprungDelta(pack, "suspension", parts.suspension, stock.suspension, SUSPENSIONS, UNSPRUNG_SUSPENSION),
  );

  const springRate = parts.suspension === "coilovers" ? 0.9 + 1.4 * setup.stiffness : parts.suspension === "sport-springs" ? 1.3 : 1;
  const cg = Math.max(8, s.cg + setup.heightIn * 0.85);

  // Tyres: leaning the wheel in helps a leaning car in a corner, and shrinks the footprint in a straight line.
  const lean = setup.leanDeg;
  const tire = TIRE[parts.tires];
  const grip = tire.grip * (wet ? tire.wetKeep : 1);
  const footprint = 1 - 0.008 * Math.abs(lean) - 0.0045 * lean * lean;
  const cornerLean = 1 + 0.055 * (1 - ((lean - 2.4) / 2.4) ** 2);

  const rollDegPerG = (4.6 * (cg / 20) * (weight / 3400)) / springRate ** 0.75;
  const downforce = parts.aero === "track-aero" ? 0.07 * (wet ? 0.7 : 1) : 0;
  const cornerG =
    grip * cornerLean * DIFF_CORNER[parts.differential] * (1 - 0.012 * rollDegPerG) * (1 - 0.3 * Math.abs(front - 0.5)) * (3400 / weight) ** 0.12 * (1 - (0.03 * unsprung) / 100) +
    downforce;

  // Launch: the car leans back, moving weight to the rear tyres. Good if they drive, bad if the fronts do.
  const drive = grip * 1.4 * footprint * DIFF_GRIP[parts.differential];
  const transferPerG = (cg / s.wheelbase) * (1.08 - 0.08 * springRate);
  let tractionG: number;
  if (s.drivetrain === "RWD") tractionG = (drive * (1 - front)) / Math.max(0.35, 1 - drive * transferPerG);
  else if (s.drivetrain === "FWD") tractionG = (drive * front) / (1 + drive * transferPerG);
  else tractionG = drive * 0.96;
  const firstGearG =
    (engine.torqueAt(Math.max(s.redline * 0.42, Math.min(engine.peakTqRpm, s.redline * 0.7)), 1) * (s.gears[0] ?? 3.5) * s.finalDrive * 0.86) /
    s.wheelFt / weight;
  const launchG = Math.min(tractionG, firstGearG);
  const shiftPct = launchG * transferPerG * 100;

  const stops = solveBrakes(parts.brakes, grip * 1.13 * footprint, weight);
  const bump = solveBump(s, parts, setup, weight, unsprung, springRate);
  const cda = s.cdaFt2 * (parts.aero === stock.aero ? 1 : parts.aero === "track-aero" ? 1.13 : 1 / 1.13);

  return {
    setup,
    pushUsed: launchG / Math.max(0.01, firstGearG),
    report: {
      kind: "car",
      peakHp: tidy(engine.peakHp),
      peakHpRpm: tidy(engine.peakHpRpm),
      peakTorqueLbFt: tidy(engine.peakTq),
      peakTorqueRpm: tidy(engine.peakTqRpm),
      totalWeightLb: tidy(weight),
      frontWeightPct: tidy(front * 100, 2),
      unsprungCornerLb: tidy(unsprung, 1),
      spoolLagSec: tidy(engine.lag, 2),
      boostThresholdRpm: tidy(engine.threshold),
      peakBoostPsi: tidy(engine.peakBoost, 1),
      parasiticLossHp: tidy(engine.beltHp, 1),
      zeroToSixtySec: tidy(solveLaunch(s, engine, weight, tractionG, cda), 2),
      sixtyToZeroColdFt: stops[0]?.distanceFt ?? 0,
      sixtyToZeroHotFt: stops[7]?.distanceFt ?? 0,
      bumpSettleMs: tidy(bump.settleMs),
      rollDegPerG: tidy(rollDegPerG, 2),
      peakCornerG: tidy(Math.max(0.1, cornerG), 3),
      rideHeightDeltaIn: tidy(setup.heightIn, 2),
      camberDeg: tidy(setup.camberShown, 2),
      launchSquatDeg: tidy((launchG * 2.6 * (cg / 20)) / springRate, 2),
      // Signed by what it does to the DRIVEN tyres: + presses them down (RWD), − lifts weight off them (FWD).
      frontAxleLoadShiftPct: tidy(s.drivetrain === "RWD" ? shiftPct : s.drivetrain === "FWD" ? -shiftPct : 0, 2),
      heatPullRetentionPct: engine.heat[5]?.retainedPct ?? 100,
      turboGlowTempF: tidy(engine.glowF),
      brakePeakTempF: Math.max(...stops.map((p) => p.rotorTempF)),
      dynoCurve: engine.dyno,
      heatPulls: engine.heat,
      brakeStops: stops,
      bumpResponse: bump.curve,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Plain-English explanations                                          */
/* ------------------------------------------------------------------ */

export const heavierLighter = (delta: number, digits = 0) =>
  `${tidy(Math.abs(delta), digits)} lb ${delta >= 0 ? "heavier" : "lighter"}`;

export const moreLess = (delta: number, unit: string, digits = 0) =>
  `${tidy(Math.abs(delta), digits)} ${unit} ${delta >= 0 ? "more" : "less"}`;

type Sentiment = CauseEffectNote["sentiment"];

function explainCar(s: CleanSpecs, parts: CarParts, stock: CarParts, now: Solved, without: (slot: keyof CarParts) => CarNumbers, wet: boolean): CauseEffectNote[] {
  const notes: CauseEffectNote[] = [];
  const r = now.report;
  const add = (id: string, slotId: string, sentiment: Sentiment, headline: string, plainWhy: string) =>
    notes.push({ id, slotId, sentiment, headline, plainWhy });
  // Each part is judged against this same build with only that one part put back to stock.
  const changed = (slot: keyof CarParts) => parts[slot] !== stock[slot];

  if (changed("induction")) {
    const b = without("induction");
    const hp = `${moreLess(r.peakHp - b.peakHp, "hp")} at its strongest point than with the original setup.`;
    switch (parts.induction) {
      case "na":
        add("induction", "induction", "tradeoff", "No waiting, but no extra air either", `The engine breathes on its own, so your foot and the power are directly connected. ${hp}`);
        break;
      case "small-single-turbo":
        add("induction", "induction", "gain", "Wakes up early, runs out of puff late", `A small fan spins up quickly, so the shove arrives by about ${r.boostThresholdRpm} rpm. Near the top of the revs it is too small to move enough air. ${hp}`);
        break;
      case "big-single-turbo":
        add("induction", "induction", "gain", "Waits, then hits hard", `A big heavy fan takes about ${r.spoolLagSec} seconds to spin up and needs roughly ${r.boostThresholdRpm} rpm. After that it keeps pulling all the way up. ${hp}`);
        break;
      case "twin-turbo":
        add("induction", "induction", "gain", "Two medium fans share the work", `Each one is light enough to spin up in about ${r.spoolLagSec} seconds, so the push is wide instead of peaky. The extra pipes and second turbo sit in the nose. ${hp}`);
        break;
      case "supercharger":
        add("induction", "induction", "gain", "Instant push from the bottom", `A belt from the engine drives the air pump, so there is nothing to wait for. ${hp}`);
        break;
    }
  }
  if (changed("induction") && now.pushUsed < 0.6) {
    add("spare-power", "tires", "neutral", "The tyres are the limit off the line, not the engine", `In first gear the drive tyres can only use about ${tidy(now.pushUsed * 100)}% of this engine's push; the rest becomes wheelspin. Stickier tyres or a limited-slip differential will help a standing start more than extra boost.`);
  }
  if (parts.induction === "supercharger") {
    add("belt-cost", "induction", "tradeoff", `The belt eats ${tidy(r.parasiticLossHp)} hp to do its job`, "Turning the air pump takes engine power, and it takes more the faster it spins. The power you see is what is left after paying for it.");
  }
  if (Math.abs(r.frontWeightPct - s.front * 100) >= 0.3) {
    const heavier = r.frontWeightPct > s.front * 100;
    add("nose-weight", changed("induction") ? "induction" : changed("cooling") ? "cooling" : "exhaust", heavier ? "tradeoff" : "gain", heavier ? "The nose got heavier" : "The nose got lighter",
      `The front tyres now carry ${tidy(r.frontWeightPct, 1)}% of the car, from ${tidy(s.front * 100, 1)}%. ${heavier ? "They have more to turn, so the car is a little slower to change direction." : "They have less to turn, so the car changes direction more willingly."}`);
  }

  if (changed("cooling")) {
    const b = without("cooling");
    add("cooling", "cooling", parts.cooling === "stock" ? "tradeoff" : "gain", parts.cooling === "stock" ? "Less cooling, more fade" : "Run six feels more like run one",
      `Cool air is packed tighter, so it burns harder. After six hard runs in a row this build keeps ${r.heatPullRetentionPct}% of its power; with the original cooler it keeps ${b.heatPullRetentionPct}%.${r.spoolLagSec > b.spoolLagSec ? " The bigger cooler holds more air, so boost takes a hair longer to fill it." : ""}`);
  }
  if (r.heatPullRetentionPct < 90) {
    add("heat-soak", "cooling", "warning", `Down to ${r.heatPullRetentionPct}% power by the sixth run`,
      `Squeezing air heats it. The cooler never gets a rest, so intake air climbs to ${r.heatPulls[5]?.iatF ?? AMBIENT_F}°F and the engine backs off to protect itself. A bigger cooler fixes this.`);
  }

  if (changed("exhaust")) {
    const b = without("exhaust");
    const turbo = r.boostThresholdRpm > 0;
    add("exhaust", "exhaust", parts.exhaust === "stock" ? "tradeoff" : "gain", parts.exhaust === "stock" ? "Quieter, but the engine has to push harder" : "The engine can breathe out",
      `Burnt gas leaves more ${parts.exhaust === "stock" ? "slowly" : "easily"}, which matters most at high revs: ${moreLess(r.peakHp - b.peakHp, "hp")}.${turbo ? ` The turbo is fed by that gas, so it now wakes up at ${r.boostThresholdRpm} rpm instead of ${b.boostThresholdRpm}.` : ""} The car is also ${heavierLighter(r.totalWeightLb - b.totalWeightLb)}.`);
  }

  if (changed("brakes")) {
    const b = without("brakes");
    const cold = r.sixtyToZeroColdFt - b.sixtyToZeroColdFt;
    const hot = r.sixtyToZeroHotFt - b.sixtyToZeroHotFt;
    const line = `First stop: ${tidy(r.sixtyToZeroColdFt)} ft (was ${tidy(b.sixtyToZeroColdFt)}). Eighth hard stop: ${tidy(r.sixtyToZeroHotFt)} ft (was ${tidy(b.sixtyToZeroHotFt)}).`;
    add("brakes", "brakes", hot <= 0 ? "gain" : "tradeoff", hot <= 0 ? "Still stops when everything is hot" : "Gives up sooner when hot", line);
    if (cold > 1) {
      add("brakes-cold", "brakes", "warning", "The first cold stop is longer", `These discs need heat before they grab. Until they warm up you need about ${tidy(cold)} ft more road.`);
    }
    const wheel = r.unsprungCornerLb - b.unsprungCornerLb;
    if (Math.abs(wheel) >= 1) {
      add("wheel-weight", "brakes", wheel < 0 ? "gain" : "tradeoff", wheel < 0 ? "Lighter wheels calm down faster after a bump" : "Heavier wheels take longer to calm down",
        `The shocks have to control ${heavierLighter(wheel, 1)} parts at each corner. After a 3-inch bump the car settles in ${r.bumpSettleMs} ms instead of ${b.bumpSettleMs}. No stat bar shows this, but you feel it on every rough road.`);
    }
  }

  if (changed("tires")) {
    const b = without("tires");
    const better = r.peakCornerG >= b.peakCornerG;
    add("tires", "tires", better ? "gain" : "tradeoff", better ? "More grip for everything" : "Less grip for everything",
      `Turning, stopping and launching all go through four small patches of rubber. Cornering goes from ${tidy(b.peakCornerG, 2)} to ${tidy(r.peakCornerG, 2)} g, and the first stop from ${tidy(b.sixtyToZeroColdFt)} to ${tidy(r.sixtyToZeroColdFt)} ft${wet ? " on this wet road" : ""}.`);
  }
  if (wet && parts.tires === "semi-slick") {
    add("wet-slicks", "tires", "warning", "Wrong tyre for rain", "This tyre has very few grooves, so water has nowhere to go and the rubber starts to float. A normal road tyre grips better here.");
  }

  if (changed("suspension")) {
    const b = without("suspension");
    add("suspension", "suspension", r.rollDegPerG <= b.rollDegPerG ? "gain" : "tradeoff", r.rollDegPerG <= b.rollDegPerG ? "The body leans less" : "The body leans more",
      `In a hard corner it leans ${tidy(r.rollDegPerG, 1)}° per g, from ${tidy(b.rollDegPerG, 1)}°, so the tyres stay flatter on the road. A 3-inch bump settles in ${r.bumpSettleMs} ms (was ${b.bumpSettleMs}).`);
  }
  if (r.rideHeightDeltaIn < -1.6) {
    add("too-low", "suspension", "warning", "So low it runs out of travel", "The wheels need room to move up. At this height they hit the rubber stops, and the car skips and bounces on rough roads instead of soaking them up.");
  }
  const lean = now.setup.leanDeg;
  if (lean > 1) {
    add("camber", "suspension", lean > 3.4 ? "warning" : "tradeoff", lean > 3.4 ? "The wheels lean in too far" : "Wheels lean in for corners",
      `The tops tilt inward ${tidy(lean, 1)}°. When the car leans in a corner that puts the tyre flat on the road, but in a straight line it stands on its inside edge, so launching and braking grip drop a little.${lean > 3.4 ? " Past about 2.4° the corners stop improving too." : ""}`);
  } else if (lean < 0) {
    add("camber", "suspension", "warning", "The wheels lean outward", "The car rolls onto the outer edge of its tyres in a corner, so you lose grip. Lean the tops inward instead.");
  }
  if (now.setup.ignoredKnobs) {
    add("needs-coilovers", "suspension", "neutral", "Some sliders need adjustable suspension", "The parts fitted now cannot move that far. Fit coilovers (adjustable spring-and-shock units) to use the full height, stiffness and wheel-lean range.");
  }

  if (changed("differential")) {
    const b = without("differential");
    const text: Record<DiffKind, [Sentiment, string, string]> = {
      open: ["tradeoff", "Power escapes through the slipping wheel", "This gearbox part always feeds the wheel that is easiest to turn, which is the one with no grip."],
      "helical-lsd": ["gain", "Both drive wheels pull together", "Gears inside send more push to the wheel that still has grip, so one spinning wheel no longer wastes it all. It stays smooth and quiet."],
      "clutch-2way-lsd": ["gain", "Drive wheels nearly locked together", "Clutch plates tie the two wheels together both on and off the gas. You get the strongest drive out of a corner, but the car resists turning at low speed."],
    };
    const [mood, headline, why] = text[parts.differential];
    add("differential", "differential", mood, headline, `${why} About ${tidy(DIFF_GRIP[parts.differential] * 100)}% of the grip is usable on uneven road, from ${tidy(DIFF_GRIP[stock.differential] * 100)}%. 0–60: ${r.zeroToSixtySec} s (was ${b.zeroToSixtySec}).`);
  }

  if (changed("aero")) {
    const b = without("aero");
    const on = parts.aero === "track-aero";
    add("aero", "aero", on ? "gain" : "tradeoff", on ? "Air pushes the car into the road" : "Less air pressing down", `Fast-corner grip goes from ${tidy(b.peakCornerG, 2)} to ${tidy(r.peakCornerG, 2)} g. The wing ${on ? "also catches air, so it costs some speed on long straights" : "is gone, so the car slips through the air more easily"}.`);
  }

  if (s.drivetrain === "RWD") {
    add("launch", "differential", "neutral", "Leaning back helps this car launch", `The rear wheels do the driving. When you floor it, about ${tidy(r.frontAxleLoadShiftPct, 1)}% of the car's weight moves onto them and presses them into the road.`);
  } else if (s.drivetrain === "FWD") {
    add("launch", "differential", "tradeoff", "Leaning back hurts this car's launch", `The front wheels do the driving. When you floor it, about ${tidy(-r.frontAxleLoadShiftPct, 1)}% of the car's weight moves off them, so they spin more easily. Stiffer springs, sticky tyres and a limited-slip differential all help.`);
  } else {
    add("launch", "differential", "neutral", "All four wheels share the launch", "Weight moves to the back, but every wheel drives, so none of the grip is wasted.");
  }
  if (r.peakHp > s.hp * 1.75) {
    add("engine-strength", "induction", "warning", "A lot more than the engine was built for", `This is ${tidy(r.peakHp / s.hp, 1)} times the original power. A real engine would need stronger internal parts and more fuel to survive it.`);
  }
  return notes;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/** The untouched build for any pack (car or boat): every slot on its default part, every slider at its default. */
export function getDefaultSelections(pack: ModdableItemPack): BuildSelections {
  const slots: Record<string, string> = {};
  const tuning: Record<string, number> = {};
  for (const slot of pack?.slots ?? []) {
    if (!slot) continue;
    const known = slot.options?.some((o) => o?.id === slot.defaultOptionId);
    const id = known ? slot.defaultOptionId : (slot.options?.[0]?.id ?? slot.defaultOptionId);
    if (id) slots[slot.id] = id;
    for (const knob of slot.knobs ?? []) tuning[knob.id] = tidy(knobValue(knob, undefined, knob.id) ?? 0, 4);
  }
  return { slots, tuning };
}

export function evaluateCarBuild(pack: ModdableItemPack, selections: BuildSelections, wetSurface = false): CarPhysicsReport {
  const specs = cleanSpecs(pack);
  const stock = stockParts(pack);
  const parts = resolveParts(pack, selections, stock);
  const tuning = selections?.tuning;
  const wet = wetSurface === true;
  const now = solveCar(pack, specs, parts, stock, tuning, wet);
  const without = (slot: keyof CarParts) => solveCar(pack, specs, { ...parts, [slot]: stock[slot] }, stock, tuning, wet).report;
  return { ...now.report, causeNotes: explainCar(specs, parts, stock, now, without, wet) };
}
