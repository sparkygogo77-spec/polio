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
  BoatBaseSpecs,
  BoatBoostKind,
  BoatExhaustKind,
  BoatPropKind,
  BoatTrimKind,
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
  TopSpeedLimit,
  TuningKnobSpec,
  UnknownPart,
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

export const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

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

/* ------------------------------------------------------------------ */
/* Which part is fitted (shared with boatPhysics)                      */
/* ------------------------------------------------------------------ */

/** Every part id the car solver understands, per slot. */
export const CAR_PART_KINDS = {
  induction: ["na", "small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"] as const satisfies readonly CarInductionKind[],
  brakes: ["stock-iron", "slotted-big-brake", "carbon-ceramic"] as const satisfies readonly BrakeKind[],
  tires: ["street-all-season", "summer-hp", "semi-slick"] as const satisfies readonly TireKind[],
  suspension: ["stock", "sport-springs", "coilovers"] as const satisfies readonly SuspensionKind[],
  differential: ["open", "helical-lsd", "clutch-2way-lsd"] as const satisfies readonly DiffKind[],
  cooling: ["stock", "big-fmic-radiator"] as const satisfies readonly CoolingKind[],
  exhaust: ["stock", "high-flow-exhaust"] as const satisfies readonly ExhaustKind[],
  aero: ["stock", "track-aero"] as const satisfies readonly AeroKind[],
};

/** Every part id the boat solver understands, per slot. */
export const BOAT_PART_KINDS = {
  prop: ["pitch-17-holeshot", "pitch-19-balanced", "pitch-23-topspeed"] as const satisfies readonly BoatPropKind[],
  boost: ["na", "marine-supercharger", "marine-turbo"] as const satisfies readonly BoatBoostKind[],
  trim: ["fixed-hull", "hydraulic-trim-tabs"] as const satisfies readonly BoatTrimKind[],
  exhaust: ["wet-stock", "thru-hull-cooled"] as const satisfies readonly BoatExhaustKind[],
};

/** A fitted part: what it behaves like, and the pack's own card for it (its weight). */
export interface FittedPart<K extends string = string> {
  kind: K;
  card?: ModOption;
}

/** Exact match only: a guess from part of a name turns "signature-turbo" into "na". */
function kindOf<K extends string>(option: ModOption | undefined, slotId: string, kinds: readonly K[]): K | undefined {
  if (!option) return undefined;
  if (option.kind !== undefined) return kinds.find((k) => k === option.kind);
  for (const text of [option.id, option.visualVariant]) {
    const exact = kinds.find((k) => k === text || `${slotId}-${k}` === text);
    if (exact) return exact;
  }
  return undefined;
}

function slotOptions(pack: ModdableItemPack, slotId: string): readonly ModOption[] {
  return pack?.slots?.find((s) => s?.id === slotId)?.options ?? [];
}

/** The part the item left the factory with. `specs.stock…` decides; the slot's default only fills in when that is missing. */
export function stockPart<K extends string>(pack: ModdableItemPack, slotId: string, specValue: unknown, kinds: readonly K[], fallback: K): FittedPart<K> {
  const options = slotOptions(pack, slotId);
  const defaultId = pack?.slots?.find((s) => s?.id === slotId)?.defaultOptionId;
  const defaultCard = options.find((o) => o?.id === defaultId);
  const defaultKind = kindOf(defaultCard, slotId, kinds);
  const kind = kinds.find((k) => k === specValue) ?? defaultKind ?? fallback;
  return { kind, card: defaultKind === kind ? defaultCard : options.find((o) => kindOf(o, slotId, kinds) === kind) };
}

/** The selected part. Nothing selected means stock; an id nobody knows also solves as stock but is added to `unknown`. */
export function selectedPart<K extends string>(
  pack: ModdableItemPack,
  slotId: string,
  raw: unknown,
  kinds: readonly K[],
  stock: FittedPart<K>,
  unknown: UnknownPart[],
): FittedPart<K> {
  if (typeof raw !== "string" || raw === "") return stock;
  const options = slotOptions(pack, slotId);
  const card = options.find((o) => o?.id === raw);
  const kind = card ? kindOf(card, slotId, kinds) : kinds.find((k) => k === raw);
  if (!kind) {
    unknown.push({ slotId, partId: raw });
    return stock;
  }
  if (card) return { kind, card };
  return kind === stock.kind ? stock : { kind, card: options.find((o) => kindOf(o, slotId, kinds) === kind) };
}

/** Selections for slots that neither the solver nor the pack has. */
export function strayParts(pack: ModdableItemPack, selections: BuildSelections, kinds: object): UnknownPart[] {
  return Object.entries(selections?.slots ?? {})
    .filter(([slotId, id]) => typeof id === "string" && id !== "" && !Object.hasOwn(kinds, slotId) && !pack?.slots?.some((s) => s?.id === slotId))
    .map(([slotId, partId]) => ({ slotId, partId }));
}

export function unknownPartNotes(unknown: readonly UnknownPart[]): CauseEffectNote[] {
  return unknown.map(({ slotId, partId }) => ({
    id: `unknown-${slotId}`,
    slotId,
    sentiment: "warning",
    headline: "The workshop does not know this part",
    plainWhy: `Nothing here describes how "${partId}" behaves, so these numbers are for the original part.`,
  }));
}

