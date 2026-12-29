/**
 * Universal Modification Workshop — speedboat physics (pure TypeScript, no Three.js, no Builder imports).
 *
 * A fast boat has to climb over its own bow wave before it can skim ("plane") on top of the water.
 * Thrust from the propeller fights that drag curve; every part changes one side of the fight.
 * The untouched boat reproduces the pack's own horsepower and weight. The rest is a readable estimate.
 */
import {
  BOAT_PART_KINDS,
  BOAT_RANGE,
  evaluateCarBuild,
  findKnob,
  isPositive,
  knobValue,
  massDelta,
  moreLess,
  requestedPsi,
  safeNum,
  safeSpec,
  sameKindNote,
  selectedPart,
  sliderStockPsi,
  smoothstep,
  stockPart,
  strayParts,
  tidy,
  unknownPartNotes,
} from "./carPhysics";
import type { FittedPart } from "./carPhysics";
import type {
  BoatBaseSpecs,
  BoatBoostKind,
  BoatExhaustKind,
  BoatPhysicsReport,
  BoatPropKind,
  BoatTrimKind,
  BuildSelections,
  CauseEffectNote,
  HeatPullPoint,
  ModdableItemPack,
  PlaningPoint,
  UnknownPart,
  WorkshopPhysicsReport,
} from "./types";

const PITCH_IN: Record<BoatPropKind, number> = { "pitch-17-holeshot": 17, "pitch-19-balanced": 19, "pitch-23-topspeed": 23 };

interface BoostData {
  /** Full-speed output. */
  power: number;
  /** Push available from a standstill. */
  low: number;
  lagSec: number;
  /** How much squeezing heats the air. */
  airHeatF: number;
  /** Pressure at which the numbers above hold. */
  psi: number;
}

const BOOST: Record<BoatBoostKind, BoostData> = {
  na: { power: 1, low: 1, lagSec: 0, airHeatF: 0, psi: 0 },
  "marine-supercharger": { power: 1.27, low: 1.33, lagSec: 0, airHeatF: 105, psi: 6 },
  "marine-turbo": { power: 1.38, low: 1.22, lagSec: 0.8, airHeatF: 140, psi: 8 },
};

/** Lowest and highest gear ratio sold for ordinary sterndrives; used when the pack does not state its own. */
const SOLD_GEAR_RATIOS = [1.36, 2.2] as const;
const TYPICAL_PROP_SLIP = 0.12;

const MASS = {
  prop: { "pitch-17-holeshot": 0, "pitch-19-balanced": 0, "pitch-23-topspeed": 2 } as Record<BoatPropKind, number>,
  boost: { na: 0, "marine-supercharger": 78, "marine-turbo": 58 } as Record<BoatBoostKind, number>,
  trim: { "fixed-hull": 0, "hydraulic-trim-tabs": 34 } as Record<BoatTrimKind, number>,
  exhaust: { "wet-stock": 0, "thru-hull-cooled": -8 } as Record<BoatExhaustKind, number>,
};

/** Two people, fuel and gear: on board for every run, but not part of the boat's listed weight. */
const RUNNING_LOAD_LB = 550;
const G_FT = 32.174;

interface BoatParts {
  prop: FittedPart<BoatPropKind>;
  boost: FittedPart<BoatBoostKind>;
  trim: FittedPart<BoatTrimKind>;
  exhaust: FittedPart<BoatExhaustKind>;
}

interface BoatSpecs {
  length: number;
  weight: number;
  hp: number;
  deadrise: number;
  redline: number;
  /** Undefined when the pack leaves it to us. */
  gear: number | undefined;
  slip: number;
}

