#!/usr/bin/env node
/**
 * 🎭 DOOM_BEAM_LAB: the disconnected twin air-beam, the crackle that forms and falls in, the real iron test walls and the
 * Doom ability swap, headless:
 *   - the orb sits forward and above, its aim lags the crosshair by the aim delay, the beam widens with distance, the orb is
 *     small in first person (a slice of the view) and bigger in third;
 *   - crackle cubes form fast then shrink, and fall in (down the lance, into the gauntlet, from the air into the beam): their
 *     distance from the line drops through life, never a constant orbit; four formations take turns;
 *   - two real iron walls of the sandbox's own blocks (BlockEdits); the air-beam bores through both, iron holds longer, and a
 *     mob behind them is struck; mobs off the beam are not;
 *   - the Doom abilities swap through the hotbar and inventory (keys 4..9), and the play hand routes them.
 *   node tests/doom-beam-lab.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);
globalThis.performance ??= { now: () => Date.now() };

const THREE = await import("three");
const { AirBeam, AIR_DEFAULTS, CrackleSwarm, FORMATIONS, moteSize, moteRadius, DoomBeamLab, ironWallCells, HOLD } = await import("../src/features/play/doomBeamLab.ts");
const { Hotbar, ITEMS, POWERS, DOOM_ABILITIES, DOOM_EXTRA } = await import("../src/features/play/hotbar.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const r2 = (n) => Math.round(n * 100) / 100;

/* ───────── the air-beam orb ───────── */
{
  const eye = new THREE.Vector3(0, 10, 0), look = new THREE.Vector3(0, 0, -1), b = new AirBeam();
  for (let i = 0; i < 60; i++) b.step(1 / 60, eye, look, 30);
  const up = b.orb.y - eye.y, fwd = eye.z - b.orb.z, ang = THREE.MathUtils.radToDeg(Math.atan2(up, fwd));
  ok(fwd > 2 && up > 0.3, "the orb floats forward and above your eye", JSON.stringify(b.orb));
  ok(Math.abs(ang - AIR_DEFAULTS.angle) < 0.5, `it sits at the shoot angle (${r2(ang)}° for ${AIR_DEFAULTS.angle}°)`);
  ok(b.lag() < 0.2 && b.aim.y < 0, "settled, it points down onto the crosshair", `${b.lag()}`);
  /* turn 30° at once: the beam follows, late by the aim delay */
  const turned = new THREE.Vector3(Math.sin(Math.PI / 6), 0, -Math.cos(Math.PI / 6));
  const follow = (delay) => {
    const a = new AirBeam({ aimDelay: delay }); for (let i = 0; i < 60; i++) a.step(1 / 60, eye, look, 30);
    const trace = []; for (let i = 0; i < 90; i++) { a.step(1 / 60, eye, turned, 30); trace.push(a.lag()); } return trace;
  };
  const slow = follow(0.4), fast = follow(0.1), none = follow(0);
  ok(slow[0] > 15 && fast[0] > 10, "the turn first leaves the beam behind", `${r2(slow[0])} ${r2(fast[0])}`);
  ok(slow.every((v, i) => i === 0 || v <= slow[i - 1] + 1e-6), "it closes in smoothly (no overshoot, no jumps)");
  ok(slow[11] > fast[11] * 2, `a longer delay lags longer (0.2 s in: ${r2(slow[11])}° at 0.4 s delay, ${r2(fast[11])}° at 0.1 s)`);
  ok(slow[89] < 1.5 && fast[40] < 0.5, "and both catch up", `${r2(slow[89])} ${r2(fast[40])}`);
  ok(none[0] < 0.01, "aim delay 0 is locked on");
  /* widens with distance */
  const w = [0, 10, 40, 90].map((d) => b.radiusAt(d));
  ok(w.every((v, i) => i === 0 || v > w[i - 1]) && w[3] > w[0] * 5, `it widens with distance (radius ${w.map(r2).join(" → ")})`);
  /* small in first person, bigger in third */
  const s1 = b.screenShare(eye, 70, false), s3 = b.screenShare(eye, 70, true);
  ok(s1 > 0.04 && s1 < 0.15, `first person: the orb is ${Math.round(s1 * 100)}% of the view tall (big enough to guide, not covering)`);
  ok(b.orbRadius(true) > b.orbRadius(false) * 2 && s3 > s1 * 2, `third person: the orb is ${r2(b.orbRadius(true) / b.orbRadius(false))}x bigger`);
  const moved = new AirBeam({ side: 1.5, forward: 4, angle: 25 }); for (let i = 0; i < 60; i++) moved.step(1 / 60, eye, look, 30);
  ok(moved.orb.x > 1.3 && eye.z - moved.orb.z > 3.8 && moved.orb.y - eye.y > 1.7, "you can move the orb about (side, forward, angle)", JSON.stringify(moved.orb));
}

