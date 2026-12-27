#!/usr/bin/env node
/**
 * 🏁 UNIVERSAL MOD WORKSHOP — the four real vehicle packs
 * Run: node tests/sys-mod-workshop-packs.mjs
 * Checks the data against the real solver: every part, preset and slider must resolve, run and change something.
 */
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const { WORKSHOP_PACKS, getWorkshopPackById } = await import("../src/systems/mod-workshop/packs.ts");
const { getDefaultSelections } = await import("../src/systems/mod-workshop/carPhysics.ts");
const { evaluateWorkshopBuild } = await import("../src/systems/mod-workshop/boatPhysics.ts");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

const KINDS = {
  cars: {
    induction: ["na", "small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"],
    brakes: ["stock-iron", "slotted-big-brake", "carbon-ceramic"],
    tires: ["street-all-season", "summer-hp", "semi-slick"],
    suspension: ["stock", "sport-springs", "coilovers"],
    differential: ["open", "helical-lsd", "clutch-2way-lsd"],
    cooling: ["stock", "big-fmic-radiator"],
    exhaust: ["stock", "high-flow-exhaust"],
    aero: ["stock", "track-aero"],
  },
  boats: {
    prop: ["pitch-17-holeshot", "pitch-19-balanced", "pitch-23-topspeed"],
    boost: ["na", "marine-supercharger", "marine-turbo"],
    trim: ["fixed-hull", "hydraulic-trim-tabs"],
    exhaust: ["wet-stock", "thru-hull-cooled"],
  },
};
const STOCK_FIELD = { induction: "stockInduction", brakes: "stockBrakes", tires: "stockTires", suspension: "stockSuspension", differential: "stockDiff", cooling: "stockCooling", exhaust: "stockExhaust", aero: "stockAero", prop: "stockProp", boost: "stockBoost", trim: "stockTrim" };
const CAR_KNOBS = ["boostTarget", "camberDeg", "rideHeightIn", "stiffness"];

function assertClean(value, path) {
  if (typeof value === "number") assert.ok(Number.isFinite(value), `${path} is ${value}`);
  else if (typeof value === "string") assert.ok(!/NaN|Infinity|undefined|null/.test(value), `${path}: "${value}"`);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) assertClean(v, `${path}.${k}`);
}
const withBuild = (pack, slots = {}, tuning = {}) => {
  const base = getDefaultSelections(pack);
  return { slots: { ...base.slots, ...slots }, tuning: { ...base.tuning, ...tuning } };
};
function run(pack, build, label) {
  const reports = [false, true].map((wet) => evaluateWorkshopBuild(pack, build, wet));
  for (const r of reports) {
    assertClean(r, `${pack.id} ${label}`);
    assert.ok(r.peakHp > 0 && r.totalWeightLb > 0, `${pack.id} ${label}: no power or weight`);
  }
  return reports[0];
}
const cars = WORKSHOP_PACKS.filter((p) => p.category === "cars");
const boat = WORKSHOP_PACKS[3];

console.log("Universal Mod Workshop packs — data checks");

test("the four vehicles are listed in the agreed order and can be found by id", () => {
  assert.deepEqual(WORKSHOP_PACKS.map((p) => p.id), ["corvette-v8", "civic-type-r", "bmw-335i-2011", "speedboat-18"]);
  for (const p of WORKSHOP_PACKS) assert.equal(getWorkshopPackById(p.id), p);
  assert.equal(getWorkshopPackById("nope"), undefined);
});