function cleanBoat(pack: ModdableItemPack): BoatSpecs {
  const s = (pack?.specs ?? {}) as Partial<BoatBaseSpecs>;
  return {
    length: safeSpec(s.lengthFt?.value, 18, ...BOAT_RANGE.length),
    weight: safeSpec(s.dryWeightLb?.value, 2600, ...BOAT_RANGE.weight),
    hp: safeSpec(s.baseHp?.value, 250, ...BOAT_RANGE.hp),
    deadrise: safeNum(s.hullDeadriseDeg, 19, ...BOAT_RANGE.deadrise),
    redline: safeSpec(s.redlineRpm, 5400, ...BOAT_RANGE.redline),
    gear: isPositive(s.driveGearRatio) ? safeNum(s.driveGearRatio, 1.5, ...BOAT_RANGE.gear) : undefined,
    slip: safeNum(s.propSlip, TYPICAL_PROP_SLIP, ...BOAT_RANGE.slip),
  };
}

function stockBoatParts(pack: ModdableItemPack): BoatParts {
  const s = (pack?.specs ?? {}) as Partial<BoatBaseSpecs>;
  const { prop, boost, trim, exhaust } = BOAT_PART_KINDS;
  return {
    prop: stockPart<BoatPropKind>(pack, "prop", s.stockProp, prop, "pitch-19-balanced"),
    boost: stockPart<BoatBoostKind>(pack, "boost", s.stockBoost, boost, "na"),
    trim: stockPart<BoatTrimKind>(pack, "trim", s.stockTrim, trim, "fixed-hull"),
    exhaust: stockPart<BoatExhaustKind>(pack, "exhaust", s.stockExhaust, exhaust, "wet-stock"),
  };
}

interface BoatSetup {
  /** The fitted air pump at the pressure the slider asks for. */
  boost: BoostData;
  /** Drive angle against the slider's default, in tens of degrees: + tips the bow up, − pushes it down. */
  tilt: number;
}

/** Sliders a boat understands: `boostTarget` (needs a turbo or supercharger) and `trimAngle` (degrees). */
function readBoatSetup(pack: ModdableItemPack, tuning: Record<string, number> | undefined, parts: BoatParts, stock: BoatParts): BoatSetup {
  const angle = findKnob(pack, "trimAngle");
  const tilt = safeNum((knobValue(angle, tuning, "trimAngle") ?? 0) - safeNum(angle?.defaultValue, 0, -1e4, 1e4), 0, -12, 12) / 10;

  const base = BOOST[parts.boost.kind];
  if (base.psi === 0) return { boost: base, tilt };
  const knob = findKnob(pack, "boostTarget");
  const factoryBoosted = stock.boost.kind !== "na";
  const partPsi = parts.boost.kind === stock.boost.kind ? (sliderStockPsi(knob) ?? base.psi) : base.psi;
  const share = safeNum(requestedPsi(knob, knobValue(knob, tuning, "boostTarget"), partPsi, factoryBoosted) / partPsi, 1, 0.3, 1.6);
  return {
    boost: { ...base, power: 1 + (base.power - 1) * share, low: 1 + (base.low - 1) * share, airHeatF: base.airHeatF * share },
    tilt,
  };
}

/** Everything about the hull that sets how hard the water pushes back at a given speed. */
interface Hull {
  runLb: number;
  planeMph: number;
  tabs: boolean;
  tilt: number;
  skin: number;
}

function makeHull(s: BoatSpecs, trim: BoatTrimKind, addedLb: number, tilt: number): Hull {
  const runLb = s.weight + addedLb + RUNNING_LOAD_LB;
  const normalLb = 175 * s.length;
  const tabs = trim === "hydraulic-trim-tabs";
  const planeMph =
    4.9 * Math.sqrt(s.length) * safeNum(runLb / normalLb, 1, 0.3, 4) ** 0.25 * (1 + (s.deadrise - 18) * 0.008) * (tabs ? 0.84 : 1) * (1 + 0.05 * tilt);
  // Tipping the bow up lifts hull out of the water, until the propeller starts pushing down instead of forward.
  const wetted = 1 - 0.12 * tilt + 0.1 * tilt * tilt;
  return { runLb, planeMph, tabs, tilt, skin: wetted * 0.2 * (s.length / 18) * (1 + (s.deadrise - 18) * 0.006) * (tabs ? 1.012 : 1) };
}

