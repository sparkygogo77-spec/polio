#!/usr/bin/env node
/**
 * 🦖 BEHAVE (coordinator 73, 7 Dec 2026): creatures in the sandbox follow a researched behaviour sheet. No page: the
 * sandbox's own creature code in Node, with J's model files from Documents/LanternLive (a check whose file is not on
 * this PC is skipped, not passed).
 *
 *   node tests/behave.mjs
 *
 * A. A sheet each for the T-rex, the crabs, the kraken and the spider (where it may go, patrol, food, sleep), with sources.
 * B. "inaccurately wandering and randomly resting" (J, 04:20): a T-rex mind with its sheet, 20 minutes with nothing to
 *    hunt, patrols most of the time and rests only when tired; the plain mind rests at random (the base).
 * C. "it needs to patrol": the T-rex guest walks its round of stops, back to its nest, never off past its patrol.
 * D. "shouldnt be able to leave water" (J, 02:06): crab5_reef dropped in a world of sea and land without the water flag
 *    (as a model from any folder) stays in the sea for 5 minutes of its life.
 * E. "proper dead physics" (J, 01:58): crab5_reef killed on dry ground falls by physics: limp, settles on the ground,
 *    its legs fall loose against its body.
 * F. "water being carried up over it as it comes out the water" (J, 02:00): as the sea drops away from a crab, drops run
 *    off it while it is wet, and stop once it has dried.
 * G. Prey: a T-rex finds the game's cows, pigs or sheep spawned round it (🌫 SANDREAL2); one killed topples over and lies on the ground.
 *
 * Covers: src/features/creatures/behave.ts, src/features/creatures/mind.ts, src/features/creatures/guest.ts,
 * src/features/creatures/prey.ts, src/features/creatures/ragdoll.ts, src/features/creatures/drip.ts
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
globalThis.window ??= { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
globalThis.localStorage ??= globalThis.window.localStorage;
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const load = async (p) => { try { return await import(new URL(p, import.meta.url).href); } catch (e) { console.log(`no ${p}:`, e.message.split("\n")[0]); return null; } };
const B = await load("../src/features/creatures/behave.ts");
const M = await load("../src/features/creatures/mind.ts");
const L = await load("../src/features/creatures/life.ts");
const G = await load("../src/features/creatures/guest.ts");
const P = await load("../src/features/creatures/prey.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));

/* A. sheets */
{
  const want = { "trex_r1_t3 trex_r1_t3.glb": ["trex", "land"], "crab5_reef creatures/spidercrab/takes_r5/crab5_reef.glb": ["spidercrab", "water"], "kraken kraken_t6.glb": ["kraken", "water"], "spider_orb spider_orb.glb": ["spider", "land"] };
  const got = Object.entries(want).map(([n, [id, hab]]) => { const s = B?.sheetOf(n); return { n, ok: !!s && s.id === id && s.habitat === hab && s.lines.length >= 3 && s.sources.length >= 1 && s.food.length >= 1, s: s ? `${s.id}/${s.habitat}/${s.lines.length} lines/${s.sources.length} sources` : "none" }; });
  check("A. a researched sheet each for the T-rex, the reef crab, the kraken and the spider (habitat, patrol, food, lines, sources)", got.every((g) => g.ok), got.map((g) => g.s).join(" · "));
}

/* B. the mind */
{
  const sense = { prey: false, threat: false, kin: false, canEat: true, canSleep: true, canMove: true };
  const run = (nature) => {
    const m = new M.Mind(nature, L.rng(5)); const time = {};
    for (let i = 0; i < 12000; i++) { m.tick(0.1, sense); if (m.action === "sleep") m.needs.tiredness = Math.max(0, m.needs.tiredness - 0.03 * 0.1); time[m.action] = (time[m.action] ?? 0) + 0.1; }
    const tot = Object.values(time).reduce((a, b) => a + b, 0), share = (a) => (time[a] ?? 0) / tot;
    return { patrol: share("wander"), rest: share("rest"), sleep: share("sleep"), log: m.log };
  };
  const plain = M ? { ...M.natureOf("creature", 4), sheet: null } : null;
  const a = M ? run(M.natureOf("trex_r1_t3", 4)) : null, b = plain ? run(plain) : null;
  /* Every rest it took came when it was tired (the reason names tiredness over 0.3). */
  const restsTired = a ? a.log.filter((x) => x.action === "rest").every((x) => Number((/tired (\d\.\d+)/.exec(x.why) ?? [])[1] ?? 0) >= 0.3) : false;
  check("B. T-rex mind with its sheet, 20 min, nothing to hunt: patrols most of its time, rests only when tired (the plain mind rests at random)",
    !!a && !!M.natureOf("trex", 4).sheet && a.patrol > 0.45 && a.rest < 0.12 && restsTired,
    a ? `sheet: patrol ${(a.patrol * 100).toFixed(0)}% · rest ${(a.rest * 100).toFixed(0)}% · sleep ${(a.sleep * 100).toFixed(0)}% · rests all when tired ${restsTired} | plain: wander ${(b.patrol * 100).toFixed(0)}% · rest ${(b.rest * 100).toFixed(0)}%` : "no behave.ts");
}