/* ───────── the crackle: forms fast, shrinks, falls in ───────── */
{
  ok(moteSize(0.12) === 1 && moteSize(0.06) === 0.5 && moteSize(0.9) < 0.15 && moteSize(1) === 0, "a mote forms in the first eighth of its life, then shrinks away");
  const sw = new CrackleSwarm();
  const a = { from: new THREE.Vector3(0, 0, 0), dir: new THREE.Vector3(0, 0, -1), len: 20 };
  const forms = new Set();
  for (const mode of ["lance", "absorb", "dissipate", "lance"]) sw.spawn(mode, 0, 8);
  for (const m of sw.motes) forms.add(m.form);
  ok(forms.size === FORMATIONS.length, `formations take turns (${[...forms].join(", ")})`);
  const track = new Map(sw.motes.map((m) => [m, []]));
  for (let i = 0; i < 80; i++) { for (const m of sw.motes) if (track.has(m)) track.get(m).push(sw.sample(m, a)); sw.step(1 / 60); }
  const byMode = { lance: [], absorb: [], dissipate: [] };
  for (const [m, list] of track) byMode[m.mode].push({ m, list: list.map((x) => ({ r: x.r, size: x.size, along: x.along })) });
  for (const mode of Object.keys(byMode)) {
    const all = byMode[mode], ends = all.map(({ list }) => list[list.length - 1]), starts = all.map(({ list }) => list[0]);
    const falls = all.every(({ list }) => list.every((x, i) => i === 0 || x.r <= list[i - 1].r + 1e-9) && list[list.length - 1].r < list[0].r * 0.75);
    const shrinks = all.every(({ list }) => { const peak = Math.max(...list.map((x) => x.size)); return list[list.length - 1].size < peak * 0.85; });
    ok(falls, `${mode}: every mote's distance from the line falls through its life (no constant-radius orbit)`, JSON.stringify(all.slice(0, 2).map(({ list }) => list.map((x) => r2(x.r)))));
    ok(shrinks, `${mode}: and it shrinks after it forms`);
    if (mode === "lance") ok(all.every(({ list }) => list[list.length - 1].along > list[0].along), "lance: they run down the lance as they shrink");
    if (mode === "absorb") ok(all.every(({ list }) => list[list.length - 1].along < list[0].along && list[list.length - 1].r < 0.15), "absorb: they are pulled back into the gauntlet");
    if (mode === "dissipate") ok(Math.min(...starts.map((x) => x.r)) > 0.8 && Math.max(...ends.map((x) => x.r)) < Math.min(...starts.map((x) => x.r)), "dissipate: they start out in the air and are drawn into the beam");
  }
  ok(moteRadius("absorb", 0.5) < moteRadius("lance", 0.5), "absorbed ones fall in fastest");
}