/** For swapping to another version of the part already fitted: only the weight can differ. */
export function sameKindNote(slotId: string, weightDeltaLb: number): CauseEffectNote {
  const same = Math.abs(weightDeltaLb) < 0.5;
  return {
    id: slotId,
    slotId,
    sentiment: same ? "neutral" : weightDeltaLb < 0 ? "gain" : "tradeoff",
    headline: same ? "Works the same as the original" : `Same kind of part, ${heavierLighter(weightDeltaLb)}`,
    plainWhy: `It does the job in the same way as the original part. ${same ? "It weighs the same too, so the numbers do not move." : "Only the weight changes, and everything the engine, tyres and brakes do depends a little on weight."}`,
  };
}

/** Weight of the fitted part minus the stock part: from their cards when the pack says, else our own estimate. */
export function massDelta<K extends string>(part: FittedPart<K>, stock: FittedPart<K>, estimate: Record<K, number>): number {
  if (part.card === stock.card && part.kind === stock.kind) return 0;
  const chosen = part.card?.massDeltaLb;
  const value = Number.isFinite(chosen) ? (chosen as number) - safeNum(stock.card?.massDeltaLb, 0, -500, 500) : estimate[part.kind] - estimate[stock.kind];
  return safeNum(value, 0, -500, 500);
}

/* ------------------------------------------------------------------ */
/* Part data                                                           */
/* ------------------------------------------------------------------ */

const { induction: INDUCTIONS, brakes: BRAKES } = CAR_PART_KINDS;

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

/** Believable range for each boat number (used by boatPhysics and validatePack). */
export const BOAT_RANGE = {
  length: [8, 60],
  weight: [400, 40000],
  hp: [10, 3000],
  deadrise: [0, 30],
  redline: [1500, 12000],
  gear: [0.8, 4],
  slip: [0, 0.5],
} as const;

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
  /** Infinity when the car has no limiter. */
  limiterMph: number;
  /** Published factory boost, when the pack gives one. */
  boostPsi: number | undefined;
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
type CarSlot = keyof CarParts;

interface CarFit {
  parts: CarParts;
  cards: Partial<Record<CarSlot, ModOption>>;
}

/** Believable range for each car number. Outside it the solver falls back or clamps, and validatePack says so. */
const CAR_RANGE = {
  weight: [1000, 12000],
  front: [25, 75],
  wheelbase: [60, 200],
  cg: [10, 45],
  hp: [20, 3000],
  tq: [20, 3000],
  redline: [2500, 12000],
  unsprung: [30, 250],
  cda: [0.2, 40],
  finalDrive: [1.5, 8],
  gear: [0.2, 8],
  boostPsi: [1, 60],
  limiter: [20, 400],
} as const;

function cleanSpecs(pack: ModdableItemPack): CleanSpecs {
  const s = (pack?.specs ?? {}) as Partial<CarBaseSpecs>;
  const redline = safeSpec(s.redlineRpm, 6500, ...CAR_RANGE.redline);
  const idle = safeSpec(s.idleRpm, 750, 400, redline * 0.4);
  const hpRpm = safeSpec(s.baseHpRpm, redline * 0.92, idle + 800, redline);
  const cda = safeSpec(s.dragCdA, 0.68, ...CAR_RANGE.cda);
  const gears = (Array.isArray(s.gearRatios) ? s.gearRatios : []).filter((g) => Number.isFinite(g) && g > CAR_RANGE.gear[0] && g < CAR_RANGE.gear[1]);
  return {
    drivetrain: s.drivetrain === "FWD" || s.drivetrain === "AWD" ? s.drivetrain : "RWD",
    weight: safeSpec(s.curbWeightLb?.value, 3300, ...CAR_RANGE.weight),
    front: safeSpec(s.frontWeightPct?.value, 52, ...CAR_RANGE.front) / 100,
    wheelbase: safeSpec(s.wheelbaseIn?.value, 106, ...CAR_RANGE.wheelbase),
    cg: safeSpec(s.cgHeightIn?.value, 20, ...CAR_RANGE.cg),
    hp: safeSpec(s.baseHp?.value, 300, ...CAR_RANGE.hp),
    hpRpm,
    tq: safeSpec(s.baseTorqueLbFt?.value, 290, ...CAR_RANGE.tq),
    tqRpm: safeSpec(s.baseTorqueRpm, hpRpm * 0.7, idle + 200, hpRpm - 200),
    redline,
    idle,
    unsprung: safeSpec(s.cornerUnsprungLb, 95, ...CAR_RANGE.unsprung),
    // Packs may give drag area in m² (around 0.7) or ft² (around 7).
    cdaFt2: cda < 2.5 ? cda * 10.764 : cda,
    gears: gears.length ? [...gears].sort((a, b) => b - a) : [3.6, 2.2, 1.5, 1.15, 0.9, 0.72],
    finalDrive: safeSpec(s.finalDrive, 3.5, ...CAR_RANGE.finalDrive),
    wheelFt: safeSpec(pack?.rig?.wheelRadiusM, 0.33, 0.2, 0.6) * 3.2808,
    limiterMph: isPositive(s.speedLimiterMph) ? safeNum(s.speedLimiterMph, 155, ...CAR_RANGE.limiter) : Infinity,
    boostPsi: isPositive(s.stockBoostPsi) ? safeNum(s.stockBoostPsi, 10, ...CAR_RANGE.boostPsi) : undefined,
  };
}

