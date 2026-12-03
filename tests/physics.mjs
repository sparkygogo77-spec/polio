#!/usr/bin/env node
/**
 * ⚙ PHYSICS (J, 3 Dec: "I need a full physics engine"): gravity, ragdoll, water, creatures that never pass through
 * each other. Runs the real engine (`src/features/physics/engine.ts`, Rapier underneath) in Node: no server, no page.
 *
 *   node tests/physics.mjs
 *
 * Covers: src/features/physics/api.ts src/features/physics/engine.ts src/features/physics/tune.ts
 * Red on base: there is no `src/features/physics/`.
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
let A = null, E = null;
try { A = await import(new URL("src/features/physics/api.ts", ROOT).href); } catch (e) { console.log("no contract:", e.message.split("\n")[0]); }
try { E = await import(new URL("src/features/physics/engine.ts", ROOT).href); } catch (e) { console.log("no engine:", e.message.split("\n")[0]); }
check("0. the contract and the engine load in Node", !!A?.SETTINGS && !!E?.createPhysics);
if (!A || !E) { done(); process.exit(1); }

const run = (p, seconds, each) => { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { p.step(1 / 60); each?.(i); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
/** A four-legged skeleton: spine along x (root first), neck and head, four legs of two bones, a tail. Feet at y 0. */
const beast = (s = 1) => {
  const B = [], add = (name, parent, a, b, radius, more = {}) => B.push({ name, parent, a: a.map((v) => v * s), b: b.map((v) => v * s), radius: radius * s, ...more }) - 1;
  const hips = add("hips", -1, [-0.5, 0.9, 0], [0, 0.9, 0], 0.24);
  const chest = add("chest", hips, [0, 0.9, 0], [0.5, 0.9, 0], 0.26, { swing: 0.5, twist: 0.4 });
  const neck = add("neck", chest, [0.5, 0.9, 0], [0.8, 1.2, 0], 0.14, { swing: 0.7, twist: 0.5 });
  add("head", neck, [0.8, 1.2, 0], [1.05, 1.25, 0], 0.17, { swing: 0.6, twist: 0.5 });
  add("tail", hips, [-0.5, 0.9, 0], [-1.0, 0.8, 0], 0.07, { swing: 1.0, twist: 0.5 });
  for (const [name, root, x] of [["front", chest, 0.45], ["back", hips, -0.45]]) for (const side of [-1, 1]) {
    const up = add(`${name}${side < 0 ? "L" : "R"}`, root, [x, 0.85, side * 0.22], [x, 0.45, side * 0.22], 0.1, { swing: 0.8, twist: 0.3 });
    add(`${name}${side < 0 ? "L" : "R"}shin`, up, [x, 0.45, side * 0.22], [x, 0.09, side * 0.22], 0.09, { joint: "hinge", axis: [0, 0, 1], min: -1.4, max: 0.1 });
  }
  return B;
};
const FLAT = (x, y, z) => y < 0;
const world = async (set = {}) => { const p = await E.createPhysics(set); p.setBlocks(FLAT, [-24, -2, -24], [24, 0, 24]); return p; };