/* ───────── the iron test walls, the air-beam through them, mobs passing ───────── */
{
  const GROUND = 4;
  const world = { solid: (x, y, z) => y < GROUND, heightAt: () => GROUND, blockAt: (x, y) => (y < GROUND - 1 ? "stone" : "grass_block") };
  const edits = new BlockEdits(), lab = new DoomBeamLab(), scene = new THREE.Scene();
  const eye = new THREE.Vector3(0.5, GROUND + 1.62, 0.5), cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 500);
  cam.position.copy(eye); cam.lookAt(eye.x, eye.y, eye.z - 10); cam.updateMatrixWorld();
  const look = cam.getWorldDirection(new THREE.Vector3());
  const plan = ironWallCells(eye, look, () => GROUND);
  ok(plan.walls.length === 2 && plan.walls[0].at < plan.walls[1].at && plan.axis === "z" && plan.sign === -1, "two walls across your look, one behind the other");
  const { placed } = lab.spawnWall(edits, world, eye, look);
  const first = plan.walls[0].cells, second = plan.walls[1].cells;
  ok(placed === 216 && plan.cells.every((c) => edits.solid(world, ...c) && edits.kindOf(world, ...c) === "iron_block"), `${placed} real iron blocks placed (solid, kind iron_block)`);
  ok(edits.own.size >= 216 && [...edits.own.values()].filter((o) => o.kind === "iron_block" && o.placed).length === 216, "they are the sandbox's own block layer (breakable like any placed block)");
  ok(HOLD.iron > HOLD.other * 3, "iron holds the beam longer than other blocks");
  /* mobs: one walking behind both walls in the beam's line, one well off to the side */
  const mob = (id, x, z) => { const root = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6)); root.position.set(x, GROUND + 0.9, z); root.updateMatrixWorld(); const m = { id, root, hits: 0, hurt() { m.hits++; } }; return m; };
  const behind = mob("behind", 0.5, -22), aside = mob("aside", 9.5, -12), mobs = [behind, aside];
  const palms = [new THREE.Vector3(0.4, eye.y - 0.3, eye.z - 0.5), new THREE.Vector3(-0.4, eye.y - 0.3, eye.z - 0.5)];
  const F = (mode, extra = {}) => lab.frame({ dt: 1 / 60, camera: cam, scene, eye, world, worldRoot: null, blocks: edits, creatures: () => mobs, palms, third: false, mode, ...extra });
  for (let i = 0; i < 20; i++) F("air");
  ok(lab.swarm.motes.length > 0 && lab.swarm.motes.every((m) => m.mode === "absorb") && new Set(lab.swarm.motes.map((m) => m.anchor)).size === 2, "held, both gauntlets twirl crackle (absorbing into each)");
  ok(lab.info().k === 0, "no orb until you fire");
  lab.use(true);
  let firstIron = -1;
  for (let i = 0; i < 60 * 8; i++) { F("air"); if (firstIron < 0 && lab.stats.iron > 0) firstIron = i / 60; }
  const info = lab.info();
  const pierced = (cells) => cells.filter((c) => !edits.solid(world, ...c)).length;
  ok(info.k === 1 && info.motes > 50 && info.modes.lance > 0 && info.modes.dissipate > 0 && info.modes.absorb > 0, "firing: the orb is formed, crackle runs down the beam and is drawn in from the air", JSON.stringify(info.modes));
  ok(firstIron >= HOLD.iron - 0.05, `the first iron gives after ${r2(firstIron)} s of beam`);
  ok(pierced(first) > 0 && pierced(second) > 0, `the beam bores through the first wall (${pierced(first)} blocks) and the one behind it (${pierced(second)})`, JSON.stringify(info));
  ok(info.iron > 0, `iron broken: ${info.iron} of ${info.broke}`);
  ok(behind.hits > 0 && aside.hits === 0, `the mob behind the walls is struck (${behind.hits}), the one off to the side is not`);
  ok(info.widthFar > info.widthNear, `the beam is wider where it lands (${info.widthNear} → ${info.widthFar})`);
  const D = lab["drawn"];
  ok(D && D.orb.visible && D.beam.visible && D.black.count > 0 && D.green.count > 0, "drawn: the orb, the beam and the black/green crackle cubes");
  const pos = D.beam.geometry.getAttribute("position"); let nearR = 0, farR = 0;
  for (let i = 0; i < pos.count; i++) { const rr = Math.hypot(pos.getX(i), pos.getY(i)); if (pos.getZ(i) < 0.01) nearR = Math.max(nearR, rr); else farR = Math.max(farR, rr); }
  ok(farR > nearR * 1.3, `the drawn beam widens along its length (${r2(nearR)} → ${r2(farR)})`);
  lab.use(false);
  for (let i = 0; i < 120; i++) F("air");
  ok(lab.info().k === 0 && !D.beam.visible, "let go: the orb goes out");
  /* the single lance's crackle (Tweak A) */
  lab.swarm.clear();
  for (let i = 0; i < 30; i++) F("lance", { lance: { from: palms[0], to: eye.clone().add(new THREE.Vector3(0, 0, -15)), k: 1 } });
  const lm = lab.info().modes;
  ok(lm.lance > 0 && lm.absorb > 0 && lm.dissipate > 0, "the single lance gets the same crackle: down the lance, into the gauntlet, in from the air", JSON.stringify(lm));
  const left = lab.clearWall(edits, world);
  ok(left > 0 && plan.cells.every((c) => edits.kindOf(world, ...c) !== "iron_block"), `Clear iron takes the rest away (${left})`);
}