test("each vehicle is the one J asked for", () => {
  const [vette, civic, bmw] = WORKSHOP_PACKS;
  assert.deepEqual([vette.specs.drivetrain, civic.specs.drivetrain, bmw.specs.drivetrain], ["RWD", "FWD", "RWD"]);
  assert.deepEqual(WORKSHOP_PACKS.map((p) => p.rig.engine.layout), ["v8-90", "i4-transverse", "i6-longitudinal", "marine-v8"]);
  assert.equal(civic.specs.stockDiff, "helical-lsd");
  assert.equal(bmw.yearLabel, "2011");
  assert.equal(bmw.rig.bodyColor, "#b91c1c", "the BMW must be red");
  assert.ok(bmw.rig.parts.filter((p) => p.rigGroup === "bodyShell" && p.color === "#b91c1c").length > 40, "the BMW's panels must actually be painted red");
  assert.ok(civic.rig.parts.some((p) => p.id.startsWith("caliper-stock-iron") && p.color === "#dc2626"), "red factory calipers");
  assert.equal(civic.rig.parts.filter((p) => /^tip-stock-\d$/.test(p.id)).length, 3, "triple exhaust");
  assert.equal(boat.specs.lengthFt.value, 18);
});

test("slots, options and sliders use exactly the ids the physics reads", () => {
  for (const p of WORKSHOP_PACKS) {
    const kinds = KINDS[p.category];
    assert.deepEqual(p.slots.map((s) => s.id), Object.keys(kinds), p.id);
    for (const s of p.slots) {
      assert.deepEqual(s.options.map((o) => o.id), kinds[s.id], `${p.id} ${s.id}`);
      assert.equal(s.defaultOptionId, p.specs[STOCK_FIELD[s.id]], `${p.id} ${s.id}: default part must be the stock part`);
      for (const o of s.options) assert.equal(o.slotId, s.id);
      assert.equal(s.options.find((o) => o.id === s.defaultOptionId).massDeltaLb, 0, `${p.id} ${s.id}: the stock part adds no weight`);
    }
    const knobs = p.slots.flatMap((s) => s.knobs ?? []);
    assert.deepEqual(knobs.map((k) => k.id).sort(), p.category === "cars" ? CAR_KNOBS : [], p.id);
    for (const k of knobs) assert.ok(k.min < k.max && k.step > 0 && k.defaultValue >= k.min && k.defaultValue <= k.max, `${p.id} ${k.id}`);
  }
});

test("every part has plain copy: what you feel and what the catch is", () => {
  const jargon = /\b(IAT|FMIC|LSD|NVH|compressor map|wastegate|downforce|deadrise|unsprung|parasitic|volumetric|intercooler|porpois\w*|hysteresis)\b/i;
  for (const p of WORKSHOP_PACKS) for (const s of p.slots) {
    assert.ok(s.plainWhatItDoes.length > 25 && !jargon.test(s.plainWhatItDoes), `${p.id} ${s.id}`);
    for (const k of s.knobs ?? []) assert.ok(k.plainTip.length > 25 && !jargon.test(k.plainTip), `${p.id} ${k.id}`);
    for (const o of s.options) for (const text of [o.plainSummary, o.tradeoff]) {
      assert.ok(text.length > 20 && /[.]$/.test(text), `${p.id} ${o.id}: "${text}"`);
      assert.ok(!jargon.test(text), `${p.id} ${o.id} uses jargon: "${text}"`);
    }
  }
});

test("the untouched build matches the vehicle's own numbers", () => {
  for (const p of WORKSHOP_PACKS) {
    const r = run(p, getDefaultSelections(p), "factory");
    assert.ok(Math.abs(r.peakHp - p.specs.baseHp.value) <= 3, `${p.id}: ${r.peakHp} hp`);
    assert.equal(r.totalWeightLb, (p.specs.curbWeightLb ?? p.specs.dryWeightLb).value);
    const factory = p.presets[0];
    assert.equal(factory.id, "factory");
    assert.deepEqual({ slots: factory.selections, tuning: factory.tuning }, getDefaultSelections(p), `${p.id} factory preset`);
  }
});

test("every combination of parts gives real numbers", () => {
  let count = 0;
  for (const p of WORKSHOP_PACKS) {
    // All pairs of parts across all slots, on top of factory: catches clashes without running every full build.
    for (const [i, a] of p.slots.entries()) for (const x of a.options) for (const b of p.slots.slice(i)) for (const y of b.options) {
      run(p, withBuild(p, { [a.id]: x.id, [b.id]: y.id }), `${x.id}+${y.id}`);
      count++;
    }
  }
  assert.ok(count > 500);
});