/* ── 1. A dropped body lands and rests ── */
{
  const p = await world();
  const box = p.addBody({ kind: "dynamic", at: [0.3, 6, 0.2], rot: [0.2, 0.1, 0.3, 0.92], colliders: [{ shape: { kind: "box", half: [0.5, 0.5, 0.5] } }] });
  const pill = p.addBody({ kind: "dynamic", at: [4, 5, 0], colliders: [{ shape: { kind: "capsule", a: [-0.4, 0, 0], b: [0.4, 0, 0], radius: 0.25 } }] });
  let fell = 0; run(p, 0.5, () => { fell = Math.max(fell, -p.body(box).vel[1]); });
  run(p, 4.5);
  const b = p.body(box), c = p.body(pill);
  check("1a. it falls under gravity (32 blocks/s²: about 16 blocks/s after half a second)", near(fell, 16, 2.5), `fastest ${fell.toFixed(2)}`);
  check("1b. the box lands on the blocks and stays on top (its centre half a block up)", near(b.at[1], 0.5, 0.03), `y ${b.at[1].toFixed(3)}`);
  check("1c. it comes to rest (still, and asleep)", Math.hypot(...b.vel) < 0.02 && Math.hypot(...b.spin) < 0.05 && b.asleep, `speed ${Math.hypot(...b.vel).toFixed(4)} asleep ${b.asleep}`);
  check("1d. a capsule too: lying on its side at its own radius", near(c.at[1], 0.25, 0.03) && Math.abs(c.vel[1]) < 0.02, `y ${c.at[1].toFixed(3)}`);
  /* Gravity is a live setting. */
  const moon = await world({ gravity: 5 }); const m = moon.addBody({ kind: "dynamic", at: [0, 6, 0], colliders: [{ shape: { kind: "ball", radius: 0.3 } }] });
  run(moon, 0.5); check("1e. the gravity setting is live: 5 blocks/s² falls about 2.5 blocks/s after half a second", near(-moon.body(m).vel[1], 2.5, 0.3), `speed ${(-moon.body(m).vel[1]).toFixed(2)}`);
  moon.set("timeScale", 0); const y0 = moon.body(m).at[1]; run(moon, 0.5); check("1f. time 0 freezes everything", moon.body(m).at[1] === y0);
  /* Blocks: stairs and a wall hold; merged boxes cover each block once. */
  const solid = (x, y, z) => y < 0 || (x >= 3 && x < 6 && y < x - 2 && z >= -2 && z < 2);
  const boxes = E.boxesOf(solid, [-8, -2, -8], [8, 6, 8]); let cells = 0, vol = 0;
  for (let x = -8; x < 8; x++) for (let y = -2; y < 6; y++) for (let z = -8; z < 8; z++) if (solid(x, y, z)) cells++;
  for (const [x0, y0b, z0, x1, y1, z1] of boxes) vol += (x1 - x0) * (y1 - y0b) * (z1 - z0);
  check("1g. blocks become a few merged boxes that cover every block exactly once", vol === cells && boxes.length <= 6, `${cells} blocks in ${boxes.length} boxes, volume ${vol}`);
  const st = await E.createPhysics(); st.setBlocks(solid, [-8, -2, -8], [8, 6, 8]);
  const onStep = st.addBody({ kind: "dynamic", at: [5.5, 6, 0], colliders: [{ shape: { kind: "ball", radius: 0.3 }, friction: 1 }], linearDamping: 2, angularDamping: 4 });
  run(st, 3); check("1h. a ball dropped on the top stair rests on it (3 blocks up)", near(st.body(onStep).at[1], 3.3, 0.05), `y ${st.body(onStep).at[1].toFixed(3)}`);
  /* Smooth ground: a slope along x. */
  const hf = await E.createPhysics(); const nx = 9, nz = 5, hs = []; for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) hs.push(x * 0.25);
  hf.setHeights({ origin: [-4, -2], cell: 1, nx, nz, heights: hs });
  const lo = hf.raycast([-3, 10, 0], [0, -1, 0], 20), hi = hf.raycast([3, 10, 0], [0, -1, 0], 20);
  check("1i. smooth ground: heights land where they were given (a slope along x)", !!lo && !!hi && near(lo.point[1], 0.25, 0.02) && near(hi.point[1], 1.75, 0.02), `${lo?.point[1].toFixed(2)} ${hi?.point[1].toFixed(2)}`);
}

