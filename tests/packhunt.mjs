#!/usr/bin/env node
/**
 * 🐺 PACKHUNT (J, 8 Dec, on the mammoth throwing a wolf: "i want it to be realer because the wolf will likely always be
 * trying to get back to attacking the mammoth or flee after its first hit with its pack"; "There are no circular
 * boulders in the game!"). No page: the pack, the fight engine and the prop swap in Node.
 *
 *   node tests/packhunt.mjs
 *
 * A. Three wolves and a mammoth, 40 seeds: after the first hit some packs gather and strike again, others flee together.
 * B. One wolf followed from its throw: lands, skids, gets up, and strikes again.
 * C. Fleeing is together: nobody left lying, all the same way.
 * D. Bites land only at contact; no wolf walks through the mammoth.
 * D3. The tusks' swing throws a wolf in front of it, never one behind.
 * E. No round boulder: the boulder and the wolf in a mammoth file become blocks (right angles only); nor any other rock.
 * F. In the sandbox's field: a pack of four comes for a mammoth, never for a croc; its wolves are cubes.
 *
 * Covers: src/features/creatures/pack.ts, src/features/creatures/wolves.ts, src/features/creatures/blockprops.ts
 */
import "./lib/node-ts.mjs";
import { readFileSync, existsSync } from "node:fs";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
const F = await import("../src/features/creatures/fight.ts");
const K = await import("../src/features/creatures/pack.ts");
const P = await import("../src/features/creatures/prey.ts");
const B = await import("../src/features/creatures/blockprops.ts");
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** A hunt: `n` wolves and a mammoth that fights whoever comes in. */
function hunt(seed, { n = 3, seconds = 90, style = "mixed" } = {}) {
  const r = rng(seed), dt = 1 / 30;
  const mam = F.makeFighter({ id: "mammoth", name: "mammoth", x: 0, z: 0, r: 3, walk: 2.4, anger: 0.7, fear: 0.1 }, r);
  const pack = new K.Pack(Array.from({ length: n }, (_, i) => `w${i}`), 0, 22, K.PACK_STYLES[style], r);
  const bites = [], track = []; let inside = 0, spread = null;
  for (let t = 0; t < seconds && !pack.gone; t += dt) {
    for (const e of pack.step(dt, mam)) if (e.kind === "hit" && e.to === mam.id) { bites.push(e); F.takeHit(mam, e); }
    const foe = pack.threat(mam);
    if (foe && mam.phase !== "dead") for (const e of F.stepFight(mam, foe.f, dt, r)) {
      if (e.kind === "hit") pack.hurt(e.to, e.damage, e); else if (e.kind === "dodge") pack.dodge(e.to, mam);
    }
    for (const w of pack.alive) { if (!w.f.air && w.f.onGround && Math.hypot(w.f.x - mam.x, w.f.z - mam.z) < mam.r - 0.6) inside++; track.push({ t: pack.clock, id: w.f.id, role: w.role, phase: w.f.phase, x: w.f.x, z: w.f.z, y: w.f.y }); }
    if (pack.mood === "flee" && pack.alive.length > 1) { const l = pack.alive; spread = Math.max(...l.flatMap((a) => l.map((b) => Math.hypot(a.f.x - b.f.x, a.f.z - b.f.z)))); }
  }
  return { seed, pack, mam, bites, track, notes: pack.notes, inside, spread };
}

const runs = Array.from({ length: 40 }, (_, i) => hunt(i + 1));
/** What the pack did after its first hit: the first "again" or "flee" after the first bite or throw. */
const after = (h) => { const i = h.notes.findIndex((x) => x.what === "bite" || x.what === "thrown"); return i < 0 ? "none" : h.notes.slice(i).find((x) => x.what === "again" || x.what === "flee")?.what ?? "open"; };
const ends = runs.map(after), again = runs.filter((h) => after(h) === "again"), fled = runs.filter((h) => after(h) === "flee");
const restruck = again.filter((h) => { const i = h.notes.findIndex((x) => x.what === "again"); return h.notes.slice(i).some((x) => x.what === "strike"); });
check("A. after the first hit some packs regroup and strike again, others flee together", again.length >= 8 && fled.length >= 8 && restruck.length >= again.length * 0.9 && !ends.includes("none"),
  `40 seeds: ${again.length} again (${restruck.length} struck again; seed ${again[0]?.seed}), ${fled.length} fled (seed ${fled[0]?.seed}), ${ends.filter((e) => e === "open" || e === "none").length} other · mammoth lost ${runs.filter((h) => h.mam.phase === "dead").length}, wolves died ${runs.reduce((s, h) => s + h.notes.filter((x) => x.what === "died").length, 0)}`);

