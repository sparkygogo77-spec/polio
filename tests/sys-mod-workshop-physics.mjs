#!/usr/bin/env node
/**
 * 🔧 UNIVERSAL MOD WORKSHOP — car + speedboat physics checks
 * Run: node tests/sys-mod-workshop-physics.mjs        (add --print to see the numbers)
 * Uses its own small mock packs, so it never depends on the real vehicle files.
 */
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const { evaluateCarBuild, getDefaultSelections } = await import("../src/systems/mod-workshop/carPhysics.ts");
const { evaluateBoatBuild, evaluateWorkshopBuild } = await import("../src/systems/mod-workshop/boatPhysics.ts");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

/* ---- mock packs ---- */
const src = (value, unit = "") => ({ value, unit, status: "estimated" });
const slot = (id, ids, defaultOptionId, knobs) => ({
  id,
  defaultOptionId,
  knobs,
  options: ids.map((o) => ({ id: o, slotId: id, visualVariant: o })),
});
const knob = (id, min, max, defaultValue, unit) => ({ id, min, max, defaultValue, unit, step: 0.1 });

const INDUCTIONS = ["na", "small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"];
const CAR_OPTIONS = {
  induction: INDUCTIONS,
  brakes: ["stock-iron", "slotted-big-brake", "carbon-ceramic"],
  tires: ["street-all-season", "summer-hp", "semi-slick"],
  suspension: ["stock", "sport-springs", "coilovers"],
  differential: ["open", "helical-lsd", "clutch-2way-lsd"],
  cooling: ["stock", "big-fmic-radiator"],
  exhaust: ["stock", "high-flow-exhaust"],
  aero: ["stock", "track-aero"],
};
const BOAT_OPTIONS = {
  prop: ["pitch-17-holeshot", "pitch-19-balanced", "pitch-23-topspeed"],
  boost: ["na", "marine-supercharger", "marine-turbo"],
  trim: ["fixed-hull", "hydraulic-trim-tabs"],
  exhaust: ["wet-stock", "thru-hull-cooled"],
};

function carPack(over = {}, knobs = {}) {
  const specs = {
    kind: "car", drivetrain: "RWD",
    curbWeightLb: src(3300), frontWeightPct: src(50), wheelbaseIn: src(106.7), cgHeightIn: src(17.5),
    baseHp: src(455), baseHpRpm: 6000, baseTorqueLbFt: src(460), baseTorqueRpm: 4600, redlineRpm: 6600, idleRpm: 650,
    stockInduction: "na", stockBrakes: "stock-iron", stockTires: "summer-hp", stockDiff: "open",
    stockSuspension: "stock", stockCooling: "stock", stockExhaust: "stock", stockAero: "stock",
    cornerUnsprungLb: 95, dragCdA: 0.65, gearRatios: [2.97, 2.07, 1.43, 1, 0.71, 0.57], finalDrive: 3.42, ...over,
  };
  const stock = { induction: specs.stockInduction, brakes: specs.stockBrakes, tires: specs.stockTires, suspension: specs.stockSuspension, differential: specs.stockDiff, cooling: specs.stockCooling, exhaust: specs.stockExhaust, aero: specs.stockAero };
  return {
    id: "mock-car", category: "cars", specs, presets: [], cameraPresets: [], rig: { wheelRadiusM: 0.34 },
    slots: Object.entries(CAR_OPTIONS).map(([id, ids]) => slot(id, ids, stock[id], knobs[id])),
  };
}
const RWD = carPack();
const FWD = carPack({
  drivetrain: "FWD", curbWeightLb: src(3100), frontWeightPct: src(62), cgHeightIn: src(20),
  baseHp: src(315), baseHpRpm: 6500, baseTorqueLbFt: src(310), baseTorqueRpm: 2600, redlineRpm: 7000, idleRpm: 800,
  stockInduction: "small-single-turbo", stockDiff: "helical-lsd", gearRatios: [3.63, 2.12, 1.53, 1.13, 0.91, 0.74], finalDrive: 4.11,
});
const I6 = carPack({
  curbWeightLb: src(3600), frontWeightPct: src(51.5), baseHp: src(300), baseHpRpm: 5800, baseTorqueLbFt: src(300), baseTorqueRpm: 1300,
  redlineRpm: 7000, stockInduction: "small-single-turbo", gearRatios: [4.06, 2.4, 1.58, 1.19, 1, 0.87], finalDrive: 3.08,
});
const BOAT = {
  id: "mock-boat", category: "boats", presets: [], cameraPresets: [], rig: {},
  specs: {
    kind: "boat", lengthFt: src(18), dryWeightLb: src(2600), baseHp: src(250), redlineRpm: 5600, idleRpm: 650, hullDeadriseDeg: 20,
    stockProp: "pitch-19-balanced", stockBoost: "na", stockTrim: "fixed-hull", stockExhaust: "wet-stock",
  },
  slots: Object.entries(BOAT_OPTIONS).map(([id, ids]) => slot(id, ids, { prop: "pitch-19-balanced", boost: "na", trim: "fixed-hull", exhaust: "wet-stock" }[id])),
};