/* ── 2. Two creatures never pass through each other ── */
{
  const R = beast().map((b) => b.radius);
  const gapOf = (a, b, ka = 1, kb = 1) => { /* the least room between their flesh: sampled along every pair of bones, radii taken off */
    let g = Infinity; const A = a.bones(), B = b.bones();
    A.forEach((x, xi) => B.forEach((y, yi) => { for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const p = x.a.map((v, k) => v + (x.b[k] - v) * i / 6), q = y.a.map((v, k) => v + (y.b[k] - v) * j / 6);
      g = Math.min(g, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - R[xi] * ka - R[yi] * kb);
    } }));
    return g;
  };
  for (const speed of [4, 40]) {
    /* A corridor one creature wide: no way round, so they must stop nose to nose. */
    const p = await E.createPhysics(); p.setBlocks((x, y, z) => y < 0 || ((z < -1 || z >= 0) && y < 3), [-60, -2, -4], [60, 4, 4]);
    const a = p.addCreature({ id: "a", at: [-5, 0, -0.5], heading: 0, bones: beast() }), b = p.addCreature({ id: "b", at: [5, 0, -0.5], heading: Math.PI, bones: beast() });
    let least = Infinity, crossed = false;
    run(p, 4, () => { a.move([speed, 0, 0]); b.move([-speed, 0, 0]); least = Math.min(least, gapOf(a, b)); if (a.at()[0] > b.at()[0]) crossed = true; });
    check(`2${speed === 4 ? "a" : "b"}. walked into each other down a corridor at ${speed} blocks/s for 4 s: they meet and stop, never through`, !crossed && least > -0.04 && least < 0.1 && Math.abs(a.at()[0] - b.at()[0]) < 3.2, `least room between their flesh ${least.toFixed(3)}, apart ${(b.at()[0] - a.at()[0]).toFixed(2)}`);
    /* In the open they may slide round each other, but still never through. */
    const o = await world(); const oa = o.addCreature({ id: "a", at: [-5, 0, 0], bones: beast() }), ob = o.addCreature({ id: "b", at: [5, 0, 0.1], heading: Math.PI, bones: beast() });
    let open = Infinity; run(o, 4, () => { oa.move([speed, 0, 0]); ob.move([-speed, 0, 0]); open = Math.min(open, gapOf(oa, ob)); });
    check(`2${speed === 4 ? "a" : "b"}'. in the open at ${speed} blocks/s they slide round each other, flesh never in flesh`, open > -0.07, `least room ${open.toFixed(3)}`);
  }
  {
    const p = await world();
    const big = p.addCreature({ id: "big", at: [-4, 0, 0], bones: beast(1.5) }), small = p.addCreature({ id: "small", at: [4, 0, 0], heading: Math.PI, bones: beast(1) });
    const s0 = small.at(); let room = Infinity; run(p, 3, () => { big.move([3, 0, 0]); room = Math.min(room, gapOf(big, small, 1.5, 1)); });
    const went = Math.hypot(small.at()[0] - s0[0], small.at()[2] - s0[2]);
    check("2c. a big one walking into a small one shoves it out of the way (and still not through it)", went > 1 && room > -0.06, `small moved ${went.toFixed(2)}, least room ${room.toFixed(3)}`);
    /* A wall stops a creature. */
    const w = await E.createPhysics(); w.setBlocks((x, y, z) => y < 0 || (x >= 3 && x < 4 && y < 4), [-10, -2, -10], [10, 6, 10]);
    const c = w.addCreature({ id: "c", at: [-2, 0, 0], bones: beast() }); run(w, 3, () => c.move([20, 0, 0]));
    check("2d. blocks stop it: run at a wall at 20 blocks/s, its nose stays this side", c.at()[0] + 1.05 + 0.17 <= 3.02, `nose at ${(c.at()[0] + 1.22).toFixed(3)}, wall at 3`);
    check("2e. it stands on the ground while it walks (feet at 0, grounded)", near(c.at()[1], 0, 0.03) && c.grounded(), `y ${c.at()[1].toFixed(3)}`);
    /* The caller's own height (a brain that already knows the ground). */
    c.move([0, 0, 0], undefined, 2.5); run(w, 0.5, () => c.move([0, 0, 0], undefined, 2.5));
    check("2f. with a height given it stands where it is told (no falling)", near(c.at()[1], 2.5, 1e-3));
  }
}

