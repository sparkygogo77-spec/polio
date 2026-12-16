#!/usr/bin/env node
/**
 * 🫨 FEELPACK (J, 16 Dec 2026: "i want to finish the lanterns mod and i want doom done, lantern capabilities … gunplay
 * that rivals the best", with his Gemini pack as suggestions). No server. One check or more per item of the brief:
 *   1. The feel: the game's feel.json is untouched (the Builder's own lines are a layer over it); Play knows every game
 *      event and the 11 new ones; landings are felt from 1.2 blocks, by height × gravity (the moon lands light).
 *   2. The jump: coyote time (a press 100 ms after walking off an edge jumps; 200 ms later does not; never while lifted)
 *      and the buffer (a press 100 ms before landing jumps on landing; 250 ms before does not).
 *   3. Constructs: six, each forming from random points whose circles spread (not bottom up, not from the ring),
 *      see-through, shattering piece by piece outward from where it is struck, lit by the ring's light (no white flash).
 *   4. The green ring's anim map: no empty chain, no guess left, every clip it names is a real take and in range; the
 *      ring has the three new construct takes.
 *   5. Feel posts: a gun's, Doom's or a construct's post is felt once by a running watch and never late; the gun and
 *      Doom post their events; a Doom quake makes smart mobs near it scatter, each its own way, and leaves far ones be.
 *   6. Loop seams: a looping clip on any rig is eased onto its first frame (an attack is left alone), and every creature
 *      rig's looping play goes through it.
 *
 *   node tests/feelpack.mjs
 *
 * Covers: src/features/playtest/feel/feel.ts, src/features/playtest/feel/watch.ts, src/features/playtest/feel/bus.ts, src/features/playtest/feel/feel-builder.json, src/features/playtest/controls.ts, src/features/playtest/physics.ts, src/features/constructlab/forms.ts, src/features/constructlab/constructs/, src/features/animmap/maps/green-ring.animmap.json, src/features/fplab/clips/ring-construct.json, src/features/fplab/clip.ts, src/features/creatures/smart/quakes.ts, src/features/creatures/smart/field.ts, src/features/creatures/blend.ts
 */
import "./lib/node-ts.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checker } from "./header-lib.mjs";
import { Sim } from "./lib/smart-sim.mjs";

const { check: check0, done } = checker();
const check = (ok, name) => check0(name, ok === true);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => path.join(ROOT, "src", p);
const read = (p) => fs.readFileSync(src(p), "utf8");
const json = (p) => JSON.parse(read(p));
const mod = (p) => import(new URL(`../src/${p}`, import.meta.url).href);

/* ---- 1. the feel ---- */
const Fe = await mod("features/playtest/feel/feel.ts");
const sync = await mod("features/playtest/feel/sync.mjs");
const game = json("features/playtest/feel/feel.json"), builder = json("features/playtest/feel/feel-builder.json");
const same = sync.same();
check(same !== false, `the game's feel.json is still the game's own (${same === null ? "mod not on this PC" : "byte for byte"})`);
const play = Fe.layered(game, builder);
check([...Fe.KINDS, ...Fe.BUILDER_KINDS].every((k) => play.events[k]) && Fe.BUILDER_KINDS.every((k) => !game.events[k]), `Play knows all ${Fe.KINDS.length} game events and the ${Fe.BUILDER_KINDS.length} new ones (none of them in the game's file)`);
check(play.land.min_blocks === 1.2 && play.land.full_blocks === game.land.full_blocks && game.land.min_blocks === 3, "landings from 1.2 blocks in the Builder (the game's file keeps 3)");
const land = (h, g) => Fe.landing(h, g, play.land.min_blocks, play.land.full_blocks, play.land.curve);
check(land(1, 1) === 0 && land(2, 1) > 0 && land(2, 1) < 0.02 && Fe.fall(2, 3, 24) === 0, `a 2-block drop is a whisper (${land(2, 1).toFixed(4)}); the game felt none`);
check(land(12, 0.16) < land(12, 1) * 0.2 && land(12, 0.16) === land(12 * 0.16, 1), `on the moon a 12-block fall lands as a ${(12 * 0.16).toFixed(1)}-block one at home (${land(12, 0.16).toFixed(3)} against ${land(12, 1).toFixed(3)})`);
check(Fe.landing(9, 1, 3, 24, 1) === Fe.fall(9, 3, 24), "with home gravity and no curve it is the game's own landing");