function build(pack, slots = {}, tuning = {}) {
  const d = getDefaultSelections(pack);
  return { slots: { ...d.slots, ...slots }, tuning: { ...d.tuning, ...tuning } };
}
const car = (slots, tuning, pack = RWD, wet = false) => evaluateCarBuild(pack, build(pack, slots, tuning), wet);
const boat = (slots) => evaluateBoatBuild(BOAT, build(BOAT, slots));

function assertClean(value, path) {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `${path} is ${value}`);
    assert.ok(!Object.is(value, -0), `${path} is -0`);
  } else if (typeof value === "string") {
    assert.ok(!/NaN|Infinity|undefined|null/.test(value), `${path}: "${value}"`);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) assertClean(v, `${path}.${k}`);
  }
}

if (process.argv.includes("--print")) {
  const show = (label, r) => {
    const flat = Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "number"));
    console.log(label, JSON.stringify(flat));
    console.log("   heat", r.heatPulls.map((p) => `${p.iatF}F/${p.retainedPct}`).join(" "), r.brakeStops ? "stops " + r.brakeStops.map((p) => `${p.rotorTempF}F/${p.distanceFt}`).join(" ") : "");
  };
  for (const [n, p] of [["RWD", RWD], ["FWD", FWD], ["I6", I6]]) for (const induction of INDUCTIONS) show(`${n} ${induction}`, car({ induction }, {}, p));
  for (const brakes of CAR_OPTIONS.brakes) show(brakes, car({ brakes }));
  show("coilovers", car({ suspension: "coilovers" }));
  for (const prop of BOAT_OPTIONS.prop) for (const boost of BOAT_OPTIONS.boost) show(`${prop} ${boost}`, boat({ prop, boost }));
  show("tabs", boat({ trim: "hydraulic-trim-tabs" }));
  const all = car({ induction: "big-single-turbo", brakes: "carbon-ceramic", tires: "semi-slick", suspension: "coilovers", differential: "clutch-2way-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "track-aero" });
  show("everything", all);
  for (const n of [...all.causeNotes, ...boat({ prop: "pitch-23-topspeed", boost: "marine-turbo", trim: "hydraulic-trim-tabs", exhaust: "thru-hull-cooled" }).causeNotes]) console.log(` [${n.sentiment}] ${n.headline} — ${n.plainWhy}`);
}

console.log("Universal Mod Workshop physics — unit checks");

/* ---- cars ---- */
test("an untouched car reproduces the pack's own power, torque and weight", () => {
  for (const [pack, hp, tq, lb] of [[RWD, 455, 460, 3300], [FWD, 315, 310, 3100], [I6, 300, 300, 3600]]) {
    const r = car({}, {}, pack);
    assert.equal(r.peakHp, hp);
    assert.equal(r.peakTorqueLbFt, tq);
    assert.equal(r.totalWeightLb, lb);
    assert.ok(r.zeroToSixtySec > 3 && r.zeroToSixtySec < 7.5, `0-60 ${r.zeroToSixtySec}`);
  }
});

test("turbo wait: big single > twin > small > none, and big turbo wakes up late", () => {
  const [na, small, big, twin, sc] = INDUCTIONS.map((induction) => car({ induction }));
  assert.ok(big.spoolLagSec > twin.spoolLagSec && twin.spoolLagSec > small.spoolLagSec && small.spoolLagSec > 0);
  assert.equal(na.spoolLagSec, 0);
  assert.equal(sc.spoolLagSec, 0);
  assert.ok(Math.abs(big.spoolLagSec - 0.95) < 0.05 && Math.abs(small.spoolLagSec - 0.28) < 0.03);
  assert.ok(Math.abs(big.boostThresholdRpm - 4200) <= 100 && Math.abs(small.boostThresholdRpm - 2400) <= 100);
  const at = (r, rpm) => r.dynoCurve.reduce((a, b) => (Math.abs(b.rpm - rpm) < Math.abs(a.rpm - rpm) ? b : a));
  assert.ok(at(small, 2600).torqueLbFt > at(big, 2600).torqueLbFt, "small turbo must win low down");
  assert.ok(at(big, 6400).torqueLbFt > at(small, 6400).torqueLbFt * 1.2, "big turbo must win up top");
  assert.ok(at(sc, 1000).torqueLbFt > at(na, 1000).torqueLbFt * 1.1, "supercharger pushes from idle");
  assert.ok(big.turboGlowTempF >= 1500 && big.turboGlowTempF <= 1550);
  assert.equal(na.turboGlowTempF, 0);
});

test("supercharger pays a real 12-18% belt cost and puts weight on the nose", () => {
  const sc = car({ induction: "supercharger" });
  const na = car({ induction: "na" });
  const share = sc.parasiticLossHp / (sc.peakHp + sc.parasiticLossHp);
  assert.ok(share >= 0.12 && share <= 0.18, `belt share ${share}`);
  assert.equal(na.parasiticLossHp, 0);
  assert.ok(sc.frontWeightPct > na.frontWeightPct + 0.5);
  assert.equal(sc.totalWeightLb - na.totalWeightLb, 68);
  assert.equal(car({ induction: "twin-turbo" }).totalWeightLb - na.totalWeightLb, 42);
});

test("carbon-ceramic: worse first cold stop, better eighth hot stop, faster bump settling", () => {
  const iron = car();
  const big = car({ brakes: "slotted-big-brake" });
  const cc = car({ brakes: "carbon-ceramic" });
  assert.ok(cc.sixtyToZeroColdFt > iron.sixtyToZeroColdFt + 10);
  assert.ok(cc.sixtyToZeroHotFt < iron.sixtyToZeroHotFt - 10);
  assert.ok(big.sixtyToZeroHotFt < iron.sixtyToZeroHotFt);
  assert.equal(iron.unsprungCornerLb - cc.unsprungCornerLb, 12);
  assert.equal(iron.totalWeightLb - cc.totalWeightLb, 48);
  assert.equal(big.unsprungCornerLb - iron.unsprungCornerLb, 4);
  assert.ok(cc.bumpSettleMs < iron.bumpSettleMs - 15 && iron.bumpSettleMs < big.bumpSettleMs);
  assert.equal(cc.brakeStops[0].biteFactor, 0.78);
  assert.equal(cc.brakeStops[7].biteFactor, 1.06);
  assert.equal(iron.brakeStops[0].biteFactor, 0.98);
  assert.equal(iron.brakeStops.length, 8);
});

test("six hard runs cook a stock cooler far more than a big one", () => {
  for (const induction of INDUCTIONS.slice(1)) {
    const stock = car({ induction });
    const cooled = car({ induction, cooling: "big-fmic-radiator" });
    assert.ok(cooled.heatPullRetentionPct > stock.heatPullRetentionPct + 5, induction);
    assert.equal(stock.heatPulls.length, 6);
    assert.equal(stock.heatPulls[0].retainedPct, 100);
    for (let i = 1; i < 6; i++) assert.ok(stock.heatPulls[i].iatF > stock.heatPulls[i - 1].iatF && stock.heatPulls[i].whp < stock.heatPulls[i - 1].whp);
  }
  assert.ok(car({ induction: "na" }).heatPullRetentionPct > 95);
});

test("launch lean helps rear-drive and hurts front-drive; stiffer springs, LSD and sticky tyres help front-drive", () => {
  assert.ok(car().frontAxleLoadShiftPct > 0);
  const fwd = car({}, {}, FWD);
  assert.ok(fwd.frontAxleLoadShiftPct < 0);
  const open = car({ differential: "open" }, {}, FWD).zeroToSixtySec;
  assert.ok(fwd.zeroToSixtySec < open);
  assert.ok(car({ differential: "clutch-2way-lsd" }, {}, FWD).zeroToSixtySec < fwd.zeroToSixtySec);
  assert.ok(car({ tires: "semi-slick" }, {}, FWD).zeroToSixtySec < fwd.zeroToSixtySec);
  const soft = car({ suspension: "coilovers" }, { stiffness: 0 }, FWD);
  const stiff = car({ suspension: "coilovers" }, { stiffness: 1 }, FWD);
  assert.ok(stiff.zeroToSixtySec < soft.zeroToSixtySec && stiff.launchSquatDeg < soft.launchSquatDeg);
});

test("wheel lean: corners improve up to a point, straight-line braking pays for it", () => {
  const at = (camberDeg) => car({ suspension: "coilovers" }, { camberDeg });
  assert.ok(at(-2.4).peakCornerG > at(-0.5).peakCornerG);
  assert.ok(at(-2.4).peakCornerG > at(-4.8).peakCornerG);
  assert.ok(at(-2.4).sixtyToZeroColdFt > at(-0.5).sixtyToZeroColdFt);
  assert.equal(at(-2.4).camberDeg, -2.4);
});

test("slamming the car hurts bump settling; stiffness flattens cornering", () => {
  const at = (rideHeightIn) => car({ suspension: "coilovers" }, { rideHeightIn });
  assert.ok(at(-3.5).bumpSettleMs > at(-1.2).bumpSettleMs * 1.2);
  assert.equal(at(-3.5).rideHeightDeltaIn, -3.5);
  assert.ok(at(-3.5).causeNotes.some((n) => n.id === "too-low"));
  assert.ok(car({ suspension: "coilovers" }, { stiffness: 0.9 }).rollDegPerG < car({ suspension: "coilovers" }, { stiffness: 0.2 }).rollDegPerG);
});

test("open exhaust: turbo wakes ~300 rpm sooner, more power up top, less weight", () => {
  const a = car({ induction: "big-single-turbo" });
  const b = car({ induction: "big-single-turbo", exhaust: "high-flow-exhaust" });
  assert.equal(a.boostThresholdRpm - b.boostThresholdRpm, 300);
  assert.ok(b.peakHp > a.peakHp && b.totalWeightLb < a.totalWeightLb && b.spoolLagSec < a.spoolLagSec);
});

test("rain: everything is slower, and semi-slicks lose to all-seasons", () => {
  const wet = (tires) => car({ tires }, {}, RWD, true);
  assert.ok(wet("summer-hp").sixtyToZeroColdFt > car().sixtyToZeroColdFt && wet("summer-hp").zeroToSixtySec > car().zeroToSixtySec);
  assert.ok(wet("semi-slick").peakCornerG < wet("street-all-season").peakCornerG);
  assert.ok(wet("semi-slick").causeNotes.some((n) => n.id === "wet-slicks"));
});

test("pack sliders are honoured in whichever direction the pack draws them", () => {
  const pack = carPack({}, {
    induction: [knob("boostTarget", 5, 30, 10, "psi")],
    suspension: [knob("rideHeightIn", 0, 3, 1, "in"), knob("stiffness", 1, 10, 5, ""), knob("camberDeg", 0, 4, 1, "deg")],
  });
  const on = (slots, tuning) => car(slots, tuning, pack);
  assert.equal(on().peakHp, 455);
  const low = on({ induction: "big-single-turbo" }, { boostTarget: 8 });
  const high = on({ induction: "big-single-turbo" }, { boostTarget: 15 });
  assert.equal(low.peakBoostPsi, 20);
  assert.equal(high.peakBoostPsi, 27);
  assert.ok(high.peakHp > low.peakHp && high.heatPullRetentionPct < low.heatPullRetentionPct);
  const coil = on({ suspension: "coilovers" }, { rideHeightIn: 2, camberDeg: 2 });
  assert.equal(coil.rideHeightDeltaIn, -2);
  assert.equal(coil.camberDeg, 2);
  assert.ok(coil.peakCornerG > on({ suspension: "coilovers" }, { rideHeightIn: 2, camberDeg: 0 }).peakCornerG);
  // Sliders the fitted parts cannot use say so instead of silently doing nothing.
  assert.ok(on({}, { stiffness: 9 }).causeNotes.some((n) => n.id === "needs-coilovers"));
  assert.ok(!on().causeNotes.some((n) => n.id === "needs-coilovers"));
});

test("option cards win: pack weights and prefixed ids are used", () => {
  const pack = carPack();
  const brakes = pack.slots.find((s) => s.id === "brakes");
  brakes.options = brakes.options.map((o) => ({ ...o, id: `brakes-${o.id}`, massDeltaLb: o.id === "carbon-ceramic" ? -40 : 0, unsprungDeltaLb: o.id === "carbon-ceramic" ? -10 : 0 }));
  brakes.defaultOptionId = "brakes-stock-iron";
  const r = car({ brakes: "brakes-carbon-ceramic" }, {}, pack);
  assert.equal(r.totalWeightLb, 3260);
  assert.equal(r.unsprungCornerLb, 85);
  assert.equal(r.brakeStops[0].biteFactor, 0.78);
});

/* ---- boat ---- */
test("speedboat: 17-inch prop launches harder, 23-inch runs faster, at every boost level", () => {
  for (const boost of BOAT_OPTIONS.boost) {
    const [p17, p19, p23] = BOAT_OPTIONS.prop.map((prop) => boat({ prop, boost }));
    assert.ok(p17.holeShotZeroTo30Sec < p19.holeShotZeroTo30Sec && p19.holeShotZeroTo30Sec < p23.holeShotZeroTo30Sec, boost);
    assert.ok(p23.topSpeedMph > p19.topSpeedMph + 1 && p19.topSpeedMph > p17.topSpeedMph + 1, boost);
  }
  assert.equal(boat().peakHp, 250);
  assert.equal(boat().totalWeightLb, 2600);
});

test("speedboat: drag climbs to a hump with the bow up, then drops onto plane", () => {
  const r = boat();
  assert.equal(r.planingCurve[0].mph, 0);
  assert.equal(r.planingCurve.at(-1).mph, 75);
  const before = r.planingCurve.filter((p) => !p.onPlane);
  const humpPoint = before.reduce((a, b) => (b.dragLb > a.dragLb ? b : a));
  const after = r.planingCurve.filter((p) => p.mph > humpPoint.mph);
  assert.ok(after.some((p) => p.dragLb < humpPoint.dragLb * 0.98), "drag must fall after the hump");
  assert.ok(humpPoint.bowAngleDeg > r.planingCurve.at(-1).bowAngleDeg * 2);
});

test("trim tabs cut bow rise, bouncing and planing speed", () => {
  const a = boat();
  const b = boat({ trim: "hydraulic-trim-tabs" });
  assert.ok(b.peakBowRiseDeg < a.peakBowRiseDeg * 0.75);
  assert.ok(b.porpoiseAmplitudeDeg < a.porpoiseAmplitudeDeg * 0.4);
  assert.ok(b.planingThresholdMph < a.planingThresholdMph);
});

test("marine boost: supercharger launches best, turbo runs fastest but heat-soaks; cooled exhaust fixes it", () => {
  const [na, sc, turbo] = BOAT_OPTIONS.boost.map((boost) => boat({ boost }));
  assert.ok(sc.holeShotZeroTo30Sec < turbo.holeShotZeroTo30Sec && turbo.holeShotZeroTo30Sec < na.holeShotZeroTo30Sec);
  assert.ok(turbo.topSpeedMph > sc.topSpeedMph && sc.topSpeedMph > na.topSpeedMph);
  assert.ok(turbo.thermalRetentionPct < sc.thermalRetentionPct && sc.thermalRetentionPct < na.thermalRetentionPct);
  const cooled = boat({ boost: "marine-turbo", exhaust: "thru-hull-cooled" });
  assert.ok(cooled.thermalRetentionPct > turbo.thermalRetentionPct + 8 && cooled.topSpeedMph > turbo.topSpeedMph);
});

test("an untouched psi slider keeps each boost option's own pressure, and an untouched camber slider never nags", () => {
  const pack = carPack({}, { induction: [knob("boostTarget", 0, 30, 12, "psi")], suspension: [knob("camberDeg", -4, 0, -2, "deg")] });
  const psi = INDUCTIONS.slice(1).map((induction) => car({ induction }, {}, pack).peakBoostPsi);
  assert.deepEqual(psi, [12, 22, 16, 10]);
  assert.ok(!car({}, {}, pack).causeNotes.some((n) => n.id === "needs-coilovers"));
});

test("speedboat: a boat that cannot climb its bow wave never claims a planing top speed", () => {
  const heavy = { ...BOAT, specs: { ...BOAT.specs, dryWeightLb: src(3600), baseHp: src(200) } };
  const r = evaluateBoatBuild(heavy, build(heavy, { prop: "pitch-23-topspeed" }));
  assert.ok(r.holeShotZeroTo30Sec >= 60 && r.topSpeedMph < 30);
  const note = r.causeNotes.find((n) => n.id === "prop");
  assert.equal(note.sentiment, "warning");
  assert.match(note.headline, /taller/);
});

/* ---- both ---- */
test("every single swap explains itself in a note tied to its own slot", () => {
  for (const [pack, options] of [[RWD, CAR_OPTIONS], [FWD, CAR_OPTIONS], [BOAT, BOAT_OPTIONS]]) {
    const defaults = getDefaultSelections(pack).slots;
    for (const [id, ids] of Object.entries(options)) {
      for (const choice of ids) {
        const r = evaluateWorkshopBuild(pack, build(pack, { [id]: choice }), false);
        assert.equal(r.kind, pack.specs.kind);
        assertClean(r, `${pack.id}.${choice}`);
        assert.equal(new Set(r.causeNotes.map((n) => n.id)).size, r.causeNotes.length, "note ids must be unique");
        assert.equal(r.causeNotes.some((n) => n.id === id && n.slotId === id), choice !== defaults[id], `${id}=${choice}`);
      }
    }
  }
});

test("garbage in never gives NaN, Infinity or -0 out", () => {
  const bad = [NaN, Infinity, -Infinity, -1e12, 1e12, -0, undefined, null, "12", {}];
  for (const v of bad) {
    const tuning = { rideHeightIn: v, stiffness: v, camberDeg: v, boostTarget: v };
    for (const suspension of CAR_OPTIONS.suspension) {
      for (const induction of INDUCTIONS) assertClean(car({ suspension, induction }, tuning), `tuning ${String(v)}`);
    }
    const slots = Object.fromEntries([...Object.keys(CAR_OPTIONS), ...Object.keys(BOAT_OPTIONS)].map((k) => [k, v]));
    for (const pack of [RWD, BOAT]) assertClean(evaluateWorkshopBuild(pack, { slots, tuning }, v), `slots ${String(v)}`);

    const breakSpecs = (specs) => Object.fromEntries(Object.entries(specs).map(([k, x]) => [k, k === "kind" ? x : typeof x === "object" && !Array.isArray(x) ? { ...x, value: v } : v]));
    for (const pack of [RWD, FWD, BOAT]) {
      const broken = { ...pack, specs: breakSpecs(pack.specs), rig: { wheelRadiusM: v } };
      assertClean(evaluateWorkshopBuild(broken, build(pack, { induction: "big-single-turbo", boost: "marine-turbo" }), true), `specs ${String(v)}`);
    }
    const oddKnobs = carPack({}, { suspension: ["rideHeightIn", "stiffness", "camberDeg"].map((id) => knob(id, v, v, v, "")), induction: [knob("boostTarget", v, v, v, "x")] });
    assertClean(getDefaultSelections(oddKnobs), `knob defaults ${String(v)}`);
    assertClean(car({ suspension: "coilovers", induction: "twin-turbo" }, {}, oddKnobs), `knob spec ${String(v)}`);
  }
  for (const sel of [undefined, null, {}, { slots: null, tuning: null }]) {
    assertClean(evaluateCarBuild(RWD, sel, false), "no selections");
    assertClean(evaluateBoatBuild(BOAT, sel), "no selections");
  }
  for (const pack of [undefined, null, {}]) assertClean(evaluateWorkshopBuild(pack, { slots: {}, tuning: {} }, false), "no pack");
});

test("solvers stay pure: no Three.js, no Builder imports, same answer every time", () => {
  for (const file of ["carPhysics.ts", "boatPhysics.ts"]) {
    const text = fs.readFileSync(new URL(`../src/systems/mod-workshop/${file}`, import.meta.url), "utf8");
    const from = [...text.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    assert.ok(from.every((f) => f === "./types" || f === "./carPhysics"), `${file} imports ${from}`);
  }
  assert.deepEqual(car({ induction: "twin-turbo" }), car({ induction: "twin-turbo" }));
});

console.log(`\n${passed} passed`);