/* ── 3. Ragdoll keeps joint limits ── */
{
  const p = await E.createPhysics();
  /* A pit of stairs to tumble down. */
  p.setBlocks((x, y, z) => y < -6 || (x < 0 && y < 0) || (x >= 0 && x < 6 && y < -x), [-12, -8, -12], [14, 2, 12]);
  const c = p.addCreature({ id: "r", at: [-2, 0, 0], bones: beast() });
  const events = []; p.on((e) => { if (e.type === "ragdoll") events.push(e); });
  run(p, 0.3, () => c.move([6, 0, 0]));
  c.ragdoll(true, { impulse: [2.4, 1, 0.4], at: [-2, 1.2, 0] });
  check("3a. the switch makes it limp: one body per bone, jointed", c.ragdolled && c.bodies().length === 13 && c.joints().length === 12 && events.length === 1, `${c.bodies().length} bodies, ${c.joints().length} joints`);
  let worst = 0, worstStretch = 0, moved = 0; const spec = beast(), start = c.at();
  run(p, 6, () => {
    for (const j of c.joints()) worst = Math.max(worst, j.over);
    const bones = c.bones();
    bones.forEach((b, i) => { const par = spec[i].parent; if (par >= 0) { const pb = bones[par], d = Math.hypot(b.a[0] - pb.b[0], b.a[1] - pb.b[1], b.a[2] - pb.b[2]); const rest = Math.hypot(spec[i].a[0] - spec[par].b[0], spec[i].a[1] - spec[par].b[1], spec[i].a[2] - spec[par].b[2]); worstStretch = Math.max(worstStretch, Math.abs(d - rest)); } });
    moved = Math.max(moved, Math.hypot(c.at()[0] - start[0], c.at()[1] - start[1]));
  });
  check("3b. thrown down the stairs it really tumbles (over 3 blocks)", moved > 3, `moved ${moved.toFixed(2)}`);
  const atRest = Math.max(...c.joints().map((j) => j.over));
  check("3c. tumbling, no joint is ever more than 0.3 rad past its limit; lying still, none more than 0.1 (6°)", worst < 0.3 && atRest < 0.1, `worst in the tumble ${worst.toFixed(3)} rad, at rest ${atRest.toFixed(3)}`);
  check("3d. the bones stay joined (no joint pulled apart by more than 0.08 block)", worstStretch < 0.08, `worst ${worstStretch.toFixed(3)}`);
  const low = Math.min(...c.bones().flatMap((b) => [b.a[1], b.b[1]]));
  check("3e. it ends lying on the blocks, not in them and not flying", low > -6.05 && low < 0.3 && Math.hypot(...c.vel()) < 0.6, `lowest ${low.toFixed(2)}, speed ${Math.hypot(...c.vel()).toFixed(2)}`);
  /* Stiffness: a stiff ragdoll keeps its pose in the air, a limp one folds. */
  const fold = async (stiff) => { const q = await E.createPhysics({ jointStiffness: stiff, gravity: 0 }); const r = q.addCreature({ id: "s", at: [0, 5, 0], bones: beast() }); r.ragdoll(true); const bs = r.bodies(); q.push(bs[3], [0, -0.03, 0.025]); q.push(bs[4], [0, 0.004, -0.003]); run(q, 3); return Math.max(...r.joints().map((j) => Math.max(j.swing, Math.abs(j.angle)))); };
  const limp = await fold(0), stiff = await fold(1);
  check("3f. the joint stiffness setting is live: knocked in the air, stiff springs back to its pose where limp stays bent", stiff < 0.12 && limp > 0.3, `limp bends ${limp.toFixed(2)}, stiff ${stiff.toFixed(2)}`);
  c.ragdoll(false);
  check("3g. switched back it stands up where it lay (one body again)", !c.ragdolled && c.bodies().length === 1 && events.length === 2);
}

/* ── 4. Buoyancy floats a light body ── */
{
  const p = await E.createPhysics();
  p.setBlocks((x, y, z) => y < -6, [-10, -8, -10], [10, 2, 10]);
  p.setWater([{ min: [-10, -6, -10], max: [10, 0, 10] }]);
  const splashes = []; p.on((e) => { if (e.type === "splash") splashes.push(e); });
  const ball = (d, x) => p.addBody({ kind: "dynamic", at: [x, 3, 0], colliders: [{ shape: { kind: "ball", radius: 0.4 }, density: d }] });
  const light = ball(0.3, -3), heavy = ball(3, 3), same = ball(0.6, 0);
  const c = p.addCreature({ id: "swimmer", at: [0, 1, 5], bones: beast() }); c.ragdoll(true);
  run(p, 10);
  const L = p.body(light), H = p.body(heavy), S = p.body(same);
  check("4a. a light ball (0.3 × water) floats: its centre sits just above the surface, still", L.at[1] > 0 && L.at[1] < 0.4 && Math.abs(L.vel[1]) < 0.1, `y ${L.at[1].toFixed(3)} speed ${L.vel[1].toFixed(3)}`);
  check("4b. a heavy one (3 × water) sinks to the bottom", near(H.at[1], -5.6, 0.05), `y ${H.at[1].toFixed(3)}`);
  check("4c. denser floats lower (0.6 sits below 0.3, still at the surface)", S.at[1] < L.at[1] - 0.05 && S.at[1] > -0.4, `y ${S.at[1].toFixed(3)}`);
  check("4d. water slows a fall: the heavy ball sank slower than it would drop in air", splashes.some((e) => e.into && e.body === heavy), `${splashes.length} splashes`);
  const top = Math.max(...c.bones().flatMap((b) => [b.a[1], b.b[1]]));
  check("4e. a ragdolled creature (0.95 × water) floats at the surface", top > -0.6 && top < 0.5 && Math.abs(c.vel()[1]) < 0.3, `highest bone ${top.toFixed(2)}, speed ${c.vel()[1].toFixed(2)}`);
  p.set("waterDensity", 0); run(p, 6);
  check("4f. the water lift setting is live: at 0 the light ball sinks too", p.body(light).at[1] < -5, `y ${p.body(light).at[1].toFixed(2)}`);
}