/* ---- 2. the jump ---- */
const P = await mod("features/playtest/physics.ts");
const C = await mod("features/playtest/controls.ts");
/* a ledge: ground (top at 0) for z ≥ 0, a floor 8 lower past the edge; the player walks along −Z off it */
const ledge = { solid: (x, y, z) => (z >= 0 ? y < 0 : y < -8) };
const flat = { solid: (_x, y) => y < 0 };
const TICK = 0.05;
function offEdge(waitTicks) {
  const p = P.newPlayer([0.5, 0, 1.2]);
  P.step(ledge, p, { yaw: 0, pitch: 0 }, TICK);
  let t = 0;
  while (p.onGround && t++ < 200) P.step(ledge, p, { yaw: 0, pitch: 0, forward: true }, TICK);
  for (let i = 0; i < waitTicks; i++) P.step(ledge, p, { yaw: 0, pitch: 0, forward: true }, TICK);
  P.step(ledge, p, { yaw: 0, pitch: 0, forward: true, jump: true }, TICK);
  P.step(ledge, p, { yaw: 0, pitch: 0, forward: true }, TICK);
  return p.vel[1];
}
check(offEdge(0) > 3 && offEdge(1) > 3, `Space 50-100 ms after walking off the edge still jumps (up ${offEdge(1).toFixed(1)} blocks/s)`);
check(offEdge(4) < 0, `Space 250 ms after walking off falls (${offEdge(4).toFixed(1)} blocks/s)`);
function dropAndPress(earlyTicks) {
  const run = (pressAt) => {
    const p = P.newPlayer([0.5, 4, 0.5]);
    let landed = -1, jumpedAfter = false;
    for (let i = 0; i < 80; i++) {
      P.step(flat, p, { yaw: 0, pitch: 0, jump: i === pressAt }, TICK);
      if (landed < 0 && p.onGround) landed = i;
      if (landed >= 0 && i > landed && i <= landed + 4 && p.vel[1] > 3) jumpedAfter = true;
    }
    return { landed, jumpedAfter };
  };
  const dry = run(-1);
  return run(dry.landed - earlyTicks).jumpedAfter;
}
check(dropAndPress(1) && dropAndPress(2), "Space up to 100 ms before landing jumps as you land (the buffer)");
check(!dropAndPress(5), "Space 250 ms before landing is not kept");
const g = C.newJumpGate(); C.jumpGate(g, true, false); const lifted = C.jumpGate(g, false, true, true);
check(!lifted.late, "no coyote jump while something lifts you (a web line, a launch)");