test("every swap changes what the vehicle does, not only its picture", () => {
  for (const p of WORKSHOP_PACKS) {
    const numbers = (r) => JSON.stringify({ ...r, causeNotes: [] });
    const factory = numbers(run(p, getDefaultSelections(p), "factory"));
    for (const s of p.slots) for (const o of s.options) {
      if (o.id !== s.defaultOptionId) assert.notEqual(numbers(run(p, withBuild(p, { [s.id]: o.id }), o.id)), factory, `${p.id} ${o.id} does nothing`);
    }
  }
});

test("claims made in the copy match the solver", () => {
  const swap = (p, slots, wet = false) => evaluateWorkshopBuild(p, withBuild(p, slots), wet);
  for (const p of cars) {
    const by = Object.fromEntries(KINDS.cars.induction.map((k) => [k, swap(p, { induction: k })]));
    assert.equal(Math.max(...Object.values(by).map((r) => r.peakHp)), by["big-single-turbo"].peakHp, `${p.id}: big turbo pulls hardest`);
    assert.equal(Math.max(...Object.values(by).map((r) => r.totalWeightLb)), by.supercharger.totalWeightLb, `${p.id}: supercharger is heaviest`);
    if (p.specs.stockInduction !== "na") assert.ok(by.supercharger.peakHp < p.specs.baseHp.value, `${p.id}: copy says the supercharger makes less than the factory turbo`);
    assert.ok(swap(p, { brakes: "carbon-ceramic" }).sixtyToZeroColdFt > swap(p, {}).sixtyToZeroColdFt + 10, `${p.id}: cold carbon brakes stop longer`);
    assert.ok(swap(p, { tires: "semi-slick" }, true).peakCornerG < swap(p, { tires: "street-all-season" }, true).peakCornerG, `${p.id}: track tyres are worse in the wet`);
  }
  const stock = swap(boat, {});
  const tall = swap(boat, { prop: "pitch-23-topspeed" });
  assert.ok(tall.holeShotZeroTo30Sec > stock.holeShotZeroTo30Sec + 1 && tall.topSpeedMph > stock.topSpeedMph && tall.topSpeedMph < stock.topSpeedMph + 5);
  assert.ok(swap(boat, { trim: "hydraulic-trim-tabs" }).peakBowRiseDeg < stock.peakBowRiseDeg);
});

test("presets pick real parts, stay inside the sliders, and run", () => {
  for (const p of WORKSHOP_PACKS) {
    const knobs = Object.fromEntries(p.slots.flatMap((s) => s.knobs ?? []).map((k) => [k.id, k]));
    assert.ok(p.presets.length >= 3);
    for (const preset of p.presets) {
      assert.deepEqual(Object.keys(preset.selections).sort(), p.slots.map((s) => s.id).sort(), preset.id);
      for (const s of p.slots) assert.ok(s.options.some((o) => o.id === preset.selections[s.id]), `${p.id} ${preset.id} ${s.id}`);
      assert.deepEqual(Object.keys(preset.tuning).sort(), Object.keys(knobs).sort());
      for (const [id, v] of Object.entries(preset.tuning)) assert.ok(v >= knobs[id].min && v <= knobs[id].max, `${preset.id} ${id}`);
      run(p, { slots: preset.selections, tuning: preset.tuning }, preset.id);
    }
  }
});

