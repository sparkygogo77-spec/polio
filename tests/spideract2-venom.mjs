#!/usr/bin/env node
/**
 * 🕷 SPIDERACT part 2, on its own (no page): the acid spit's rules and the torn-off legs.
 *   1. a spit lands at its aim, leaves puddles that eat the ground down (a bowl, never past 5), and a thick venom throws
 *      fewer, bigger drops than a thin one; destruction 0 leaves the ground whole;
 *   2. damage: the spit's damage reaches the creature it hits (split over its drops), never the spitter; a burning puddle
 *      keeps hurting what stands in it; slow halves the pace of what it hit;
 *   3. six different venoms to try; a saved venom with bad parts is cleaned;
 *   4. legs: all 8 found by name; tearing one off hides it for good, leaves a stump, hands back the leg; each missing leg
 *      leans the body its own way; every leg gone makes it slower; a croc's bite can tear, a small bite cannot.
 *
 *   node tests/spideract2-venom.mjs
 *
 * Red on base: no src/features/creatures/venom.ts or legloss.ts.
 */
import { checker } from "./header-lib.mjs";
const { check, done } = checker();
let V = null, LL = null, THREE = null;
try { V = await import("../src/features/creatures/venom.ts"); LL = await import("../src/features/creatures/legloss.ts"); THREE = await import("three"); } catch (e) { check("0. venom.ts and legloss.ts load", false, String(e).slice(0, 200)); }
if (V && LL) {
  let seed = 3; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const run = (venom, targets = [], secs = 14) => {
    const sim = new V.VenomSim(), dug = new Map(), hits = [];
    const hooks = { ground: (x, z) => 10 - (dug.get(`${Math.floor(x)},${Math.floor(z)}`) ?? 0), melt: (x, z) => dug.set(`${x},${z}`, (dug.get(`${x},${z}`) ?? 0) + 1), hit: (id, damage, by, kind) => hits.push({ id, damage, by, kind }) };
    sim.spit([0, 12, 0], [0, 10, 20], venom, r, "spider");
    const thrown = sim.drops.length, size = sim.drops[0].size;
    for (let t = 0; t < secs; t += 1 / 60) sim.step(1 / 60, venom, hooks, targets);
    return { sim, dug, hits, thrown, size };
  };
  const glob = V.VENOM_TAKES.find((t) => t.id === "glob").venom, spray = V.VENOM_TAKES.find((t) => t.id === "spray").venom, sting = V.VENOM_TAKES.find((t) => t.id === "sting").venom;
  const a = run(glob), b = run(spray), c = run(sting);
  const deep = Math.max(0, ...a.dug.values()), near = [...a.dug.keys()].every((k) => { const [x, z] = k.split(",").map(Number); return Math.hypot(x, z - 20) < 9; });
  check("1. A thick glob lands at its aim and eats a bowl into the ground (deepest in the middle, never past 5); a thin spray throws more, smaller drops; destruction 0 leaves the ground whole",
    a.dug.size > 3 && deep >= 2 && deep <= V.MAX_DEPTH && near && b.thrown > a.thrown && b.size < a.size && c.dug.size === 0 && a.sim.pools.length === 0,
    JSON.stringify({ globCols: a.dug.size, deep, near, globDrops: a.thrown, sprayDrops: b.thrown, stingCols: c.dug.size }));
  const foe = [{ id: "croc", x: 0, y: 10, z: 20, r: 3, h: 4 }, { id: "spider", x: 0, y: 10, z: 20, r: 3, h: 4 }];
  const d = run({ ...sting, effects: { ...sting.effects, slow: true } }, foe, 1.2);
  const splash = d.hits.filter((h) => h.kind === "splash").reduce((s, h) => s + h.damage, 0);
  const e = run({ ...glob, damage: 0 }, [{ id: "croc", x: 0, y: 10, z: 26, r: 1, h: 2 }, { id: "cow", x: 0.5, y: 9, z: 20.5, r: 1, h: 2 }], 6);
  check("2. The spit's damage reaches what it hits (not the spitter) and slows it; a burning puddle keeps hurting what stands in it",
    Math.abs(splash - sting.damage) < 0.01 && d.hits.every((h) => h.id === "croc") && d.sim.paceOf("croc") === 0.5 && d.sim.paceOf("spider") === 1 && e.hits.filter((h) => h.kind === "burn" && h.id === "cow").length >= 3 && !e.hits.some((h) => h.id === "croc"),
    JSON.stringify({ splash, burns: e.hits.filter((h) => h.kind === "burn").length }));
  const clean = V.cleanVenom({ acidity: 7, texture: "lava", damage: -3, effects: { burn: false } });
  check("3. Six different venoms to try; a saved venom with bad parts is cleaned", V.VENOM_TAKES.length >= 6 && new Set(V.VENOM_TAKES.map((t) => JSON.stringify(t.venom))).size === V.VENOM_TAKES.length && clean.acidity === 1 && clean.texture === "bubbly" && clean.damage === 0 && clean.effects.burn === false && clean.effects.glow === true && V.canSpit("spider_orb") && !V.canSpit("croc_r1"));

  /* 4. Legs: a body with 8 legs of two parts each, laid out like the spider's. */
  const body = new THREE.Group(); body.name = "spider_root";
  const mk = (name, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); o.name = name; o.position.set(x, y, z); body.add(o); return o; };
  for (const [side, sx] of [["L", -1], ["R", 1]]) for (let p = 1; p <= 4; p++) { const z = -9 + (p - 1) * 6; mk(`spider_leg${side}${p}_femur`, sx * 5, 8, z); mk(`spider_leg${side}${p}_tibia`, sx * 10, 7, z * 1.4); mk(`spider_leg${side}${p}_stone0`, sx * 14, 2, z * 1.6); }
  const legs = new LL.LegLoss(body);
  const leans = {};
  for (const k of ["L1", "R4"]) { const one = new LL.LegLoss(body.clone(true)); one.rip(k); one.apply(0, false); leans[k] = one.state().lean; }
  const off = legs.rip("L1");
  legs.apply(0, false);
  const femur = body.getObjectByName("spider_legL1_femur"), tibia = body.getObjectByName("spider_legL1_tibia");
  const one = legs.state();
  legs.undo(); const back = femur.scale.x;
  legs.rip("L2"); legs.rip("R3");
  check("4. All 8 legs found; a torn-off leg is gone for good with a stump left and the leg handed back; each missing leg leans the body its own way; every leg gone makes it slower",
    legs.legs.size === 8 && !!off && off.children.length === 2 && tibia.visible === false && Math.abs(back - 1) < 1e-6 && one.legs === 7 && one.lost.join() === "L1" && one.sag > 0
    && leans.L1[0] < 0 && leans.L1[1] < 0 && leans.R4[0] > 0 && leans.R4[1] > 0 && legs.speed() < one.speed && one.speed < 1 && legs.rip("L1") === null && LL.legWords("L1") === "front left leg" && LL.legWords("R4") === "back right leg",
    JSON.stringify({ one, leans, speed3: legs.speed() }));
  check("5. A croc's bite can tear a leg off (surely when it lands on a leg), a small creature's light bite cannot", LL.ripChance("croc_r1_t1", 4, 20) > 0.4 && LL.ripChance("croc_r1_t1", 6, 20, "Leg") >= 1 && LL.ripChance("cow", 2, 20) === 0 && LL.ripChance("mammoth", 6, 20) > 0);
}
process.exit(done());
