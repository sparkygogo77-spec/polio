// No server. node tests/peep-eye.mjs
// Covers: src/features/models/held/place.ts
// 🎯 PEEPEYE (J's M16 picture, 23 Dec 2026): "In your hands", a long gun's closed rear ring comes close to the eye and stays dead
// centre; scoped guns, open notches and pistols keep their distance; J's saved ADS sliders still move it.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./lib/ts-resolve.mjs";

const { gunFit } = await import("../src/features/models/held/fit.ts");
const { sightLine, setPose, defaultAds, placeGun, posePreviewGun, previewEye, PEEP_EYE } = await import("../src/features/models/held/place.ts");
const { previewAdsPersp, solveAdsPerspective, solveAdsOptics } = await import("../src/features/play/adsViewmodelRules.ts");
const near = (got, want, what, by = 1e-3) => assert.ok(Math.abs(got - want) <= by, `${what}: ${got} should be ${want}`);

/** A gun of boxes: a stock behind, a receiver, a front post, and the rear sight asked for. */
function gun({ long = true, rear = "ring", optic = false, stock = true } = {}) {
  const root = new THREE.Group(), k = long ? 1 : 0.3;
  const box = (name, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  box("receiver", 0, 0, 0, 0.7 * k, 0.05, 0.03);
  if (rear === "ring") { box("sight_rear", -0.1 * k, 0.035, 0, 0.01, 0.014, 0.03); box("sight_rear", -0.1 * k, 0.067, 0, 0.01, 0.006, 0.03); for (const z of [-0.012, 0.012]) box("sight_rear", -0.1 * k, 0.053, z, 0.01, 0.024, 0.006); }
  else { box("sight_rear", -0.1 * k, 0.03, 0, 0.01, 0.01, 0.03); for (const z of [-0.012, 0.012]) box("sight_rear", -0.1 * k, 0.045, z, 0.01, 0.02, 0.006); }
  if (stock) box("stock", -0.45 * k, -0.02, 0, 0.2 * k, 0.08, 0.03);
  box("sight_front", 0.3 * k, 0.04, 0, 0.005, 0.03, 0.004);
  if (optic) box(optic === true ? "scope" : optic, 0, 0.08, 0, 0.1, 0.04, 0.04);
  root.updateMatrixWorld(true);
  const b = (o) => { const s = new THREE.Box3().setFromObject(o); return { min: s.min.toArray(), max: s.max.toArray() }; };
  const union = (n) => { const s = new THREE.Box3(); root.children.filter((c) => c.name === n).forEach((c) => s.union(new THREE.Box3().setFromObject(c))); return { min: s.min.toArray(), max: s.max.toArray() }; };
  return { root, fit: gunFit(b(root), { sight_rear: union("sight_rear"), sight_front: union("sight_front") }) };
}
/** Where the sight sits in the view: x and y off centre, and how far ahead of the eye. */
function aimed({ root, fit }, { aim = 1, kick, own } = {}) {
  const group = new THREE.Group(), holder = new THREE.Group(); group.add(holder); holder.add(root);
  const e = aim * aim * (3 - 2 * aim);
  placeGun(holder, fit, e, kick); posePreviewGun(group, holder, root, fit, 0, aim, own);
  group.updateMatrixWorld(true);
  const p = holder.localToWorld(sightLine(root, fit).point);
  return { x: p.x, y: p.y, eye: -p.z, scale: holder.scale.x };
}

// 1. The ring comes to PEEP_EYE, dead centre; the way up is smooth and never passes it.
const ring = gun();
let a = aimed(ring);
near(a.eye, PEEP_EYE, "a ring's eye distance", 0.005); near(a.x, 0, "ring across"); near(a.y, 0, "ring up");
let last = Infinity;
for (let aim = 0.5; aim <= 1.0001; aim += 0.05) { const s = aimed(ring, { aim: Math.min(1, aim) }); assert.ok(s.eye <= last + 1e-6 && s.eye > 0.12, `coming up at ${aim.toFixed(2)}: ${s.eye}`); last = s.eye; }
console.log("ok  a long gun's ring comes to", PEEP_EYE, "m, dead centre");

// 2. Nothing else moves: an open notch, an optic, a pistol with a ring, and a ring gun wearing a sight of yours.
for (const [name, g, own] of [["open notch", gun({ rear: "notch" })], ["optic over a ring", gun({ optic: true })], ["pistol with a ring", gun({ long: false })], ["Ray Gun: long, a ring, no stock", gun({ stock: false })], ["a sight put on a ring gun", gun(), { dot: true }]]) {
  const s = aimed(g, { own });
  assert.ok(s.eye > 0.35, `${name} came closer: ${s.eye}`); near(s.x, 0, name + " across"); near(s.y, 0, name + " up");
}
console.log("ok  open notches, optics, pistols, Ray Guns and worn sights keep their distance");

// 3. The kick still pushes it back, and never into the eye.
const kicked = aimed(ring, { kick: { pitch: 2, back: 0.02, up: 0.01, roll: 0 } });
near(a.eye - kicked.eye, 0.02, "the kick's push", 0.006);
assert.ok(aimed(ring, { kick: { pitch: 6, back: 0.2, up: 0.03, roll: 2 } }).eye >= 0.12 - 1e-6, "a hard kick stops before the eye");
console.log("ok  the kick is kept, and stops 12 cm from the eye");

// 4. J's own saved numbers win: ADS Reach (all guns) and this gun's Distance, + farther, as in Play.
setPose("ads", { ...defaultAds, reach: 20 }); near(aimed(ring).eye, a.eye + 0.2, "Reach 20");
setPose("ads", { ...defaultAds, reach: -50 }); near(aimed(ring).eye, 0.12, "Reach -50 stops at 12 cm", 0.006);
setPose("ads"); near(aimed(ring).eye, a.eye, "Reset ADS");
near(aimed(ring, { own: { adsDist: 0.1 } }).eye, a.eye + 0.1, "Distance 0.10");
console.log("ok  the saved Reach and Distance sliders move it from there");

// 5. The whole of what the view does (view.ts: the same calls in the same order), rear shrink and saved numbers in: nothing is added twice.
function inView(g, name, tune = {}, dot = false) {
  const { peep, eye } = previewEye(g.root, g.fit, tune.adsDist, dot), persp = previewAdsPersp(tune, name, sightLine(g.root, g.fit).hasOptic, peep);
  const { fov, extraDist } = solveAdsPerspective(70, eye, persp, 1);
  return { ...aimed(g, { own: { adsDist: tune.adsDist, extraDist, dot } }), fov, extraDist };
}
/** Where a gun that is not a ring rifle was before this: held at 0.52 or 0.8 m, and pushed off by its rear shrink. */
function before(g, persp) {
  const hold = g.fit.long ? 0.52 : 0.8, p = sightLine(g.root, g.fit).point;
  return hold + (p.x - g.fit.sight[0]) * g.fit.scale + 0.8 * persp * hold;
}
const M16 = "M16A2", m16 = inView(ring, M16);
near(m16.eye, PEEP_EYE, "M16, sliders at default", 0.005); near(m16.fov, 70, "M16's lens at default");
/* Reach and Distance: as far as Play moves the same gun with the same Rear shrink. */
const play = (adsDist, adsPersp) => solveAdsOptics({ baseFov: 61.6, gun: "m16", long: true, name: M16, adsDist, adsPersp, aimBlend: 1 }).finalDist;
for (const persp of [0, 0.5]) {
  const from = inView(ring, M16, { adsPersp: persp }).eye;
  setPose("ads", { ...defaultAds, reach: 20 }); near(inView(ring, M16, { adsPersp: persp }).eye - from, play(0.2, persp) - play(0, persp), `Reach 20 at Rear shrink ${persp}`); setPose("ads");
  near(inView(ring, M16, { adsPersp: persp, adsDist: 0.1 }).eye - from, play(0.1, persp) - play(0, persp), `Distance 0.10 at Rear shrink ${persp}`);
}
setPose("ads", { ...defaultAds, reach: 20 }); near(inView(ring, M16).eye, m16.eye + 0.2, "Reach 20, gun never tuned"); setPose("ads");
setPose("ads", { ...defaultAds, size: 30 }); near(inView(ring, M16).eye, m16.eye, "Size 30 keeps the distance"); setPose("ads");
for (const [name, g, persp, dot] of [["M4A1 red dot", gun({ optic: "red_dot" }), 0], ["DSR 50 sniper scope", gun({ optic: "scope" }), 0], ["M1911 pistol", gun({ long: false }), 0.42],
  ["Ray Gun", gun({ stock: false }), 0.42], ["M16A2", gun(), 0.74, true]]) {
  assert.equal(previewEye(g.root, g.fit, 0, dot).peep, false, name);
  near(inView(g, name, {}, dot).eye, before(g, persp), name + (dot ? " with a dot put on" : "") + " unchanged");
}
console.log("ok  in the view: M16 17 cm at default, Reach and Distance as in Play, red dot, scope, pistol, Ray Gun and worn dot unchanged");

// 6. The real files, where this PC has them.
const library = process.env.LANTERN_LIVE ?? "C:/Users/Josh/Documents/LanternLive";
globalThis.self = globalThis; globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
for (const [file, close] of [["neon-foundry/neon_gun_m16a2_c131_bo_v2.glb", true], ["exp-anim-v1/gun_vector_cqb_anim_v1.glb", false], ["neon-foundry/opus56low_gun_dsr50_p3.glb", false], ["neon-foundry/opus56low_gun_b23r_p3.glb", false], ["exp-anim-v1/gun_stg44_anim_v1.glb", false], ["neon-foundry/opus56low_gun_raygun_classic_p3.glb", false]]) {
  const at = join(library, file); if (!existsSync(at)) { console.log("SKIP missing", file); continue; }
  const { scene: root } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(at)).buffer, "");
  root.updateMatrixWorld(true);
  const b = (o) => { if (!o) return undefined; const s = new THREE.Box3().setFromObject(o); return { min: s.min.toArray(), max: s.max.toArray() }; }, part = (n) => b(root.getObjectByName("g_" + n) ?? root.getObjectByName(n));
  const s = aimed({ root, fit: gunFit(b(root), { sight_rear: part("sight_rear"), sight_front: part("sight_front") }) });
  console.log("ok ", file, "eye", s.eye.toFixed(3), "m, scale", s.scale);
  near(s.x, 0, file); near(s.y, 0, file); if (close) near(s.eye, PEEP_EYE, file, 0.005); else assert.ok(s.eye > 0.35, `${file} came closer: ${s.eye}`);
}
console.log("PASS peep eye");