/* B */
const story = (h) => { for (let i = 0; i < h.notes.length; i++) { const a = h.notes[i]; if (a.what !== "thrown") continue; const rest = h.notes.slice(i + 1).filter((x) => x.id === a.id); const l = rest.findIndex((x) => x.what === "landed"), u = rest.findIndex((x) => x.what === "up"), s = rest.findIndex((x) => x.what === "strike"); if (l === 0 && u === 1 && s === 2) return { id: a.id, thrown: a.t, landed: rest[l].t, up: rest[u].t, strike: rest[s].t }; } return null; };
const told = runs.map((h) => ({ h, s: story(h) })).filter((x) => x.s), one = told[0];
const path = one ? one.h.track.filter((p) => p.id === one.s.id) : [], at = (t) => path.find((p) => p.t >= t) ?? path.at(-1);
const flew = one ? Math.hypot(at(one.s.landed).x - at(one.s.thrown).x, at(one.s.landed).z - at(one.s.thrown).z) : 0, slid = one ? Math.hypot(at(one.s.up).x - at(one.s.landed).x, at(one.s.up).z - at(one.s.landed).z) : 0;
const top = one ? Math.max(...path.filter((p) => p.t >= one.s.thrown && p.t <= one.s.landed).map((p) => p.y)) : 0;
check("B. a thrown wolf lands, skids, gets up and strikes again", told.length >= 5 && flew > 2 && top > 0.8 && slid > 0.2 && slid < flew,
  one ? `${told.length} of 40 hunts · seed ${one.h.seed} ${one.s.id}: thrown ${one.s.thrown}s, ${flew.toFixed(1)} blocks off and ${top.toFixed(1)} up, landed ${one.s.landed}s, slid ${slid.toFixed(2)}, up ${one.s.up}s, struck again ${one.s.strike}s` : "no wolf did all four");

/* C */
const run = runs.filter((h) => h.pack.mood === "flee"), left = run.filter((h) => h.pack.alive.some((w) => w.role !== "flee"));
const wide = Math.max(...run.map((h) => h.spread ?? 0));
check("C. they flee together: all of them, close by each other", run.length >= 8 && !left.length && run.every((h) => h.pack.gone) && wide > 3 && wide < 14, `${run.length} fled, ${left.length} left one behind, widest pack ${wide.toFixed(1)} blocks`);

/* D */
const worst = Math.max(...runs.flatMap((h) => h.bites.map((b) => b.gap)));
check("D. bites land only at contact, and no wolf walks through it", worst <= 0.11 && runs.every((h) => h.bites.length > 0) && runs.every((h) => h.inside < h.track.length * 0.005), `${runs.reduce((s, h) => s + h.bites.length, 0)} bites, widest gap ${worst.toFixed(3)}, steps inside ${runs.reduce((s, h) => s + h.inside, 0)}`);
const only = (s) => Array.from({ length: 10 }, (_, i) => after(hunt(i + 100, { style: s, n: 4 })));
const once = only("once"), back = only("again");
check("D2. the takes differ: 'once' always runs after a hit, 'again' mostly comes back", once.every((x) => x === "flee") && back.filter((x) => x === "again").length >= 7, `once ${once.join(" ")} · again ${back.join(" ")}`);

/* D3: its tusks sweep what is in front of it; a wolf at its back is safe. */
{
  const thrown = { front: 0, back: 0 };
  for (let s = 1; s <= 20; s++) {
    const r = rng(s), mam = { ...F.makeFighter({ id: "mammoth", name: "mammoth", x: 0, z: 0, r: 3, walk: 2.4 }, r), phase: "strike" };
    const pack = new K.Pack(["front", "back"], 0, 0, K.PACK_STYLES.mixed, r);
    Object.assign(pack.wolf("front").f, { x: 0.5, z: 4 }); Object.assign(pack.wolf("back").f, { x: 0.5, z: -4 });
    pack.step(1 / 30, mam);
    for (const id of ["front", "back"]) if (pack.wolf(id).f.air) thrown[id]++;
  }
  check("D3. the tusks' swing throws a wolf in front (it may dodge), never one behind", thrown.front >= 12 && thrown.front < 20 && thrown.back === 0, JSON.stringify(thrown));
}