const guestOf = async (file, name, water, seed = 7) => {
  const gltf = await loadGlb(file);
  const g = new G.Guest(name, name, file.replace(/\\/g, "/"), gltf.scene, gltf.animations, true, 0, seed, water);
  g.mixer.update(0);
  new THREE.Scene().add(g.root);
  return g;
};

/* C. patrol */
const trexFile = join(LIB, "trex", "trex_r1_t1.glb");
if (!existsSync(trexFile)) console.log("C. skipped: no trex_r1_t1.glb on this PC");
else {
  const g = await guestOf(trexFile, "trex_r1_t1", false), ground = () => 0;
  g.wet = { water: () => null, nearest: (x, z) => [x, z] };
  g.place(0, 0, ground);
  const stops = new Set(); let far = 0, home = null, reach = 0, atNest = 0;
  for (let i = 0; i < 6000; i++) {
    g.step(0.1, ground);
    const s = g.stateNow().behave;
    if (s.home && !home) { home = s.home; reach = g.patrol?.reach ?? 0; }
    if (s.stop !== null) stops.add(s.stop);
    if (home) { const d = Math.hypot(g.base.x - home[0], g.base.z - home[1]); far = Math.max(far, d); if (d < 2 && g.mind.log.length > 2) atNest++; }
  }
  const moved = g.travelled;
  check("C. T-rex guest, 10 min on open ground: walks its patrol round (every stop), comes back to its nest, never wanders off past its round",
    !!home && stops.size >= 4 && atNest > 0 && far <= reach + g.radius * 2 && moved > reach,
    home ? `stops reached ${stops.size} of ${g.stateNow().behave.stops} · back at the nest ${atNest} frames · farthest from home ${far.toFixed(1)} (round reaches ${reach.toFixed(1)}) · walked ${moved.toFixed(0)} blocks` : "no patrol");
}