test("sliders run at both ends and really move something once the right part is fitted", () => {
  const reads = { boostTarget: "peakHp", rideHeightIn: "rideHeightDeltaIn", stiffness: "rollDegPerG", camberDeg: "camberDeg" };
  for (const p of cars) for (const k of p.slots.flatMap((s) => s.knobs ?? [])) {
    for (const induction of KINDS.cars.induction) for (const suspension of KINDS.cars.suspension) for (const v of [k.min, k.defaultValue, k.max]) {
      run(p, withBuild(p, { induction, suspension }, { [k.id]: v }), `${k.id}=${v}`);
    }
    const [lo, hi] = [k.min, k.max].map((v) => run(p, withBuild(p, { induction: "twin-turbo", suspension: "coilovers" }, { [k.id]: v }), k.id)[reads[k.id]]);
    assert.notEqual(lo, hi, `${p.id} ${k.id} is a dead slider`);
  }
});

test("every option shows its own parts on the 3D model", () => {
  for (const p of WORKSHOP_PACKS) {
    const slots = Object.fromEntries(p.slots.map((s) => [s.id, s]));
    for (const part of p.rig.parts) {
      if (part.slotId) assert.ok(slots[part.slotId], `${p.id} ${part.id}: unknown slot ${part.slotId}`);
      if (!part.onlyVariants) continue;
      assert.ok(part.slotId && part.onlyVariants.length, `${p.id} ${part.id}: a swappable part needs a slot`);
      for (const v of part.onlyVariants) assert.ok(slots[part.slotId].options.some((o) => o.visualVariant === v), `${p.id} ${part.id}: unknown variant ${v}`);
    }
    for (const s of p.slots) for (const o of s.options) {
      assert.ok(p.rig.parts.some((part) => part.slotId === s.id && part.onlyVariants?.includes(o.visualVariant)), `${p.id} ${s.id}/${o.id} has nothing to look at`);
    }
  }
});