/** Where each slot's factory part is written in the specs, and what to assume when it is not. */
const CAR_STOCK = {
  induction: ["stockInduction", "na"],
  brakes: ["stockBrakes", "stock-iron"],
  tires: ["stockTires", "street-all-season"],
  suspension: ["stockSuspension", "stock"],
  differential: ["stockDiff", "open"],
  cooling: ["stockCooling", "stock"],
  exhaust: ["stockExhaust", "stock"],
  aero: ["stockAero", "stock"],
} as const satisfies { [S in CarSlot]: readonly [keyof CarBaseSpecs, CarParts[S]] };

const BOAT_STOCK = {
  prop: ["stockProp", "pitch-19-balanced"],
  boost: ["stockBoost", "na"],
  trim: ["stockTrim", "fixed-hull"],
  exhaust: ["stockExhaust", "wet-stock"],
} as const satisfies { [S in keyof typeof BOAT_PART_KINDS]: readonly [keyof BoatBaseSpecs, (typeof BOAT_PART_KINDS)[S][number]] };

const CAR_SLOTS = Object.keys(CAR_STOCK) as CarSlot[];

interface SlotRule {
  kinds: readonly string[];
  /** Name of the specs field holding the factory part. */
  field: string;
  specValue: unknown;
  fallback: string;
}

/** How the solver reads one slot of this pack; undefined for slots it does not simulate. */
function slotRule(pack: ModdableItemPack, slotId: string): SlotRule | undefined {
  const boat = pack?.specs?.kind === "boat";
  const kinds = (boat ? BOAT_PART_KINDS : CAR_PART_KINDS) as Record<string, readonly string[]>;
  const stock = (boat ? BOAT_STOCK : CAR_STOCK) as Record<string, readonly [string, string]>;
  const known = kinds[slotId];
  const row = Object.hasOwn(stock, slotId) ? stock[slotId] : undefined;
  if (!known || !row) return undefined;
  const [field, fallback] = row;
  return { kinds: known, field, fallback, specValue: (pack?.specs as unknown as Record<string, unknown> | undefined)?.[field] };
}

function toFit(fitted: Record<CarSlot, FittedPart>): CarFit {
  const each = <T>(pick: (p: FittedPart) => T) => Object.fromEntries(CAR_SLOTS.map((slot) => [slot, pick(fitted[slot])]));
  // Safe: every kind came out of that slot's own list in CAR_PART_KINDS.
  return { parts: each((p) => p.kind) as unknown as CarParts, cards: each((p) => p.card) };
}

const fittedPart = <S extends CarSlot>(fit: CarFit, slot: S): FittedPart<CarParts[S]> => ({ kind: fit.parts[slot], card: fit.cards[slot] });

function fitCar(pack: ModdableItemPack, selections: BuildSelections, unknown: UnknownPart[]): { fit: CarFit; stock: CarFit } {
  const specs = (pack?.specs ?? {}) as Partial<CarBaseSpecs>;
  const stock = {} as Record<CarSlot, FittedPart>;
  const fit = {} as Record<CarSlot, FittedPart>;
  for (const slot of CAR_SLOTS) {
    const kinds: readonly string[] = CAR_PART_KINDS[slot];
    const [field, fallback] = CAR_STOCK[slot];
    stock[slot] = stockPart<string>(pack, slot, specs[field], kinds, fallback);
    fit[slot] = selectedPart(pack, slot, selections?.slots?.[slot], kinds, stock[slot], unknown);
  }
  return { fit: toFit(fit), stock: toFit(stock) };
}

export function findKnob(pack: ModdableItemPack, id: string): TuningKnobSpec | undefined {
  for (const slot of pack?.slots ?? []) {
    const knob = slot?.knobs?.find((k) => k?.id === id);
    if (knob) return knob;
  }
  return undefined;
}

/** The knob's value, clamped to its own range; undefined when neither the build nor the pack has one. */
export function knobValue(knob: TuningKnobSpec | undefined, tuning: Record<string, number> | undefined, id: string): number | undefined {
  const raw = tuning?.[id];
  const typed = typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
  if (!knob) return typed;
  const lo = safeNum(knob.min, -1e4, -1e4, 1e4);
  return safeNum(typed, safeNum(knob.defaultValue, lo, -1e4, 1e4), lo, Math.max(lo, safeNum(knob.max, 1e4, -1e4, 1e4)));
}

/** psi in one unit of a pressure slider; 0 when the unit is not a pressure. */
function psiPerUnit(knob: TuningKnobSpec): number {
  const unit = String(knob.unit ?? "psi").toLowerCase();
  return unit.includes("psi") ? 1 : unit.includes("bar") ? 14.504 : unit.includes("kpa") ? 0.14504 : 0;
}

/** A boost slider that starts at zero or goes below it adds to the part's own pressure instead of stating it. */
const isBoostTrim = (knob: TuningKnobSpec) => knob.min < 0 || !(knob.defaultValue > 0);

/** The real pressure a slider's default stands for, on an item that is boosted from the factory. */
export function sliderStockPsi(knob: TuningKnobSpec | undefined): number | undefined {
  if (!knob || isBoostTrim(knob)) return undefined;
  const psi = (knobValue(knob, undefined, knob.id) ?? 0) * psiPerUnit(knob);
  return isPositive(psi) ? psi : undefined;
}