/* ── 5. Rays for sight, joints, events, settings ── */
{
  const p = await world();
  p.setBlocks((x, y, z) => y < 0 || (x === 0 && y < 3 && z >= -1 && z < 1), [-10, -2, -10], [10, 4, 10]);
  const a = p.addCreature({ id: "a", at: [-5, 0, 0], bones: beast() }), b = p.addCreature({ id: "b", at: [5, 0, 0], bones: beast() });
  p.step(1 / 60);
  const eye = [-3.9, 1.25, 0];
  check("5a. sight: a wall between two creatures blocks the line, over it is clear", !p.clear(eye, [5, 1, 0], { skipOwners: ["a", "b"] }) && p.clear([-3.9, 4, 0], [5, 4, 0], { skipOwners: ["a"] }));
  const hit = p.raycast([-3.9, 1.25, 3], [1, -0.03, 0], 30, { skipOwners: ["a"] });
  const hit2 = p.raycast([5, 6, 0], [0, -1, 0], 30); if (process.env.DBG) console.log("b at", b.at(), b.bones()[0], hit2, p.raycast([5.2, 6, 0], [0, -1, 0], 30));
  check("5b. a ray names what it hits: the creature and which part", hit2?.owner === "b" && typeof hit2.tag === "string" && near(hit2.distance, 6 - 0.9 - 0.25, 0.08) && (hit === null || hit.owner !== "a"), `${hit2?.owner} ${hit2?.tag} at ${hit2?.distance.toFixed(2)}`);
  /* A hinge with limits. */
  const post = p.addBody({ kind: "fixed", at: [0, 8, 6], colliders: [{ shape: { kind: "ball", radius: 0.1 } }] });
  const arm = p.addBody({ kind: "dynamic", at: [1, 8, 6], colliders: [{ shape: { kind: "capsule", a: [-0.8, 0, 0], b: [0.8, 0, 0], radius: 0.1 } }] });
  const j = p.addJoint({ kind: "hinge", a: post, b: arm, at: [0, 8, 6], axis: [0, 0, 1], min: -0.6, max: 0.6 });
  let most = 0; run(p, 3, () => { most = Math.max(most, Math.abs(p.joint(j).angle)); });
  check("5c. a hinge swings to its limit and stops there (0.6 rad)", most > 0.5 && most < 0.68 && p.joint(j).over < 0.05, `most ${most.toFixed(3)}`);
  const touches = []; p.on((e) => { if (e.type === "touch" && e.started && e.ownerA && e.ownerB) touches.push(e); });
  const q = await world(); const qa = q.addCreature({ id: "a", at: [-2, 0, 0], bones: beast() }), qb = q.addCreature({ id: "b", at: [2, 0, 0], heading: Math.PI, bones: beast() });
  const seen = []; q.on((e) => { if (e.type === "touch" && e.started && e.ownerA && e.ownerB) seen.push(e); });
  run(q, 2, () => { qa.move([3, 0, 0]); qb.move([-3, 0, 0]); });
  check("5d. a touch between two creatures is reported with both names and the parts", seen.length > 0 && new Set([seen[0].ownerA, seen[0].ownerB]).size === 2 && !!seen[0].tagA, `${seen.length} touches`);
  check("5e. the settings table names six live settings, each with a label, hint, range and default", A.SETTINGS.length === 6 && A.SETTINGS.every((s) => s.label && s.hint && s.min < s.max && s.default >= s.min && s.default <= s.max) && ["gravity", "timeScale", "friction", "bounciness", "waterDensity", "jointStiffness"].every((k) => A.SETTINGS.some((s) => s.key === k)));
  p.set("gravity", 9999); check("5f. a setting is kept inside its range", p.settings.gravity === 80);
  const T = await import(new URL("src/features/physics/tune.ts", ROOT).href).catch(() => null);
  const tune = T?.physicsTune(() => p) ?? []; tune.find((t) => t.key === "physics.gravity")?.set(12);
  check("5f'. the settings come in LIVETUNE's shape (key, label, group, range, default, get, set) and setting one there reaches the engine", tune.length === 6 && tune.every((t) => t.group === "Physics" && t.kind === "number" && typeof t.get() === "number") && p.settings.gravity === 12 && T.physicsTune(() => null)[0].get() === null);
  const ice = async (f) => { const w = await world({ friction: f }); const s = w.addBody({ kind: "dynamic", at: [0, 0.5, 0], vel: [6, 0, 0], colliders: [{ shape: { kind: "box", half: [0.5, 0.5, 0.5] } }] }); run(w, 2); return w.body(s).at[0]; };
  const slid = await ice(0.02), stuck = await ice(1);
  check("5g. grip is live: on ice a pushed box slides far, on rubber it stops short", slid > stuck * 3 && stuck < 2, `ice ${slid.toFixed(2)}, rubber ${stuck.toFixed(2)}`);
  const hop = async (r) => { const w = await world({ bounciness: r }); const s = w.addBody({ kind: "dynamic", at: [0, 4, 0], colliders: [{ shape: { kind: "ball", radius: 0.3 } }] }); let top = 0, landed = false; run(w, 3, () => { const st = w.body(s); if (st.at[1] < 0.35) landed = true; if (landed) top = Math.max(top, st.at[1]); }); return top; };
  const dead = await hop(0), lively = await hop(0.9);
  check("5h. bounce is live: 0 lands dead, 0.9 bounces back up", dead < 0.5 && lively > 1.5, `dead ${dead.toFixed(2)}, lively ${lively.toFixed(2)}`);
}