/* ---- 3. constructs ---- */
const Fo = await mod("features/constructlab/forms.ts");
const M = await mod("features/constructlab/model.ts");
const dir = src("features/constructlab/constructs");
const all = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const lab = read("features/constructlab/ConstructLab.tsx");
check(all.length === 6 && all.every((c) => c.form) && all.every((c) => lab.includes(`./constructs/${c.id}.json`)), `six constructs, every one with its form and on the lab page (${all.map((c) => c.id).join(", ")})`);
const corr = (xs, ys) => { const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sx += (xs[i] - mx) ** 2; sy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy || 1); };
for (const c of all) {
  const f = M.formOf(c, M.gameValues(c)), ps = Fo.piecesOf(f, c.model);
  const at = (t) => ps.map((p) => Fo.pieceAt(f, p, t));
  const shown = (t) => at(t).filter((n) => n.alpha > 0.01).length;
  const home = at(f.formS + f.holdS * 0.5).every((n, i) => n.p === ps[i].home);
  const early = shown(f.formS * 0.2), mid = shown(f.formS * 0.5);
  /* not bottom up and not from the ring: when a piece forms hardly follows its height or its distance from the ring */
  const kH = corr(ps.map((p) => p.formK), ps.map((p) => p.home[1])), kR = corr(ps.map((p) => p.formK), ps.map((p) => Math.hypot(p.home[0] - Fo.RING[0], p.home[1] - Fo.RING[1], p.home[2] - Fo.RING[2])));
  /* shatter: those nearest the strike go first */
  const s1 = f.formS + f.holdS + f.shatterS * 0.25, gone = at(s1).map((n, i) => n.p !== ps[i].home);
  const fGone = ps.filter((_, i) => gone[i]).map((p) => p.far), fKept = ps.filter((_, i) => !gone[i]).map((p) => p.far);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  let maxA = 0, maxL = 0; for (let t = 0; t < Fo.loopS(f); t += 0.05) { for (const n of at(t)) maxA = Math.max(maxA, n.alpha); maxL = Math.max(maxL, Fo.lightLevel(f, t)); }
  const end = at(Fo.loopS(f) - 0.05).every((n) => n.alpha < 0.01);
  check(ps.length > 100 && ps.length <= Fo.MAX_PIECES && early > 0 && early < mid && mid < ps.length && home && kH < 0.5 && kR < 0.6 && avg(fGone) < avg(fKept) && maxA <= 0.99 && maxL <= 1.3 + 1e-9 && end,
    `${c.emoji} ${c.name}: ${ps.length} pieces; ${early} then ${mid} formed (height r=${kH.toFixed(2)}, ring r=${kR.toFixed(2)}); breaks from the strike (${avg(fGone).toFixed(2)} < ${avg(fKept).toFixed(2)}); at most ${maxA.toFixed(2)} opaque, light ≤ ${maxL.toFixed(2)}; all gone by the end`);
}
const f0 = M.formOf(all[0], M.gameValues(all[0]));
check(JSON.stringify(Fo.feelBetween(f0, 0.01, Fo.loopS(f0) + 0.02)) === JSON.stringify(["construct_shatter", "construct_form"]), "a loop posts construct_shatter as it breaks and construct_form as it forms again");
check(Fo.lightAt(f0, f0.formS + 0.1) > Fo.lightAt(f0, 0.05), "the ring's light rises as it forms (RINGTEN2's ringLight)");

/* ---- 4. the green ring's anim map ---- */
const map = json("features/animmap/maps/green-ring.animmap.json");
const takes = { "ring-construct": json("features/fplab/clips/ring-construct.json"), "lantern-charge": json("features/fplab/clips/lantern-charge.json") };
const refs = [];
for (const a of map.anims) for (const n of a.chain) { if (n.clip) refs.push(n.clip); for (const v of n.variants ?? []) refs.push(v.clip); }
const bad = refs.filter((r) => { const t = takes[r.file]?.takes.find((x) => x.id === r.take); return !t || (r.from ?? 0) < 0 || (r.to ?? 0) > t.duration + 1e-9 || (r.from ?? 0) > (r.to ?? t.duration); });
check(map.anims.every((a) => a.chain.length > 0), `no empty chain (${map.anims.map((a) => `${a.id} ${a.chain.length}`).join(", ")})`);
check(!JSON.stringify(map).includes("guessed"), "no guessed step or link left");
check(bad.length === 0 && refs.length >= 10, `every clip it names is a real take, in range (${refs.length} named${bad.length ? `; bad: ${JSON.stringify(bad)}` : ""})`);
const ids = takes["ring-construct"].takes.map((t) => t.id);
check(["beam-lance", "cage-dome", "blade-slash"].every((t) => ids.includes(t)) && ids.length === 6, `the ring's construct takes: ${ids.join(", ")}`);
const Cl = await mod("features/fplab/clip.ts");
for (const t of takes["ring-construct"].takes.slice(3)) {
  const tl = Cl.constructTimeline(t.construct);
  check(tl.cells.length > 20 && tl.seeds.length === t.construct.points, `${t.id}: ${tl.cells.length} cells from ${tl.seeds.length} random points`);
}