/** Boost the slider asks for, before the part's own limits. `partPsi` is what the fitted part runs when left alone. */
export function requestedPsi(knob: TuningKnobSpec | undefined, raw: number | undefined, partPsi: number, factoryBoosted: boolean): number {
  if (raw === undefined) return partPsi;
  if (!knob) return raw;
  const perUnit = psiPerUnit(knob);
  const trim = isBoostTrim(knob);
  const start = safeNum(knob.defaultValue, raw, -1e4, 1e4);
  if (perUnit > 0) {
    // With factory boost the slider reads real pressure. An engine that had none has no factory figure for the
    // slider to mean, so there it moves each add-on part up or down from its own pressure.
    return factoryBoosted && !trim ? raw * perUnit : partPsi + (raw - start) * perUnit;
  }
  if (trim) return partPsi * (1 + (raw - start) / 100);
  return partPsi * (raw / Math.max(0.01, start));
}

interface Setup {
  /** Boost in psi the fitted part really runs. */
  psi: number;
  /** What that part runs with the slider left alone. */
  partPsi: number;
  /** What the slider asked for, when the fitted part cannot do it. */
  psiRefused: number | undefined;
  /** The untouched car's boost. */
  stockPsi: number;
  heightIn: number;
  stiffness: number;
  /** Degrees the wheel tops lean inward (always positive = helpful direction). */
  leanDeg: number;
  /** Same angle in the sign the pack's slider uses, for the readout and the 3D wheels. */
  camberShown: number;
  ignoredKnobs: boolean;
}

function readSetup(pack: ModdableItemPack, s: CleanSpecs, tuning: Record<string, number> | undefined, parts: CarParts, stock: CarParts): Setup {
  const boostKnob = findKnob(pack, "boostTarget");
  const d = INDUCTION[parts.induction];
  const factoryBoosted = stock.induction !== "na";
  const stockPsi = factoryBoosted ? safeNum(s.boostPsi ?? sliderStockPsi(boostKnob), INDUCTION[stock.induction].psi, ...CAR_RANGE.boostPsi) : 0;
  const original = parts.induction === stock.induction;
  const partPsi = original ? stockPsi : d.psi;
  let psi = 0;
  let psiRefused: number | undefined;
  if (parts.induction !== "na") {
    const asked = safeNum(requestedPsi(boostKnob, knobValue(boostKnob, tuning, "boostTarget"), partPsi, factoryBoosted), partPsi, -1e4, 1e4);
    psi = original
      ? safeNum(asked, partPsi, Math.min(d.minPsi, stockPsi), Math.max(d.maxPsi, stockPsi * 1.5))
      : safeNum(asked, partPsi, d.minPsi, d.maxPsi);
    if (Math.abs(psi - asked) > 0.05) psiRefused = asked;
  }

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
    psi,
    partPsi,
    psiRefused,
    stockPsi,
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

/** Share of the engine's power that survives the gearbox and axles. */
const drivelineKeep = (s: CleanSpecs) => (s.drivetrain === "AWD" ? 0.82 : s.drivetrain === "FWD" ? 0.88 : 0.86);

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

function solveEngine(s: CleanSpecs, parts: CarParts, stock: CarParts, setup: Setup): EngineResult {
  const kind = parts.induction;
  const { psi, stockPsi } = setup;
  // Part data describes the turbo at its usual pressure; a factory unit's usual pressure is the car's own.
  const usualPsi = Math.max(1, setup.partPsi);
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

  const driveline = drivelineKeep(s);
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
      : d.lagSec * (0.9 + (0.1 * psi) / usualPsi) * (parts.exhaust === "stock" ? 1 : 0.9) + (parts.cooling === "stock" ? 0 : 0.04);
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
    glowF: d.glowF === 0 ? 0 : safeNum(d.glowF - 12 * (usualPsi - psi) - (parts.exhaust === "stock" ? 0 : 50), d.glowF, 1000, 1550),
    torqueAt,
  };
}

/* ------------------------------------------------------------------ */
/* Whole car                                                           */
/* ------------------------------------------------------------------ */