/* E */
/** Every drawn face square to its mesh's own axes: blocks, not a ball. */
const square = (root) => { let drawn = 0, odd = 0; root.traverse((m) => { const n = m.isMesh && m.geometry.getAttribute("normal"); if (!n) return; for (let i = 0; i < n.count; i++) { drawn++; if (Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))) < 0.999) odd++; } }); return { drawn, odd }; };
{
  const root = new THREE.Group(), mk = (name, geo) => { const g = new THREE.Group(); g.name = name; const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()); m.name = name + "_mesh"; g.add(m); root.add(g); return m; };
  const ball = mk("mammoth_boulder", new THREE.SphereGeometry(0.75, 16, 12)), wolf = mk("mammoth_wolf", new THREE.CapsuleGeometry(0.3, 1)); mk("mammoth_root", new THREE.BoxGeometry(2, 2, 2));
  const was = square(root), n = B.blockProps(root), now = square(root), twice = B.blockProps(root);
  const size = new THREE.Box3().setFromObject(ball).getSize(new THREE.Vector3());
  /* No ball or ball-like rock anywhere the sandbox builds its places. */
  const places = ["src/features/creatures/biomegen.ts", "src/features/creatures/place.ts", "src/features/creatures/blockprops.ts", "src/features/creatures/prey.ts", "src/features/creatures/standins.ts", "src/features/models/placeWorld.ts", "src/features/environments/envgen.ts"];
  const round = places.filter((p) => existsSync(p) && /(Sphere|Icosahedron|Dodecahedron|Octahedron|Capsule)Geometry\(/.test(readFileSync(p, "utf8")));
  check("E. no round boulder: a model's boulder and wolf become blocks, and no place builds a ball", was.odd > 0 && n === 2 && twice === 0 && now.odd === 0 && now.drawn > 100 && size.x > 1 && size.x < 2 && wolf.children.length === 1 && !round.length, `${was.odd} round corners before, ${now.odd} after; rock ${size.toArray().map((v) => v.toFixed(2)).join(" x ")}; balls in ${round.join(", ") || "none"}`);
  const g = readFileSync("src/features/creatures/guest.ts", "utf8"), pl = readFileSync("src/features/models/stage/places.ts", "utf8");
  check("E2. both ways into the sandbox swap them (a creature that joins, and the one it opened on)", /blockProps\(root, /.test(g) && /blockProps\(root, /.test(pl));
  const speck = new THREE.Group(); speck.name = "mammoth_boulder"; speck.scale.setScalar(0.001);
  const fling = new THREE.AnimationClip("fling", 1, [new THREE.VectorKeyframeTrack("mammoth_boulder.position", [0, 1], [0, 0, 0, 5, 0, 0])]), walk = new THREE.AnimationClip("walk", 1, []);
  const top = new THREE.Group(); top.add(speck); B.blockProps(top, [fling, walk]); B.blockProps(top, [fling, walk]);
  const mix = new THREE.AnimationMixer(top), a = mix.clipAction(fling).play(); mix.update(0.5); const shown = speck.scale.x; a.stop(); mix.update(0.1);
  check("E3. the rock is full size while its clip plays, and a speck again after", shown === 1 && speck.scale.x < 0.01 && fling.tracks.length === 2 && walk.tracks.length === 0, `${shown} then ${speck.scale.x}`);
}

/* F */
{
  const world = { ground: () => 0, water: () => null, onMap: () => true }, dt = 1 / 30;
  const f = new P.PreyField(), at = new THREE.Vector3(), r = rng(5);
  const body = F.makeFighter({ id: "main", name: "mammoth", x: 0, z: 0, r: 3, walk: 2.4 }, r);
  const turned = new Set(); let hp = 100;
  const q = (name, id) => ({ id, name, busy: false, turnOn: (w) => turned.add(w), foe: () => ({ id, at: () => at.clone(), radius: () => 3, dead: () => hp <= 0, hurt: (by) => { hp -= by; return hp <= 0; }, fighter: () => body }) });
  for (let i = 0; i < 30 * 30; i++) f.hunt(dt, [q("croc_r3_t1", "c")], world);
  const croc = f.census().wolf?.alive ?? 0;
  let odd = -1, thrown = false, most = null; f.wolves.style = "again";
  for (let i = 0; i < 45 * 30; i++) {
    f.hunt(dt, [q("mammoth_r3_t1", "main")], world); f.step(dt, world, []);
    const w = f.list.find((p) => p.kind === "wolf"), now = f.census().wolf;
    if (now && (!most || now.alive + now.dead >= most.alive + most.dead)) most = now;
    if (w && odd < 0) odd = square(w.mesh).odd;
    if (w && i === 900) { const foe = f.foe(w.id); foe.hurt(12, { from: "main", hit: { kind: "hit", from: "main", to: w.id, at: [0, 0], gap: 0, damage: 12, knock: 1, dir: [1, 0], mass: 27, speed: 3, blocked: false } }); thrown = f.wolves.state()[0]?.wolves.some((v) => v.phase === "launched") ?? false; }
  }
  const c = most;
  check("F. in the sandbox a pack of four cube wolves comes for a mammoth, none for a croc; it turns on them; a blow throws one and it lives", croc === 0 && c && c.alive + c.dead === 4 && c.dead === 0 && odd === 0 && turned.size > 0 && hp < 100 && thrown, JSON.stringify({ croc, wolves: c, odd, turned: turned.size, hp, thrown }));
}
done();