test("3D parts are clean: unique ids, real sizes, real colours, sensible size overall", () => {
  for (const p of WORKSHOP_PACKS) {
    const { parts, lengthM, widthM } = p.rig;
    assertClean(p.rig, `${p.id} rig`);
    assert.equal(new Set(parts.map((x) => x.id)).size, parts.length, `${p.id} has duplicate part ids`);
    for (const x of parts) {
      assert.ok(x.size.every((n) => n > 0), `${p.id} ${x.id} has no size`);
      assert.match(x.color, /^#[0-9a-f]{6}$/i, `${p.id} ${x.id}`);
      assert.ok(Math.abs(x.position[0]) < widthM && Math.abs(x.position[2]) < lengthM, `${p.id} ${x.id} floats away from the vehicle`);
    }
    assert.ok(parts.some((x) => x.transparentShell) && parts.some((x) => x.rigGroup === "engineBlock"));
    assert.ok(parts.some((x) => x.glowRole === "turbo"), `${p.id} has no glowing turbo`);
    if (p.category === "cars") for (const role of ["brakeFront", "brakeRear", "intercooler"]) assert.ok(parts.some((x) => x.glowRole === role), `${p.id} ${role}`);
  }
});

test("the hood or hatch swings up, and the engine has the right cylinders", () => {
  for (const p of WORKSHOP_PACKS) {
    const e = p.rig.engine;
    const cover = p.rig.parts.filter((x) => x.rigGroup === "cover");
    assert.ok(cover.length > 0, p.id);
    const turn = (e.coverOpenAngleDeg * Math.PI) / 180;
    for (const x of cover) {
      const [dy, dz] = [x.position[1] - e.coverHinge[1], x.position[2] - e.coverHinge[2]];
      assert.ok(dy * Math.cos(turn) - dz * Math.sin(turn) > dy - 1e-6, `${p.id} ${x.id} opens downward`);
    }
    assert.equal(e.firingOrderDeg.length, e.cylinders);
    const step = 720 / e.cylinders;
    assert.deepEqual([...e.firingOrderDeg].sort((a, b) => a - b), Array.from({ length: e.cylinders }, (_, i) => i * step), `${p.id} firing order`);
  }
});

test("the Corvette leaves the factory with its geared limited-slip; the open one is a cheaper step down", () => {
  const vette = WORKSHOP_PACKS[0];
  const slot = vette.slots.find((s) => s.id === "differential");
  assert.equal(vette.specs.stockDiff, "helical-lsd");
  assert.equal(slot.defaultOptionId, "helical-lsd");
  assert.equal(vette.presets[0].selections.differential, "helical-lsd");
  const open = slot.options.find((o) => o.id === "open");
  assert.ok(open.massDeltaLb < 0 && /budget/i.test(open.name), "open is the lighter budget part");
  const factory = run(vette, getDefaultSelections(vette), "factory").zeroToSixtySec;
  assert.ok(Math.abs(factory - 3.89) < 0.05, `factory 0-60 is ${factory}`);
  assert.ok(run(vette, withBuild(vette, { differential: "open" }), "open").zeroToSixtySec > factory);
});

/** Rows of the turn matrix for a part's XYZ rotation (same order the 3D bay uses). */
const turnOf = ([x, y, z] = [0, 0, 0]) => {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [[c * e, -c * f, d], [a * f + b * e * d, a * e - b * f * d, -b * c], [b * f - a * e * d, b * e + a * f * d, a * c]];
};
const AXES = [0, 1, 2];
const INCH = 0.0254;

test("wheel arches leave room for the tyre when the car is lowered", () => {
  // The height slider's own tip says the wheels run out of room past 1.6"; the bodywork must allow that and a bit more.
  const ROOM_IN = 2;
  for (const p of cars) {
    const drops = [run(p, withBuild(p, { suspension: "sport-springs" }), "springs"), ...p.presets.map((b) => run(p, { slots: b.selections, tuning: b.tuning }, b.id))].map((r) => -r.rideHeightDeltaIn);
    assert.ok(Math.max(...drops) > 1 && Math.max(...drops) < ROOM_IN, `${p.id}: a preset is lowered ${Math.max(...drops)} in`);
    const tyres = p.rig.parts.filter((x) => x.id.startsWith("tyre-"));
    const panels = p.rig.parts.filter((x) => x.rigGroup === "bodyShell" && /^(side-low|side-high|arch|sill|door-seam)-/.test(x.id));
    assert.ok(tyres.length === 12 && panels.some((x) => x.id.startsWith("arch-")));
    for (const x of panels) {
      const m = turnOf(x.rotation);
      for (const sx of [-1, 1]) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        const local = [sx, i / 4, j / 4].map((k, n) => (k * x.size[n]) / 2);
        const [y, z] = [1, 2].map((r) => x.position[r] + AXES.reduce((sum, n) => sum + m[r][n] * local[n], 0));
        for (const t of tyres) {
          const gap = Math.hypot(y - ROOM_IN * INCH - t.position[1], z - t.position[2]) - t.size[0] / 2;
          assert.ok(gap > 0, `${p.id}: ${x.id} cuts ${(-gap * 1000).toFixed(0)} mm into ${t.id} when lowered ${ROOM_IN} in`);
        }
      }
    }
  }
});

/** How far along a ray a part is hit, or Infinity. */
function rayHit(part, eye, dir, drop) {
  const m = turnOf(part.rotation);
  const from = AXES.map((i) => eye[i] - part.position[i] + (i === 1 ? drop : 0));
  const [o, d] = [from, dir].map((v) => AXES.map((i) => AXES.reduce((sum, r) => sum + m[r][i] * v[r], 0) / (part.size[i] / 2)));
  let [near, far] = [1e-6, Infinity];
  const clip = (a, b) => { near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); };
  const round = (axes) => {
    const dot = (u, v) => axes.reduce((sum, i) => sum + u[i] * v[i], 0);
    const [a, b] = [dot(d, d), dot(o, d)];
    const k = b * b - a * (dot(o, o) - 1);
    if (k < 0) far = -1;
    else clip((-b - Math.sqrt(k)) / a, (-b + Math.sqrt(k)) / a);
  };
  const flat = (i) => clip((-1 - o[i]) / d[i], (1 - o[i]) / d[i]);
  if (part.primitive === "sphere") round(AXES);
  else if (part.primitive === "cylinder") { round([0, 2]); flat(1); } else AXES.forEach(flat);
  return near <= far ? near : Infinity;
}