function unsprungDelta<K extends string>(part: FittedPart<K>, stock: FittedPart<K>, estimate: Record<K, number>): number {
  if (part.card === stock.card && part.kind === stock.kind) return 0;
  // Card values are per corner; anything too large to hang on one corner is a whole-car total.
  const perCorner = (v: number) => (Math.abs(v) > 20 ? v / 4 : v);
  const chosen = part.card?.unsprungDeltaLb;
  const value = Number.isFinite(chosen)
    ? perCorner(chosen as number) - perCorner(safeNum(stock.card?.unsprungDeltaLb, 0, -200, 200))
    : estimate[part.kind] - estimate[stock.kind];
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

const MPH = 1.46667;
const QUARTER_MILE_FT = 1320;

/** Air and rolling resistance in pounds at `v` feet per second. */
function roadDragLb(v: number, weight: number, cdaFt2: number): number {
  const mph = v / MPH;
  return 0.00256 * cdaFt2 * mph * mph + 0.012 * weight * Math.min(1, v);
}

const gearRpm = (s: CleanSpecs, v: number, gear: number) => ((v / s.wheelFt) * (s.gears[gear] ?? 1) * s.finalDrive * 60) / (2 * Math.PI);

/** Push at the road in one gear, before the tyres have their say. */
const gearThrust = (s: CleanSpecs, engine: EngineResult, gear: number, rpm: number, spool: number) =>
  (engine.torqueAt(rpm, spool) * (s.gears[gear] ?? 1) * s.finalDrive * drivelineKeep(s)) / s.wheelFt;

/** The fastest this car can go: speed up until no gear can beat the air any more, or every gear is out of revs. */
function solveTopSpeed(s: CleanSpecs, engine: EngineResult, weight: number, tractionG: number, cdaFt2: number): { mph: number; by: TopSpeedLimit } {
  const inRevs = (v: number) => s.gears.map((_, g) => g).filter((g) => gearRpm(s, v, g) <= s.redline);
  const wins = (v: number) =>
    inRevs(v).some((g) => Math.min(gearThrust(s, engine, g, Math.max(s.idle, gearRpm(s, v, g)), 1), tractionG * weight) >= roadDragLb(v, weight, cdaFt2));
  const limit = Math.min(s.limiterMph, 400) * MPH;
  let lo = 0;
  let hi = limit;
  for (let v = 2; v < limit; v += 2) {
    if (wins(v)) lo = v;
    else {
      hi = v;
      break;
    }
  }
  if (hi === limit && wins(limit)) return { mph: limit / MPH, by: "speed-limiter" };
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (wins(mid)) lo = mid;
    else hi = mid;
  }
  return { mph: lo / MPH, by: inRevs(hi).length ? "air-drag" : "gearing" };
}

interface RunResult {
  sixtySec: number;
  quarterSec: number;
  quarterMph: number;
}

/** Drive a quarter mile from a stop: tyres, gears, air drag and turbo wait all argue at every instant. */
function solveLaunch(s: CleanSpecs, engine: EngineResult, weight: number, tractionG: number, cdaFt2: number): RunResult {
  const dt = 0.02;
  const massSlug = (weight / G_FT) * 1.06;
  const launchRpm = s.redline * 0.42;
  let sixtySec = 60;
  let quarter: { sec: number; mph: number } | undefined;
  let feet = 0;
  let v = 0;
  let gear = 0;
  let spool = engine.lag > 0 ? 0.3 : 1;
  let shifting = 0;
  for (let t = 0; t < 60; t += dt) {
    if (shifting <= 0 && gear < s.gears.length - 1 && gearRpm(s, v, gear) > s.redline * 0.985) {
      gear++;
      shifting = 0.16;
      // Lifting to shift lets a turbo slow down; the bigger it is, the more it has to win back.
      spool *= 1 - Math.min(0.55, engine.lag * 0.5);
    }
    if (engine.lag > 0) spool += (1 - spool) * (1 - Math.exp((-dt * 2.3) / engine.lag));
    let thrust = 0;
    if (shifting > 0) shifting -= dt;
    else {
      const rpm = Math.max(gear === 0 ? launchRpm : s.idle, gearRpm(s, v, gear));
      if (rpm <= s.redline * 1.02 && v < s.limiterMph * MPH) thrust = gearThrust(s, engine, gear, rpm, spool);
      thrust = Math.min(thrust, tractionG * weight);
    }
    const accel = (thrust - roadDragLb(v, weight, cdaFt2)) / massSlug;
    const next = Math.max(0, v + accel * dt);
    if (sixtySec === 60 && next >= 88) sixtySec = t + (dt * (88 - v)) / (next - v);
    const step = ((v + next) / 2) * dt;
    if (!quarter && feet + step >= QUARTER_MILE_FT) {
      const share = (QUARTER_MILE_FT - feet) / step;
      quarter = { sec: t + dt * share, mph: (v + (next - v) * share) / MPH };
    }
    feet += step;
    v = next;
    // A slow car crosses the line before it reaches 60, so wait for both.
    if (quarter && sixtySec < 60) break;
  }
  return { sixtySec, quarterSec: quarter?.sec ?? 60, quarterMph: quarter?.mph ?? v / MPH };
}

type CarNumbers = Omit<Required<CarPhysicsReport>, "causeNotes" | "unknownParts">;
interface Solved {
  report: CarNumbers;
  setup: Setup;
  /** Share of first-gear push the drive tyres can actually put down (1 = all of it). */
  pushUsed: number;
}