/* ---- 5. feel posts, Doom quakes ---- */
const bus = await mod("features/playtest/feel/bus.ts");
const W = await mod("features/playtest/feel/watch.ts");
const feel = new Fe.Feel(play), watch = new W.FeelWatch(feel);
const still = { pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, onGround: true, sprinting: false, flying: false, charge: 0 };
watch.tick(still);
bus.postFeel("gun_fire", 1);
watch.tick(still);
const felt = feel.liveKinds().filter((k) => k === "gun_fire").length;
watch.tick(still);
check(felt === 1 && feel.liveKinds().filter((k) => k === "gun_fire").length === 1, "a gun's post is felt once by a running watch");
bus.postFeel("doom_beam_impact", 1, 1, performance.now() - 2000);
const w2 = new W.FeelWatch(new Fe.Feel(play));
w2.tick(still);
check(!feel.missing.size && w2["feel"].liveKinds().length === 0, "a post from before a watch started, or older than 0.4 s, is never felt late");
const gunSrc = read("features/play/gun.ts"), doomSrc = read("features/skins/doom/hands.ts");
check(["gun_fire", "gun_ads", "gun_reload", "gun_empty"].every((k) => gunSrc.includes(`postFeel("${k}"`)), "the gun posts gun_fire, gun_ads, gun_reload and gun_empty");
check(["doom_beam_start", "doom_beam_hold", "doom_beam_impact", "doom_cast"].every((k) => doomSrc.includes(`postFeel("${k}"`)) && /postQuake\(/.test(doomSrc), "Doom posts its beam's start, hold and impact, its cast, and a quake where the ground splits");
const F = await mod("features/creatures/smart/field.ts");
const Q = await mod("features/creatures/smart/quakes.ts");
const s = new Sim(F, {});
const near = [s.add("cow", 4, 0), s.add("cow", -3, 2), s.add("pig", 0, 5), s.add("sheep", 2, -4)], far = s.add("cow", 60, 0);
s.run(1);
Q.postQuake(0, 0, 14);
s.run(0.4);
const fled = near.filter((b) => s.order(b)?.act === "flee" && /ground split/.test(s.order(b).say));
s.run(2.5);
const out = near.map((b) => Math.hypot(b.x, b.z));
const heads = near.map((b) => Math.atan2(b.x, b.z));
const spread = Math.max(...heads) - Math.min(...heads);
check(fled.length === near.length && out.every((d) => d > 6) && spread > 1, `a Doom ravine opening among four animals scatters all four (now ${out.map((d) => d.toFixed(1)).join(", ")} blocks out, ${(spread * 57.3).toFixed(0)}° apart)`);
check(!/ground split/.test(s.order(far)?.say ?? ""), "one 60 blocks away carries on");

/* ---- 6. loop seams ---- */
const THREE = await import("three");
const B = await mod("features/creatures/blend.ts");
const mk = (n, d, t) => new THREE.AnimationClip(n, d, t);
const seamClip = (name) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack("leg.position[x]", [0, 0.5, 1], [0, 1, 0.6])]);
const walk = seamClip("walk"), mended = B.loopClip(walk, mk), again = B.loopClip(walk, mk);
const endV = mended.tracks[0].values.at(-1), startV = mended.tracks[0].values[0];
check(mended !== walk && again === mended && Math.abs(endV - startV) < 1e-6, `a walk whose end is 0.6 off its start loops with no seam (end ${endV.toFixed(3)}), made once`);
const atk = seamClip("attack_bite");
check(B.loopClip(atk, mk) === atk, "an attack plays as it is");
const sites = { "features/creatures/clips.ts": 1, "features/creatures/CreatureStage.ts": 1, "features/hub/floor/FloorStage.ts": 1, "features/models/stage/life.ts": 4 };
const miss = Object.entries(sites).filter(([f, n]) => (read(f).match(/loopClip\(/g) ?? []).length < n);
check(!miss.length, `every creature rig's looping play eases its seam (spider sim, creature stage, hub floor, sandbox models${miss.length ? `; missing: ${miss.map((m) => m[0]).join(", ")}` : ""})`);

done();
