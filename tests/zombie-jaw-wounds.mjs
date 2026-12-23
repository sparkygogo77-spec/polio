// Covers: src/features/zombies/figure.ts, src/features/play/woundRules.ts, src/features/play/wounds.ts, src/features/play/nightMobs.ts
// No server. node tests/zombie-jaw-wounds.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as T from "three";

register("./lib/ts-resolve-hooks.mjs", import.meta.url);
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
const { zombieFigure, poseFigure } = await import("../src/features/zombies/figure.ts");
const { allowsLimbSever, roundOf, zoneOf } = await import("../src/features/play/woundRules.ts");
const { Wounds } = await import("../src/features/play/wounds.ts");
const { NightPack, NIGHT_MOB_SPAWN_EGGS } = await import("../src/features/play/nightMobs.ts");

const NAMES = ["head", "jaw", "body", "arm_l", "arm_r", "hand_l", "hand_r", "leg_l", "leg_r"];
const meshOf = (pivot) => pivot.children.find((o) => o.isMesh);
const dir = new T.Vector3(0, 0, -1);
/** A round straight into the front of a part. */
function shoot(w, root, mesh, gun, name = "zombie", alive) {
  root.updateMatrixWorld(true);
  const n = new T.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
  const at = mesh.localToWorld(new T.Vector3(0, 0, 0)), way = n.clone().negate();
  const hit = new T.Raycaster(at.clone().addScaledVector(n, 3), way).intersectObject(mesh, false)[0];
  assert.ok(hit, `ray meets ${mesh.name}`);
  return w.strike({ id: "z", root, name, alive }, hit, way, roundOf(gun));
}
const holesOn = (o) => o.children.filter((c) => c.name === "wound_hole");
/** How wide a hole looks, and how deep it goes, in blocks (measured in its own frame). */
function sizeOf(hole) {
  const box = new T.Box3();
  for (const m of hole.children) { m.updateMatrix(); m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix)); }
  const s = box.getSize(new T.Vector3());
  return { wide: Math.max(s.x, s.y), deep: -box.min.z };
}
const walk = (f, by = {}) => poseFigure(f, { tier: "walk", moved: 0.02, t: 1, ...by });

test("every part has a name on its pivot and its mesh", () => {
  const f = zombieFigure(0.4);
  for (const n of NAMES) {
    const pivot = f.root.getObjectByName(n);
    assert.ok(pivot && !pivot.isMesh, n);
    assert.equal(meshOf(pivot)?.name, n);
  }
  assert.equal(f.jaw.parent, f.head); assert.equal(f.handL.parent, f.armL);
});

test("the jaw hangs open under a separate cranium, and its chin swings down", () => {
  const f = zombieFigure(0.4), size = (o) => { const p = meshOf(o).geometry.parameters; return [p.width, p.height, p.depth]; };
  assert.deepEqual(size(f.head), [0.5, 0.34, 0.5]); assert.deepEqual(size(f.jaw), [0.46, 0.16, 0.46]);
  for (const seed of [0, 0.2, 0.5, 0.77, 1]) for (const t of [0, 1, 2.5, 4]) {
    const z = zombieFigure(seed);
    assert.ok(z.jaw.rotation.x >= 0.28 && z.jaw.rotation.x <= 0.38);
    walk(z, { t });
    assert.ok(z.jaw.rotation.x >= 0.28 && z.jaw.rotation.x <= 0.38, `${z.jaw.rotation.x}`);
  }
  const chin = () => { f.root.updateMatrixWorld(true); return f.head.worldToLocal(meshOf(f.jaw).localToWorld(new T.Vector3(0, 0.08, 0.23))).y; };
  const open = chin(); f.jaw.rotation.x = 0; const shut = chin();
  assert.ok(shut - open > 0.1, `gap at the front ${shut - open}`);
});

test("pose options: jaw, head, limp, clip, and each zombie its own way", () => {
  const f = zombieFigure(0.4);
  walk(f); const rest = f.jaw.rotation.x, head = f.head.rotation.x;
  walk(f, { jawDrop: 1 }); assert.ok(f.jaw.rotation.x > rest + 0.4);
  walk(f, { headSnap: 0.5 }); assert.ok(Math.abs(f.head.rotation.x - (head - 0.5)) < 1e-9);
  walk(f, { limp: 1 }); assert.ok(Math.abs(f.legL.rotation.x) < Math.abs(f.legR.rotation.x));
  walk(f, { clip: "idle" }); assert.equal(Math.abs(f.legL.rotation.x), 0);
  const a = zombieFigure(0.1), b = zombieFigure(0.6); walk(a); walk(b);
  assert.notEqual(a.legL.rotation.x, b.legL.rotation.x); assert.notEqual(a.body.rotation.x, b.body.rotation.x);
  assert.notEqual(zombieFigure().offset, zombieFigure().offset);
});

test("a crawl hides the legs and standing up brings them back, but a leg shot off stays off", () => {
  const f = zombieFigure(0.4);
  walk(f, { crawl: true }); assert.ok(!f.legL.visible && !f.legR.visible);
  walk(f); assert.ok(f.legL.visible && f.legR.visible);
  const w = new Wounds(); shoot(w, f.root, meshOf(f.legL), "awm");
  walk(f); assert.ok(!f.legL.visible && f.legR.visible);
  w.dispose(); assert.ok(f.legL.visible);
});