function solveCar(pack: ModdableItemPack, s: CleanSpecs, fit: CarFit, stockFit: CarFit, tuning: Record<string, number> | undefined, wet: boolean): Solved {
  const { parts } = fit;
  const stock = stockFit.parts;
  const setup = readSetup(pack, s, tuning, parts, stock);
  const engine = solveEngine(s, parts, stock, setup);

  // Weight, and where on the car it sits (1 = over the nose).
  const driveNose = s.drivetrain === "FWD" ? 0.95 : 0.1;
  const lb = <S extends CarSlot>(slot: S, estimate: Record<CarParts[S], number>) => massDelta(fittedPart(fit, slot), fittedPart(stockFit, slot), estimate);
  const deltas: [number, number, CarSlot][] = [
    [lb("induction", MASS.induction), 0.98, "induction"],
    [lb("brakes", MASS.brakes), 0.55, "brakes"],
    [lb("tires", MASS.tires), 0.5, "tires"],
    [lb("suspension", MASS.suspension), 0.5, "suspension"],
    [lb("differential", MASS.differential), driveNose, "differential"],
    [lb("cooling", MASS.cooling), 1, "cooling"],
    [lb("exhaust", MASS.exhaust), 0.35, "exhaust"],
    [lb("aero", MASS.aero), 0.45, "aero"],
  ];
  let weight = s.weight;
  let noseLb = s.weight * s.front;
  for (const [added, share, slot] of deltas) {
    weight += added;
    noseLb += added * safeNum(fit.cards[slot]?.frontMassShare, share, 0, 1);
  }
  weight = Math.max(800, weight);
  const front = safeNum(noseLb / weight, s.front, 0.2, 0.8);

  const unsprung = Math.max(
    20,
    s.unsprung +
      unsprungDelta(fittedPart(fit, "brakes"), fittedPart(stockFit, "brakes"), UNSPRUNG_BRAKES) +
      unsprungDelta(fittedPart(fit, "tires"), fittedPart(stockFit, "tires"), UNSPRUNG_TIRES) +
      unsprungDelta(fittedPart(fit, "suspension"), fittedPart(stockFit, "suspension"), UNSPRUNG_SUSPENSION),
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
  const run = solveLaunch(s, engine, weight, tractionG, cda);
  const top = solveTopSpeed(s, engine, weight, tractionG, cda);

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
      zeroToSixtySec: tidy(run.sixtySec, 2),
      quarterMileSec: tidy(run.quarterSec, 2),
      quarterMileMph: tidy(run.quarterMph, 1),
      topSpeedMph: tidy(top.mph, 1),
      topSpeedLimitedBy: top.by,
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

function explainCar(s: CleanSpecs, fit: CarFit, stockFit: CarFit, now: Solved, without: (slot: CarSlot) => CarNumbers, wet: boolean): CauseEffectNote[] {
  const { parts } = fit;
  const stock = stockFit.parts;
  const notes: CauseEffectNote[] = [];
  const r = now.report;
  const add = (id: string, slotId: string, sentiment: Sentiment, headline: string, plainWhy: string) =>
    notes.push({ id, slotId, sentiment, headline, plainWhy });
  // Each part is judged against this same build with only that one part put back to stock.
  const changed = (slot: CarSlot) => parts[slot] !== stock[slot];
  for (const slot of CAR_SLOTS) {
    if (!changed(slot) && fit.cards[slot] !== stockFit.cards[slot]) notes.push(sameKindNote(slot, r.totalWeightLb - without(slot).totalWeightLb));
  }
  const pace = (b: CarNumbers) =>
    `Quarter mile: ${r.quarterMileSec} s at ${tidy(r.quarterMileMph)} mph (was ${b.quarterMileSec} s at ${tidy(b.quarterMileMph)}). Top speed: ${tidy(r.topSpeedMph)} mph (was ${tidy(b.topSpeedMph)}).`;

  if (changed("induction")) {
    const b = without("induction");
    const hp = `${moreLess(r.peakHp - b.peakHp, "hp")} at its strongest point than with the original setup. ${pace(b)}`;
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
  if (now.setup.psiRefused !== undefined) {
    const high = now.setup.psiRefused > now.setup.psi;
    add("boost-limit", "induction", "neutral", `This part ${high ? "tops out" : "bottoms out"} at ${tidy(now.setup.psi, 1)} psi`, `The slider asks for ${tidy(now.setup.psiRefused, 1)} psi, which is ${high ? "more" : "less"} than the fitted air pump can run.`);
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
    add("aero", "aero", on ? "gain" : "tradeoff", on ? "Air pushes the car into the road" : "Less air pressing down", `Fast-corner grip goes from ${tidy(b.peakCornerG, 2)} to ${tidy(r.peakCornerG, 2)} g. The wing ${on ? "also catches air, so it costs some speed on long straights" : "is gone, so the car slips through the air more easily"}. ${pace(b)}`);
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

/**
 * The untouched build for any pack (car or boat): every slot on its factory part, every slider at its default.
 * `specs.stock…` decides what "factory" is. If a slot has no option for that part it is left out, which means stock.
 */
export function getDefaultSelections(pack: ModdableItemPack): BuildSelections {
  const slots: Record<string, string> = {};
  const tuning: Record<string, number> = {};
  for (const slot of pack?.slots ?? []) {
    if (!slot) continue;
    const card = slot.options?.find((o) => o?.id === slot.defaultOptionId) ?? slot.options?.[0];
    let id = card?.id ?? slot.defaultOptionId;
    const rule = slotRule(pack, slot.id);
    if (rule) {
      const stock = stockPart(pack, slot.id, rule.specValue, rule.kinds, rule.fallback).card;
      if (stock) id = stock.id;
      else if (kindOf(card, slot.id, rule.kinds)) id = "";
    }
    if (id) slots[slot.id] = id;
    for (const knob of slot.knobs ?? []) tuning[knob.id] = tidy(knobValue(knob, undefined, knob.id) ?? 0, 4);
  }
  return { slots, tuning };
}

export function evaluateCarBuild(pack: ModdableItemPack, selections: BuildSelections, wetSurface = false): CarPhysicsReport {
  const specs = cleanSpecs(pack);
  const unknownParts = strayParts(pack, selections, CAR_PART_KINDS);
  const { fit, stock } = fitCar(pack, selections, unknownParts);
  const tuning = selections?.tuning;
  const wet = wetSurface === true;
  const now = solveCar(pack, specs, fit, stock, tuning, wet);
  const without = (slot: CarSlot) =>
    solveCar(pack, specs, { parts: { ...fit.parts, [slot]: stock.parts[slot] }, cards: { ...fit.cards, [slot]: stock.cards[slot] } }, stock, tuning, wet).report;
  return { ...now.report, unknownParts, causeNotes: [...unknownPartNotes(unknownParts), ...explainCar(specs, fit, stock, now, without, wet)] };
}

/* ------------------------------------------------------------------ */
/* Pack checker                                                        */
/* ------------------------------------------------------------------ */

const CAR_SLIDERS = ["boostTarget", "rideHeightIn", "stiffness", "camberDeg"];
const BOAT_SLIDERS = ["boostTarget", "trimAngle"];

/** The usable entries of a list that may be missing or full of holes. */
const entries = <T extends object>(list: readonly T[] | undefined): T[] => (Array.isArray(list) ? (list as T[]).filter((x) => x && typeof x === "object") : []);

/**
 * Everything wrong with a vehicle pack, in plain English; an empty list means it is good. Never throws.
 * The solvers quietly fall back on bad data so the live screen keeps working, so run this in the pack's tests.
 */
export function validatePack(pack: ModdableItemPack | null | undefined): string[] {
  const problems: string[] = [];
  const say = (text: string) => void problems.push(text);
  if (!pack || typeof pack !== "object") return ["The pack is missing."];
  const specs = pack.specs as unknown as Record<string, unknown> | undefined;
  if (specs?.kind !== "car" && specs?.kind !== "boat") return ['specs.kind must be "car" or "boat".'];
  const boat = specs.kind === "boat";

  /** Reads a plain or sourced number and reports it when it is missing, not positive, or outside what the solver uses. */
  const check = (field: string, label: string, [lo, hi]: readonly [number, number], optional = false): number | undefined => {
    const held = specs[field];
    if (optional && held === undefined) return undefined;
    const v = held !== null && typeof held === "object" ? (held as { value?: unknown }).value : held;
    if (typeof v !== "number" || !Number.isFinite(v)) say(`${label} (${field}) is missing or is not a number.`);
    else if (v <= 0 && lo >= 0 && !(v === 0 && lo === 0)) say(`${label} (${field}) is ${v}; it must be more than zero.`);
    else if (v < lo || v > hi) say(`${label} (${field}) is ${v}; expected ${lo} to ${hi}.`);
    else return v;
    return undefined;
  };

  if (boat) {
    check("lengthFt", "Length", BOAT_RANGE.length);
    check("dryWeightLb", "Weight", BOAT_RANGE.weight);
    check("baseHp", "Horsepower", BOAT_RANGE.hp);
    check("hullDeadriseDeg", "Hull V angle", BOAT_RANGE.deadrise);
    check("driveGearRatio", "Drive gear ratio", BOAT_RANGE.gear, true);
    check("propSlip", "Propeller slip", BOAT_RANGE.slip, true);
  } else {
    check("curbWeightLb", "Weight", CAR_RANGE.weight);
    check("frontWeightPct", "Front weight share", CAR_RANGE.front);
    check("wheelbaseIn", "Wheelbase", CAR_RANGE.wheelbase);
    check("cgHeightIn", "Centre of gravity height", CAR_RANGE.cg);
    check("cornerUnsprungLb", "Wheel-corner weight", CAR_RANGE.unsprung);
    check("dragCdA", "Drag area", CAR_RANGE.cda);
    check("finalDrive", "Final drive", CAR_RANGE.finalDrive);
    check("speedLimiterMph", "Speed limiter", CAR_RANGE.limiter, true);
    if (!["RWD", "FWD", "AWD"].includes(String(specs.drivetrain))) say("drivetrain must be RWD, FWD or AWD.");
    const gears = Array.isArray(specs.gearRatios) ? (specs.gearRatios as unknown[]) : [];
    if (!gears.length) say("gearRatios is empty; list every forward gear.");
    gears.forEach((g, i) => {
      if (typeof g !== "number" || !(g > CAR_RANGE.gear[0] && g < CAR_RANGE.gear[1])) say(`Gear ${i + 1} is ${String(g)}; expected a ratio between ${CAR_RANGE.gear[0]} and ${CAR_RANGE.gear[1]}.`);
    });
  }
  const redline = check("redlineRpm", "Redline", boat ? BOAT_RANGE.redline : CAR_RANGE.redline);
  const idle = check("idleRpm", "Idle speed", [200, 3000]);
  if (redline && idle && idle > redline * 0.4) say(`Idle (${idle} rpm) is too close to the redline (${redline} rpm).`);

  if (!boat) {
    const hp = check("baseHp", "Horsepower", CAR_RANGE.hp);
    const tq = check("baseTorqueLbFt", "Torque", CAR_RANGE.tq);
    const hpRpm = check("baseHpRpm", "Peak power rpm", [500, CAR_RANGE.redline[1]]);
    const tqRpm = check("baseTorqueRpm", "Peak torque rpm", [500, CAR_RANGE.redline[1]]);
    if (hpRpm && redline && hpRpm > redline) say(`Peak power is at ${hpRpm} rpm, above the ${redline} rpm redline.`);
    if (hpRpm && tqRpm && tqRpm > hpRpm - 200) say(`Peak torque (${tqRpm} rpm) must come at least 200 rpm before peak power (${hpRpm} rpm).`);
    if (hp && hpRpm && tq) {
      const needed = (hp * 5252) / hpRpm;
      if (needed > tq * 1.005) say(`${hp} hp at ${hpRpm} rpm needs ${tidy(needed)} lb-ft, but the pack's peak torque is ${tq}.`);
    }
  }

  const sliders = boat ? BOAT_SLIDERS : CAR_SLIDERS;
  const slots = entries(pack.slots);
  if (!slots.length) say("The pack has no slots, so there is nothing to change.");
  const partIds = new Map<string, string[]>();
  const knobs = new Map<string, TuningKnobSpec>();
  for (const slot of slots) {
    if (partIds.has(slot.id)) say(`Slot "${slot.id}" is listed twice; only the first is used.`);
    const options = entries(slot.options);
    const ids = options.map((o) => o.id);
    if (!partIds.has(slot.id)) partIds.set(slot.id, ids);
    for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) say(`Slot "${slot.id}" has two options called "${id}".`);
    const defaultCard = options.find((o) => o.id === slot.defaultOptionId);
    if (!defaultCard) say(`Slot "${slot.id}" starts on "${slot.defaultOptionId}", which is not one of its options.`);

    const rule = slotRule(pack, slot.id);
    if (rule) {
      for (const o of options) {
        if (!kindOf(o, slot.id, rule.kinds)) say(`Slot "${slot.id}": the physics does not know part "${o.id}". Set its kind to one of: ${rule.kinds.join(", ")}.`);
        if (!Number.isFinite(o.massDeltaLb)) say(`Slot "${slot.id}": part "${o.id}" has no weight (massDeltaLb).`);
      }
      const defaultKind = kindOf(defaultCard, slot.id, rule.kinds);
      if (defaultKind && rule.kinds.includes(String(rule.specValue)) && defaultKind !== rule.specValue) {
        say(`Slot "${slot.id}" starts on "${defaultKind}" but specs.${rule.field} says the factory part is "${String(rule.specValue)}".`);
      }
    } else if (options.some((o) => isPositive(Math.abs(o.massDeltaLb)))) {
      say(`Slot "${slot.id}" is not simulated, so its part weights do nothing.`);
    }

    for (const knob of entries(slot.knobs)) {
      if (knobs.has(knob.id)) say(`Slider "${knob.id}" is listed twice; only the first is used.`);
      else knobs.set(knob.id, knob);
      if (!sliders.includes(knob.id)) say(`Slider "${knob.id}" does nothing. The physics reads: ${sliders.join(", ")}.`);
      if (![knob.min, knob.max, knob.defaultValue].every(Number.isFinite)) say(`Slider "${knob.id}" needs numbers for min, max and defaultValue.`);
      else if (knob.min >= knob.max) say(`Slider "${knob.id}" has a minimum of ${knob.min} and a maximum of ${knob.max}.`);
      else if (knob.defaultValue < knob.min || knob.defaultValue > knob.max) say(`Slider "${knob.id}" starts at ${knob.defaultValue}, outside its own range.`);
    }
  }
  const stocks = boat ? BOAT_STOCK : CAR_STOCK;
  for (const slotId of Object.keys(stocks)) {
    const rule = slotRule(pack, slotId);
    if (rule && !rule.kinds.includes(String(rule.specValue))) say(`specs.${rule.field} is "${String(rule.specValue)}"; it must be one of: ${rule.kinds.join(", ")}.`);
  }

  const boostKnob = knobs.get("boostTarget");
  if (boostKnob) {
    const unit = typeof boostKnob.unit === "string" ? boostKnob.unit.trim() : "";
    if (!unit) say('The boost slider has no unit; use "psi", "bar", "kPa" or "%".');
    else if (!psiPerUnit(boostKnob) && !unit.includes("%")) say(`The boost slider's unit "${unit}" is not a pressure; use "psi", "bar", "kPa" or "%".`);
  }
  if (!boat && specs.stockBoostPsi !== undefined) {
    const stockPsi = check("stockBoostPsi", "Factory boost", CAR_RANGE.boostPsi);
    const start = sliderStockPsi(boostKnob);
    if (specs.stockInduction === "na") say("stockBoostPsi is set, but stockInduction says the engine has no turbo or supercharger.");
    else if (stockPsi && start && Math.abs(start - stockPsi) > 0.5) say(`The boost slider starts at ${tidy(start, 1)} psi but stockBoostPsi is ${stockPsi}.`);
  }

  for (const preset of entries(pack.presets)) {
    for (const [slotId, id] of Object.entries(preset.selections ?? {})) {
      const ids = partIds.get(slotId);
      if (!ids) say(`Preset "${preset.id}" sets slot "${slotId}", which the pack does not have.`);
      else if (!ids.includes(id)) say(`Preset "${preset.id}" uses part "${id}", which slot "${slotId}" does not have.`);
    }
    for (const [knobId, v] of Object.entries(preset.tuning ?? {})) {
      const knob = knobs.get(knobId);
      if (!knob) say(`Preset "${preset.id}" sets slider "${knobId}", which the pack does not have.`);
      else if (!(v >= knob.min && v <= knob.max)) say(`Preset "${preset.id}" sets slider "${knobId}" to ${v}, outside its range.`);
    }
  }
  return problems;
}