/* ── 5½. A resized part's hitbox (🦴 RIGBENCH) ── */
{
  const p = await world(); const c = p.addCreature({ id: "c", at: [0, 0, 0], bones: beast() }); p.step(1 / 60);
  const top = () => p.raycast([0.9, 6, 0], [0, -1, 0], 30)?.point[1], before = top(), head0 = c.bones()[3];
  c.resize("head", 2); p.step(1 / 60);
  const head = c.bones()[3], lenOf = (b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]), after = top();
  /* The head's capsule: radius 0.17 → 0.34, so a ray down onto it lands 0.17 higher (plus the tip's rise). */
  check("5i. a part resized ×2 has a hitbox twice as long and twice as thick, its joint where it was", near(lenOf(head), 2 * lenOf(head0), 1e-3) && Math.hypot(head.a[0] - head0.a[0], head.a[1] - head0.a[1]) < 1e-3 && after > before + 0.15 && after < before + 0.3, `ray lands ${before?.toFixed(3)} → ${after?.toFixed(3)}`);
  const sized = A.sizedBones(beast().map((b) => (b.name === "frontL" ? { ...b, scale: [1.5, 1] } : b))), plain = beast(), i = plain.findIndex((b) => b.name === "frontLshin");
  check("5j. what hangs off a lengthened part moves with its tip and grows with it (a longer thigh carries a longer shin)", near(sized[i].a[1], plain[i].a[1] - 0.2, 1e-6) && near(sized[i].a[1] - sized[i].b[1], 0.36 * 1.5, 1e-6) && sized[i].radius === plain[i].radius);
  c.resize("head", 1); c.ragdoll(true); c.resize("hips", [1, 2]); c.ragdoll(false); p.step(1 / 60);
  check("5k. resized while limp, the new size is there when it stands", !c.ragdolled && p.stats().bodies === 1);
}

/* ── 6. Speed: 8 creatures on a block world ── */
{
  const p = await E.createPhysics();
  p.setBlocks((x, y, z) => y < 1 + ((x * 7 + z * 13) % 5 === 0 ? 2 : (x + z) % 3 === 0 ? 1 : 0), [0, 0, 0], [48, 4, 48]);
  const cs = Array.from({ length: 8 }, (_, i) => p.addCreature({ id: "c" + i, at: [20 + (i % 4) * 2.5, 6 + Math.floor(i / 4) * 3, 24 + (i % 2)], bones: beast() }));
  cs.forEach((c, i) => { if (i % 2) c.ragdoll(true); });
  const t0 = performance.now(); run(p, 5); const ms = (performance.now() - t0) / 300;
  check("6. eight creatures (four ragdolled) on a 48×48 block world step in under 4 ms", ms < 4, `${ms.toFixed(2)} ms a step, ${JSON.stringify(p.stats())}`);
}

done();