test("the jaw is its own zone, before the head", () => {
  for (const names of [["jaw", "head"], ["Mandible"], ["chin_block", "head"]]) assert.equal(zoneOf(names, 0.9, true), "jaw");
  assert.equal(zoneOf(["head"], 0.9, true), "head");
  assert.notEqual(zoneOf(["machine_body"], 0.6, true), "jaw");
});

test("9mm holes stay small on the head and limbs, whatever the round", () => {
  for (const gun of ["glock 9mm", "deagle", "olympia"]) for (const key of ["head", "armL", "handR", "legR"]) {
    const f = zombieFigure(0.4), w = new Wounds(), mesh = meshOf(f[key]);
    if (gun === "olympia" && key !== "head") continue; // a slug takes the limb
    shoot(w, f.root, mesh, gun);
    const p = mesh.geometry.parameters, thin = Math.min(p.width, p.height, p.depth), holes = holesOn(mesh);
    assert.ok(holes.length >= 1, `${gun} ${key}`);
    for (const h of holes) {
      const s = sizeOf(h);
      assert.ok(s.wide < 0.09 && s.wide <= Math.min(0.085, thin * 0.28) + 1e-6, `${gun} ${key} ${s.wide}`);
      assert.ok(s.deep <= thin * 0.18 + 1e-6, `${gun} ${key} deep ${s.deep}`);
    }
    w.dispose();
  }
});

test("pistol and rifle rounds never take a limb off; a sniper and a sword do", () => {
  for (const [gun, off] of [["1911", false], ["deagle", false], ["ak", false], ["awm", true], ["sword", true]]) assert.equal(allowsLimbSever(roundOf(gun)), off, gun);
  for (const key of ["armL", "handL", "legR"]) {
    const f = zombieFigure(0.4), w = new Wounds();
    for (let i = 0; i < 6; i++) shoot(w, f.root, meshOf(f[key]), "1911");
    assert.ok(f[key].visible); assert.ok(!w.group.children.some((o) => o.name === "severed_limb"));
    shoot(w, f.root, meshOf(f[key]), "awm");
    assert.equal(f[key].visible, false);
    w.dispose();
  }
});

test("a zombie's jaw hit: knocked open, dry chips, no hole, still a headshot; a cure on revival", () => {
  const scene = new T.Scene(), f = zombieFigure(0.4), w = new Wounds(); let alive = true;
  scene.add(f.root, w.group); walk(f);
  const rest = f.jaw.rotation.x, r = shoot(w, f.root, meshOf(f.jaw), "1911", "zombie", () => alive);
  assert.equal(r.zone, "head"); assert.equal(r.jaw, true); assert.equal(r.burst, false);
  assert.equal(holesOn(meshOf(f.jaw)).length, 0); assert.ok(w.info().loose >= 3);
  assert.ok(f.jaw.rotation.x > rest + 0.1);
  walk(f); assert.ok(f.jaw.rotation.x > rest + 0.1, "the next pose keeps it open");
  for (let i = 0; i < 9; i++) shoot(w, f.root, meshOf(f.jaw), "1911", "zombie", () => alive);
  walk(f, { jawDrop: 1 }); assert.ok(f.jaw.rotation.x < 1 && f.jaw.visible);
  alive = false; w.step(0, () => 0); alive = true; w.step(0, () => 0);
  walk(f); assert.ok(Math.abs(f.jaw.rotation.x - rest) < 1e-9);
  w.dispose();
  /* a sniper round in the jaw still takes the whole head */
  const g = zombieFigure(0.4), v = new Wounds();
  assert.equal(shoot(v, g.root, meshOf(g.jaw), "awm").burst, true); assert.equal(g.head.visible, false);
  v.dispose();
});

test("night zombies: the same parts, their own stride, apart, and held a moment by a hit", () => {
  const pack = new NightPack(), scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const ctx = { camera, scene, eye: new T.Vector3(0, 1.62, 0), world: { heightAt: () => 0 }, dt: 1 / 60 };
  const egg = (n) => NIGHT_MOB_SPAWN_EGGS.find((e) => e.name === n);
  pack.spawn(ctx, [egg("Zombie"), egg("Zombie"), egg("Drowned"), egg("Spider")]);
  const [a, b, c] = pack.targets, at = (m, n) => m.root.getObjectByName(n);
  for (const m of [a, b, c]) { for (const n of NAMES) assert.ok(at(m, n), `${m.name} ${n}`); assert.equal(at(m, "jaw").parent, at(m, "head")); assert.ok(at(m, "jaw").rotation.x >= 0.28); }
  b.root.position.copy(a.root.position);
  for (let i = 0; i < 120; i++) pack.step(ctx);
  assert.ok(a.root.position.distanceTo(b.root.position) > 0.6, "they do not stand in each other");
  assert.notEqual(at(a, "leg_l").rotation.x, at(b, "leg_l").rotation.x);
  assert.notEqual(at(a, "leg_l").rotation.x, 0);
  a.hurt([0, 0], 0.1); const p = a.root.position.clone();
  pack.step(ctx); assert.ok(a.root.position.equals(p), "a hit holds it");
  for (let i = 0; i < 20; i++) { a.hurt([0, 0], 0.01); pack.step(ctx); }
  assert.ok(!a.root.position.equals(p), "fast fire does not pin it");
  const w = new Wounds(), jaw = at(a, "jaw"), was = jaw.rotation.x;
  shoot(w, a.root, meshOf(jaw), "1911"); pack.step(ctx);
  assert.ok(jaw.rotation.x > was + 0.1);
  w.dispose(); pack.dispose(); assert.equal(scene.children.length, 0);
});