test("the differential can be seen and clicked from its own camera view", () => {
  for (const p of cars) {
    const slot = p.slots.find((s) => s.id === "differential");
    const { position: eye, target } = p.cameraPresets.find((c) => c.id === slot.cameraPresetId);
    assert.ok(eye[1] >= 0.07, `${p.id}: the 3D bay keeps the camera 7 cm off the floor`);
    for (const preset of p.presets) for (const { id: diff } of slot.options) {
      const slots = { ...preset.selections, differential: diff };
      const drop = -run(p, { slots, tuning: preset.tuning }, preset.id).rideHeightDeltaIn * INCH;
      const fitted = p.rig.parts.filter((x) => !/glass/.test(x.id) && (!x.onlyVariants || x.onlyVariants.includes(p.slots.find((s) => s.id === x.slotId).options.find((o) => o.id === slots[x.slotId]).visualVariant)));
      const hit = (x, dir) => rayHit(x, eye, dir, /Wheels|brakes|suspension/.test(x.rigGroup) ? 0 : drop);
      const ahead = AXES.map((i) => target[i] - eye[i]);
      const flatLen = Math.hypot(ahead[0], ahead[2]);
      const across = [ahead[2] / flatLen, 0, -ahead[0] / flatLen];
      const len = Math.hypot(...ahead);
      const up = [across[1] * ahead[2] - across[2] * ahead[1], across[2] * ahead[0] - across[0] * ahead[2], across[0] * ahead[1] - across[1] * ahead[0]].map((v) => Math.abs(v) < 1e-12 ? 0 : v / len);
      let [aimed, clear] = [0, 0];
      const blockers = new Set();
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        // The tiny nudge keeps rays off exact part edges.
        const dir = AXES.map((n) => ahead[n] + across[n] * (i * 0.04 + 0.001) + up[n] * (j * 0.04 + 0.001));
        const mine = Math.min(...fitted.filter((x) => x.slotId === "differential").map((x) => hit(x, dir)));
        if (mine === Infinity) continue;
        aimed++;
        const first = fitted.find((x) => x.slotId !== "differential" && hit(x, dir) < mine);
        if (first) blockers.add(first.id);
        else clear++;
      }
      assert.ok(aimed > 20, `${p.id}: the view is not aimed at the differential`);
      assert.ok(clear / aimed > 0.7, `${p.id} ${preset.id} ${diff}: only ${Math.round((100 * clear) / aimed)}% clickable, behind ${[...blockers].join(", ")}`);
    }
  }
});

test("camera views exist, and engine-bay parts ask for the cover to open", () => {
  for (const p of WORKSHOP_PACKS) {
    const views = Object.fromEntries(p.cameraPresets.map((c) => [c.id, c]));
    assert.ok(views.hero);
    for (const s of p.slots) {
      assert.ok(views[s.cameraPresetId], `${p.id} ${s.id}: no view ${s.cameraPresetId}`);
      if (s.needsCoverOpen) assert.equal(views[s.cameraPresetId].openCover, true, `${p.id} ${s.id}`);
    }
  }
});

test("pack files are plain data: no Three.js, no Builder code, only ./types.ts", () => {
  const dir = new URL("../src/systems/mod-workshop/", import.meta.url);
  for (const f of ["corvettePack.ts", "civicTypeRPack.ts", "bmw335iPack.ts", "speedboatPack.ts", "packs.ts"]) {
    const src = fs.readFileSync(new URL(f, dir), "utf8");
    const imports = [...src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
    const allowed = f === "packs.ts" ? /^\.\/(types|\w+Pack)\.ts$/ : /^\.\/types\.ts$/;
    assert.ok(imports.length > 0);
    for (const i of imports) assert.match(i, allowed, `${f} imports ${i}`);
  }
});

console.log(`\n${passed} checks passed`);