/* D, E, F: the reef crab */
const crabFile = join(LIB, "spidercrab", "takes_r5", "crab5_reef.glb");
if (!existsSync(crabFile)) console.log("D-F. skipped: no crab5_reef.glb on this PC");
else {
  {
    /* Sea for x < 0 (20 deep), land for x > 0 (a beach rising out of it). */
    const ground = (x) => (x < 0 ? -20 : Math.min(4, x * 0.5 - 1)), water = (x) => (x < 0 ? 0 : x < 2 ? 0 : null);
    const g = await guestOf(crabFile, "crab5_reef", false, 3);
    g.wet = { water, nearest: (x, z) => [Math.min(x, -4), z] };
    g.place(-6, 0, ground);
    let worst = -Infinity, dry = 0;
    for (let i = 0; i < 3000; i++) { g.step(0.1, ground); worst = Math.max(worst, g.base.x); const top = water(g.base.x); if (top === null || top - ground(g.base.x) < 1) dry++; }
    check("D. crab5_reef dropped without the water flag on a sea beside land: 5 min, never out of the sea", g.water === true && dry === 0,
      `lives in water: ${g.water} · frames out of the sea ${dry} of 3000 · farthest toward land x=${worst.toFixed(1)} (shore at 0) · walked ${g.travelled.toFixed(0)} blocks`);
  }
  {
    const ground = () => 0;
    const g = await guestOf(crabFile, "crab5_reef", false, 4);
    g.wet = { water: () => null, nearest: (x, z) => [x, z] };
    g.place(0, 0, ground);
    for (let i = 0; i < 10; i++) g.step(0.1, ground);
    g.root.updateMatrixWorld(true);
    const legs = []; g.root.traverse((o) => { if (/_[LR]\d_(up|lo|mid)$/i.test(o.name) || /_[LR]\d$/i.test(o.name)) legs.push(o); });
    const body = g.body, rel = (o) => body.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
    const before = legs.map(rel);
    g.doScene("die");
    g.step(1 / 60, ground); // The scene queues the death on the next simulation step.
    let state = g.stateNow().behave.ragdoll;
    const deadline = Date.now() + 15000;
    while (state === "loading" && Date.now() < deadline) { await tick(); g.step(0.016, ground); state = g.stateNow().behave.ragdoll; }
    let frames = 0; for (; frames < 900 && g.stateNow().behave.ragdoll !== "settled"; frames++) g.step(1 / 60, ground);
    g.root.updateMatrixWorld(true);
    /* Its drawn parts' lowest and the body's size (vertex by vertex: a turned box's bounds reach lower than the part does). */
    const v = new THREE.Vector3(), box = { min: { y: Infinity } };
    g.body.traverse((o) => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); box.min.y = Math.min(box.min.y, v.y); } });
    const tall = new THREE.Box3().setFromObject(g.body).getSize(new THREE.Vector3()).length();
    const turned = legs.map((o, i) => (2 * Math.acos(Math.min(1, Math.abs(rel(o).dot(before[i])))) * 180) / Math.PI).sort((a, b) => b - a);
    check("E. crab5_reef killed on the ground: goes limp and falls by physics, settles on the ground (no part under it, lowest part on it), its legs fall loose",
      g.stateNow().behave.ragdoll === "settled" && box.min.y > -tall * 0.03 && box.min.y < tall * 0.03 && legs.length > 0 && (turned[0] ?? 0) > 8,
      `ragdoll ${g.stateNow().behave.ragdoll} ${g.why} after ${(frames / 60).toFixed(1)} s · lowest part ${box.min.y.toFixed(2)} over the ground (body ${tall.toFixed(0)} across) · ${legs.length} leg parts, most turned against the body ${(turned[0] ?? 0).toFixed(0)}°, median ${(turned[Math.floor(turned.length / 2)] ?? 0).toFixed(0)}°`);
  }
  {
    /* It stands on a shelf; the sea over it falls away (the tide) over 4 s, then 8 s dry. */
    const ground = () => 0;
    let top = 6;
    const g = await guestOf(crabFile, "crab5_reef", true, 5);
    g.wet = { water: () => top, nearest: (x, z) => [x, z] };
    g.auto = false;
    g.place(0, 0, ground);
    let shedOut = 0, most = 0, dryLeft = -1;
    for (let i = 0; i < 360; i++) {
      top = i < 30 ? 6 : Math.max(-0.5, 6 - (i - 30) * (6.5 / 120));
      if (i === 150) g.wet = { water: () => null, nearest: (x, z) => [x, z] };
      g.step(1 / 30, ground);
      const s = g.stateNow().behave;
      most = Math.max(most, s.drops);
      if (i === 150) shedOut = s.shed;
      if (i === 359) dryLeft = s.drops;
    }
    const s = g.stateNow().behave;
    check("F. a crab the sea falls away from: drops run off it while it is wet, then stop once it has dried",
      shedOut > 30 && most > 10 && s.wet === 0 && dryLeft === 0,
      `drops shed as it came out ${shedOut} · most in the air at once ${most} · wet now ${s.wet} · drops left 6 s after ${dryLeft}`);
  }
}

/* G. prey */
{
  const f = P ? new P.PreyField() : null;
  const world = { ground: () => 0, water: () => null };
  const hunter = { id: "t", name: "trex_r1_t1", at: new THREE.Vector3(0, 0, 0), radius: 3, dead: false };
  f?.sync([hunter], world);
  const c = f?.census() ?? {};
  const one = f?.list.find((p) => p.mob?.habitat === "land");
  let tipped = 0, lowest = 1;
  if (one) {
    for (let i = 0; i < 20 && !one.dead; i++) one.hurt(3);
    for (let i = 0; i < 180; i++) f.step(1 / 60, world, [hunter]);
    tipped = one.tip; one.mesh.updateMatrixWorld(true); lowest = new THREE.Box3().setFromObject(one.mesh).min.y;
  }
  check("G. a T-rex finds the game's cows, pigs or sheep round it; one killed falls over and lies on the ground",
    ["cow", "pig", "sheep"].reduce((a, k) => a + (c[k]?.alive ?? 0), 0) >= 3 && !!one?.dead && tipped >= 0.99 && Math.abs(lowest) < 0.3,
    `${JSON.stringify(c)} · killed one tipped ${tipped.toFixed(2)} · lowest point ${lowest.toFixed(2)}`);
}

process.exitCode = done();