/* ───────── swapping Doom abilities ───────── */
{
  ok(DOOM_EXTRA.every((x) => ITEMS.includes(x) && x.kind === "power"), "the air-beam and the mountain lift are in the inventory as powers");
  ok(DOOM_ABILITIES.every((a) => ITEMS.some((x) => x.id === a.id)) && DOOM_ABILITIES.length === 6, "every Doom ability is an item");
  const h = new Hotbar(), before = h.slots.slice(0, 3).map((x) => x?.id);
  const n = h.loadDoom();
  ok(n === 6 && h.slots.slice(3).map((x) => x?.id).join() === DOOM_ABILITIES.map((a) => a.id).join(), "Doom hotbar: keys 4 to 9 hold every ability");
  ok(h.slots.slice(0, 3).map((x) => x?.id).join() === before.join(), "and keys 1 to 3 keep what they had");
  ok(h.held.id === "doom_gauntlet", "the single lance in hand first");
  h.press(4); ok(h.held.id === "doom_air" && h.held.take === "air", "key 5: the twin air-beam");
  h.press(5); ok(h.held.id === "doom_sphere", "key 6: the sphere");
  h.press(6); ok(h.held.id === "doom_lift" && h.held.take === "lift", "key 7: the mountain lift");
  h.pick("doom_air"); ok(h.held.id === "doom_air" && h.selected === 4, "picking it in the inventory goes to its own slot");
  h.loadDoom(); ok(h.slots.filter((x) => x?.id === "doom_air").length === 1, "loading again never doubles one");
  const g = new Hotbar(); g.pick("doom_gauntlet"); const seen = []; for (let i = 0; i < 4; i++) { seen.push(g.held.take); g.nextPower(); }
  ok(seen.join() === "gauntlet,twin,sphere,nova" && POWERS.length === 4, "R still goes round the four beams and bursts as before");
}

/* ───────── the play hand routes them (needs a DOM-free PlayKit; skipped if it cannot be built here) ───────── */
try {
  globalThis.requestAnimationFrame ??= () => 0; globalThis.cancelAnimationFrame ??= () => {};
  globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
  globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }), width: 0, height: 0 }) };
  const { PlayKit } = await import("../src/features/play/kit.ts");
  const kit = new PlayKit(), item = (id) => ITEMS.find((x) => x.id === id);
  kit.equip(item("doom_air")); ok(kit.ability() === "air" && !kit.doom.firing, "the hand: the air-beam in hand (the palms' own beam stays off)");
  kit.attack(true); ok(kit.beamLab.air.firing && !kit.doom.firing, "left button fires the air-beam");
  kit.equip(item("doom_gauntlet")); ok(!kit.beamLab.air.firing && kit.ability() === "gauntlet" && kit.doom.power === "gauntlet", "swap to the lance: the air-beam stops, the lance is ready");
  kit.attack(true); ok(kit.doom.firing && !kit.beamLab.air.firing, "left button pours the lance"); kit.attack(false);
  kit.equip(item("doom_lift")); ok(kit.ability() === "lift" && kit.use({ x: 0, feet: 0, z: 0 }) === true, "the mountain lift: right-click is its grip");
  kit.equip(item("doom_sphere")); ok(kit.ability() === "sphere" && kit.doom.power === "sphere", "and the sphere");
  ok(kit.state().ability === "sphere" && typeof kit.state().beamLab.broke === "number", "state() reports the ability and the lab");
  kit.dispose();
} catch (e) { console.log("skip", "the play hand (PlayKit needs a browser here):", String(e?.message ?? e).slice(0, 160)); }

console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);
