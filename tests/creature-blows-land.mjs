/**
 * What a sandbox creature's blow does, on real `Guest` bodies: one with no dodge of its own (a cow, a fish) is hit by what
 * touches it, a dodge always moves the body, the quick snap follows the Damage sliders, and a mob swapped for another
 * file keeps no boss's size.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/creature-blows-land.mjs
 *
 * Covers: src/features/creatures/guest.ts, src/features/models/stage/guests.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx) });
globalThis.requestAnimationFrame ??= () => 0;
const disk = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: (k) => disk.delete(k) } });
const { Guest } = await import("../src/features/creatures/guest.ts");
const G = await import("../src/features/models/stage/guests.ts");
const { makeFighter } = await import("../src/features/creatures/fight.ts");
const { setTune } = await import("../src/features/creatures/senses.ts");
const { setMobDamage } = await import("../src/features/creatures/mobDamage.ts");

globalThis.window = { setTimeout: () => 0 };
function body(name, seed = 5, url = `creatures/${name}.glb`, size = 1) {
  const root = new THREE.Group(), part = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial());
  part.name = "x_body"; part.position.y = size / 2; root.add(part);
  const g = new Guest(name, name, url, root, [], true, 0, seed);
  g.place(0, 0, () => 0);
  return g;
}

test("prey with no dodge of its own never dodges", () => {
  let hits = 0;
  const g = body("wolf"), at = new THREE.Vector3(1, 0, 0);
  g.task = { left: 1e9 };
  g.fighter = makeFighter({ id: "wolf", x: 0, z: 0, r: g.radius, walk: 2 }, () => 0.5);
  g.foe = { id: "prey:cow:3", at: () => at.clone(), radius: () => 0.565, hurt: () => { hits++; return false; }, dead: () => false, parts: () => ["body"] };
  const kinds = {};
  for (let i = 0; i < 60 * 240; i++) { at.set(g.base.x + 0.9, 0, g.base.z); g.events.length = 0; g.stepFight(1 / 60, () => 0); for (const e of g.events) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1; }
  assert.ok(hits > 10, JSON.stringify(kinds));
  assert.equal(kinds.dodge ?? 0, 0, JSON.stringify(kinds));
});
test("a mob in no fight of its own steps aside when it dodges; a dead one lies still", () => {
  const g = body("bear");
  g.dodge({ x: 2, z: 0 });
  assert.ok(Math.abs(g.base.z) >= 0.4, String(g.base.z));
  const d = body("deer"); d.status.dead = true; d.dodge({ x: 2, z: 0 });
  assert.equal(d.base.length(), 0);
});
test("the quick snap follows both Damage sliders", () => {
  const g = body("trex", 5, "creatures/trex.glb"), f = makeFighter({ id: g.id, x: 0, z: 0, r: 2, walk: 2 }, () => 0.5), them = makeFighter({ id: "p", x: 0, z: 1, r: 0.3, walk: 0 }, () => 0.5);
  const snap = () => { f.phase = "windup"; f.t = 0; f.heading = 0; return g.snap(f, { id: "p" }, them, 0.01).find((e) => e.kind === "hit").damage; };
  const plain = snap();
  try {
    assert.equal(plain, Math.max(1, f.mc.damage));
    setTune({ damage: 0 }); assert.equal(snap(), 0);
    setTune({ damage: 1 }); setMobDamage(g.id, 3); assert.equal(snap(), plain * 3);
  } finally { setTune({ damage: 1 }); setMobDamage(g.id, 1); }
});
test("swapped for another file, a mob keeps no boss's size", async () => {
  const load = Guest.load;
  Guest.load = async (id, _n, url) => { const g = body(id, 5, url, /godzilla/.test(url) ? 11 : 1); return g; };
  try {
    const st = { scene: new THREE.Scene(), controls: { target: new THREE.Vector3(), maxDistance: 10 }, camera: new THREE.PerspectiveCamera(), root: new THREE.Group(), world: { base: new THREE.Vector3() }, gen: null, anvil: null, guests: [], disposed: false, sun: { dress() {} }, whole: { radius: 1 }, startClips: new Map(), mainR: 1, sized: 1, r01: () => 0.5, renderer: {}, anvilOf: () => null, groundAt: () => 0, guest: G.guest };
    const put = async (url) => { await G.applyGuests.call(st, [{ id: "a", name: "a", url, floor: true, y: 0 }]); return st.guests[0].size; };
    assert.equal(await put("creatures/thing_v1.glb"), 1);
    st.guests[0].setSize(1.4);
    assert.equal(await put("creatures/thing_v2.glb"), 1.4, "another take of it keeps the size it was at");
    const boss = await put("models/neon_godzilla_v1.glb");
    assert.ok(boss > 8, `life size, not the last one's: ${boss}`);
    assert.equal(await put("creatures/thing_v1.glb"), 1);
  } finally { Guest.load = load; }
});