/** 0..1 bump centred just before planing speed: the boat trying to climb its own wave. */
function hump(h: Hull, mph: number): number {
  const centre = h.planeMph * 0.76;
  const width = mph < centre ? h.planeMph * 0.34 : h.planeMph * 0.3;
  return Math.exp(-(((mph - centre) / width) ** 2));
}

function dragLb(h: Hull, mph: number): number {
  return h.runLb * ((h.tabs ? 0.115 : 0.155) * (1 + 0.15 * h.tilt) * hump(h, mph) + 0.085 * smoothstep(0, h.planeMph, mph)) + h.skin * mph * mph;
}

function bowDeg(h: Hull, mph: number): number {
  return (h.tabs ? 7.5 : 13.5) * (1 + 0.2 * h.tilt) * hump(h, mph) + ((h.tabs ? 2.2 : 3.4) + 1.8 * h.tilt) * smoothstep(0, h.planeMph, mph);
}

const PROP_EFFICIENCY = 0.585;

/** Highest speed where `thrust` still beats drag. Scans down from the top so the hump cannot fool it. */
function topSpeed(h: Hull, thrust: (mph: number) => number): number {
  const wins = (mph: number) => thrust(mph) >= dragLb(h, mph);
  for (let mph = 160; mph > 0; mph -= 0.5) {
    if (!wins(mph)) continue;
    let lo = mph;
    let hi = mph + 0.5;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (wins(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  return 0;
}

/**
 * The maker picks the drive gear that brings the middle propeller to redline near the original top speed, but can
 * only pick from gears that exist. So a very low redline leaves the boat short of revs and a very high one goes unused.
 */
function matchedGear(s: BoatSpecs, stock: BoatParts): number {
  const powerSpeed = topSpeed(makeHull(s, stock.trim.kind, 0, 0), (mph) => (375 * s.hp * PROP_EFFICIENCY) / Math.max(5, mph));
  const ideal = (s.redline * 19 * (1 - s.slip)) / (1056 * Math.max(12, powerSpeed * 0.94));
  return safeNum(ideal, 1.5, ...SOLD_GEAR_RATIOS);
}

/** Speed the boat really reaches from a standstill: it stops at the first speed where drag wins, even below the hump. */
function reachableSpeed(h: Hull, thrust: (mph: number) => number): number {
  const wins = (mph: number) => thrust(mph) >= dragLb(h, mph);
  for (let mph = 0.5; mph <= 160; mph += 0.5) {
    if (wins(mph)) continue;
    let lo = mph - 0.5;
    let hi = mph;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (wins(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  return 160;
}

/** Engine power left at a share of redline: best near the top, collapsing once the rev limiter steps in. */
function revPower(x: number): number {
  if (x <= 1) return Math.max(0.2, 1 - 0.9 * (1 - x) ** 2);
  return Math.max(0, 1 - (x - 1) / 0.12);
}

function airTempF(boost: BoostData, exhaust: BoatExhaustKind, pull: number): number {
  const heat = boost.airHeatF;
  const cooled = exhaust === "thru-hull-cooled";
  return 77 + 10 + heat * (cooled ? 0.2 : 0.4) + (heat * (cooled ? 0.16 : 0.75) + (cooled ? 8 : 26)) * (1 - Math.exp(-(pull - 1) / 2.2));
}

function heatKeep(boost: BoatBoostKind, iatF: number): number {
  return Math.max(0.5, 1 - (boost === "na" ? 0.001 : 0.0021) * Math.max(0, iatF - 95));
}

type BoatNumbers = Omit<Required<BoatPhysicsReport>, "causeNotes" | "unknownParts">;

function solveBoat(pack: ModdableItemPack, s: BoatSpecs, parts: BoatParts, stock: BoatParts, tuning: Record<string, number> | undefined): BoatNumbers {
  const setup = readBoatSetup(pack, tuning, parts, stock);
  const added =
    massDelta(parts.prop, stock.prop, MASS.prop) +
    massDelta(parts.boost, stock.boost, MASS.boost) +
    massDelta(parts.trim, stock.trim, MASS.trim) +
    massDelta(parts.exhaust, stock.exhaust, MASS.exhaust);
  const weight = Math.max(300, s.weight + added);
  const hull = makeHull(s, parts.trim.kind, weight - s.weight, setup.tilt);

  const flow = (k: BoatExhaustKind) => (k === "thru-hull-cooled" ? 1.03 : 1);
  const bareHp = s.hp / (BOOST[stock.boost.kind].power * flow(stock.exhaust.kind));
  const b = setup.boost;
  const hp = bareHp * b.power * flow(parts.exhaust.kind);

  // Each propeller turn screws the boat forward by its pitch, less slip; at redline it cannot turn any faster.
  const pitch = PITCH_IN[parts.prop.kind];
  const redlineMph = Math.max(5, ((s.redline / (s.gear ?? matchedGear(s, stock))) * pitch * (1 - s.slip)) / 1056);

  // Held flat out, the stock exhaust runs hot and the engine trims its own power near redline.
  const pullback = parts.exhaust.kind === "thru-hull-cooled" ? 0 : parts.boost.kind === "na" ? 0.015 : 0.05;
  const thrust = (mph: number, spool: number) => {
    const x = mph / redlineMph;
    const spun = 1 + (b.power - 1) * spool;
    const power = (375 * bareHp * flow(parts.exhaust.kind) * spun * PROP_EFFICIENCY * revPower(x) * (1 - pullback * smoothstep(0.75, 1, x))) / Math.max(5, mph);
    const low = 1 + (b.low - 1) * spool;
    const shove = 6.4 * bareHp * low * (19 / pitch) ** 0.95 * Math.max(0, 1 - 0.3 * x);
    return Math.min(power, shove);
  };

  const top = reachableSpeed(hull, (mph) => thrust(mph, 1));

  let holeShot = 60;
  const dt = 0.02;
  let v = 0;
  let spool = b.lagSec > 0 ? 0.1 : 1;
  for (let t = 0; t < 60; t += dt) {
    if (b.lagSec > 0) spool += (1 - spool) * (1 - Math.exp((-dt * 2.3) / b.lagSec));
    const mph = v / 1.46667;
    // Water dragged along with the hull makes the boat act about 10% heavier.
    const next = Math.max(0, v + ((thrust(mph, spool) - dragLb(hull, mph)) / ((hull.runLb * 1.1) / G_FT)) * dt);
    if (next >= 44) {
      holeShot = t + (dt * (44 - v)) / (next - v);
      break;
    }
    v = next;
  }

  const curve: PlaningPoint[] = [];
  let peakBow = 0;
  for (let mph = 0; mph <= 75; mph++) {
    const bow = bowDeg(hull, mph);
    peakBow = Math.max(peakBow, bow);
    curve.push({ mph, dragLb: tidy(dragLb(hull, mph)), bowAngleDeg: tidy(bow, 2), onPlane: mph >= hull.planeMph });
  }

  const heatPulls: HeatPullPoint[] = [];
  const fresh = heatKeep(parts.boost.kind, airTempF(b, parts.exhaust.kind, 1));
  for (let pull = 1; pull <= 6; pull++) {
    const iatF = airTempF(b, parts.exhaust.kind, pull);
    const kept = heatKeep(parts.boost.kind, iatF) / fresh;
    heatPulls.push({ pull, iatF: tidy(iatF), whp: tidy(hp * 0.9 * kept, 1), retainedPct: tidy(kept * 100, 1) });
  }

  // Above roughly 35 mph so little hull touches the water that it can start to rock; a deeper V resists.
  const bounce = (0.5 + 0.075 * Math.max(0, top - 35)) * (1 - (s.deadrise - 18) * 0.02) * (hull.tabs ? 0.22 : 1) * (1 + 0.6 * hull.tilt);

  return {
    kind: "boat",
    peakHp: tidy(hp),
    totalWeightLb: tidy(weight),
    holeShotZeroTo30Sec: tidy(holeShot, 2),
    topSpeedMph: tidy(top, 1),
    topSpeedKnots: tidy(top * 0.868976, 1),
    planingThresholdMph: tidy(hull.planeMph, 1),
    peakBowRiseDeg: tidy(peakBow, 2),
    porpoiseAmplitudeDeg: tidy(Math.min(6, Math.max(0, bounce)), 2),
    thermalRetentionPct: heatPulls[5]?.retainedPct ?? 100,
    propPitchIn: pitch,
    redlineSpeedMph: tidy(redlineMph, 1),
    planingCurve: curve,
    heatPulls,
  };
}

function explainBoat(parts: BoatParts, stock: BoatParts, r: BoatNumbers, without: (slot: keyof BoatParts) => BoatNumbers): CauseEffectNote[] {
  const notes: CauseEffectNote[] = [];
  const add = (id: string, slotId: string, sentiment: CauseEffectNote["sentiment"], headline: string, plainWhy: string) =>
    notes.push({ id, slotId, sentiment, headline, plainWhy });
  const changed = (slot: keyof BoatParts) => parts[slot].kind !== stock[slot].kind;
  for (const slot of Object.keys(BOAT_PART_KINDS) as (keyof BoatParts)[]) {
    if (!changed(slot) && parts[slot].card !== stock[slot].card) notes.push(sameKindNote(slot, r.totalWeightLb - without(slot).totalWeightLb));
  }
  const run = (b: BoatNumbers) =>
    `0–30 mph: ${r.holeShotZeroTo30Sec} s (was ${b.holeShotZeroTo30Sec}). Top speed: ${r.topSpeedMph} mph (was ${b.topSpeedMph}).`;

  if (changed("prop")) {
    const b = without("prop");
    const taller = r.propPitchIn > b.propPitchIn;
    const quicker = r.holeShotZeroTo30Sec < b.holeShotZeroTo30Sec;
    const faster = r.topSpeedMph > b.topSpeedMph;
    add("prop", "prop", quicker && faster ? "gain" : !quicker && !faster ? "warning" : "tradeoff",
      taller ? "A taller gear for the water" : "A shorter gear for the water",
      `Pitch is how far the propeller would screw forward in one turn: ${r.propPitchIn} inches now, ${b.propPitchIn} before. ${taller ? "Each turn moves you further, but it is harder to turn from a standstill." : "It is easy to turn from a standstill, but the engine runs out of revs sooner."} ${run(b)}`);
  }
  if (changed("boost")) {
    const b = without("boost");
    const why: Record<BoatBoostKind, [string, string]> = {
      na: ["Simple and steady", "No air pump, so less power but very little heat."],
      "marine-supercharger": ["Instant shove off the line", "A belt drives the air pump, so the extra push is there as soon as you open the throttle and helps you climb over the bow wave."],
      "marine-turbo": ["Builds, then runs faster", "Exhaust gas spins the air pump. It needs about a second to get going, then makes the most power at speed."],
    };
    const [headline, text] = why[parts.boost.kind];
    add("boost", "boost", r.peakHp >= b.peakHp ? "gain" : "tradeoff", headline, `${text} ${moreLess(r.peakHp - b.peakHp, "hp")}. ${run(b)}`);
    if (parts.prop.kind !== "pitch-23-topspeed" && r.peakHp > b.peakHp && r.topSpeedMph > r.redlineSpeedMph * 0.97) {
      add("prop-limit", "prop", "neutral", "This propeller is now holding you back", "The engine reaches its rev limit before it runs out of power. The 23-inch propeller turns that spare power into speed.");
    }
  }
  if (changed("trim")) {
    const b = without("trim");
    const tabs = parts.trim.kind === "hydraulic-trim-tabs";
    add("trim", "trim", tabs ? "gain" : "tradeoff", tabs ? "Two small flaps keep the nose down" : "The nose climbs higher",
      `${tabs ? "Flaps at the back push the stern up, so the bow drops and you can see ahead." : "Nothing holds the stern up while the boat climbs its own wave."} The bow rises ${tidy(r.peakBowRiseDeg, 1)}° (was ${tidy(b.peakBowRiseDeg, 1)}°) and the boat skims from ${tidy(r.planingThresholdMph)} mph (was ${tidy(b.planingThresholdMph)}). Bouncing at speed goes from ${tidy(b.porpoiseAmplitudeDeg, 1)}° to ${tidy(r.porpoiseAmplitudeDeg, 1)}°.`);
  }
  if (changed("exhaust")) {
    const b = without("exhaust");
    const cooled = parts.exhaust.kind === "thru-hull-cooled";
    add("exhaust", "exhaust", cooled ? "gain" : "tradeoff", cooled ? "Holds full power for longer" : "Gets hot when held flat out",
      `${cooled ? "Exhaust goes straight out through the hull with extra cooling water, so the engine does not have to protect itself." : "Heat builds up near the engine, so it trims its own power."} After six hard runs it keeps ${r.thermalRetentionPct}% of its power (was ${b.thermalRetentionPct}%).`);
  }

  add("planing", "trim", "neutral", `The hard part ends at ${tidy(r.planingThresholdMph)} mph`,
    `Below that the boat pushes water aside and climbs its own wave, nose up by as much as ${tidy(r.peakBowRiseDeg, 1)}°. Above it, the hull skims on top and drag drops.`);
  if (r.porpoiseAmplitudeDeg > 1.5) {
    add("porpoise", "trim", "warning", "It bounces nose-up, nose-down at speed", `So little hull touches the water that the boat rocks by about ${tidy(r.porpoiseAmplitudeDeg, 1)}°. Trim tabs calm it down.`);
  }
  if (r.thermalRetentionPct < 90) {
    add("heat", "exhaust", "warning", `Down to ${r.thermalRetentionPct}% power by the sixth run`, "Squeezed air is hot air, and it gets hotter every run. Better cooling lets the engine keep its strength.");
  }
  if (r.holeShotZeroTo30Sec >= 60) {
    add("no-plane", "prop", "warning", "It cannot get to 30 mph", "The propeller cannot push hard enough to climb over the bow wave. Use a lower-pitch propeller, more power, or less weight.");
  }
  return notes;
}

export function evaluateBoatBuild(pack: ModdableItemPack, selections: BuildSelections): BoatPhysicsReport {
  const specs = cleanBoat(pack);
  const stock = stockBoatParts(pack);
  const raw = selections?.slots;
  const tuning = selections?.tuning;
  const unknownParts: UnknownPart[] = strayParts(pack, selections, BOAT_PART_KINDS);
  const { prop, boost, trim, exhaust } = BOAT_PART_KINDS;
  const parts: BoatParts = {
    prop: selectedPart<BoatPropKind>(pack, "prop", raw?.prop, prop, stock.prop, unknownParts),
    boost: selectedPart<BoatBoostKind>(pack, "boost", raw?.boost, boost, stock.boost, unknownParts),
    trim: selectedPart<BoatTrimKind>(pack, "trim", raw?.trim, trim, stock.trim, unknownParts),
    exhaust: selectedPart<BoatExhaustKind>(pack, "exhaust", raw?.exhaust, exhaust, stock.exhaust, unknownParts),
  };
  const report = solveBoat(pack, specs, parts, stock, tuning);
  const without = (slot: keyof BoatParts) => solveBoat(pack, specs, { ...parts, [slot]: stock[slot] }, stock, tuning);
  return { ...report, unknownParts, causeNotes: [...unknownPartNotes(unknownParts), ...explainBoat(parts, stock, report, without)] };
}

/** One door for the workshop UI: picks the right solver for the item on the bench. */
export function evaluateWorkshopBuild(pack: ModdableItemPack, selections: BuildSelections, wetSurface = false): WorkshopPhysicsReport {
  return pack?.specs?.kind === "boat" ? evaluateBoatBuild(pack, selections) : evaluateCarBuild(pack, selections, wetSurface);
}
