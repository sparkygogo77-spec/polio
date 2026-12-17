#!/usr/bin/env node
/**
 * 🧠 SMARTMOBS: the brains in J's own models. No page: the sandbox's real step (`stage/smart.ts`), real creatures
 * (`Guest`, with his .glb files from Documents/LanternLive) and the real farm animals on the sandbox's real land. A
 * check whose file is not on this PC is skipped, not passed.
 *
 *   node tests/smartmobs-bodies.mjs
 *
 * Covers: src/features/models/stage/smart.ts, src/features/creatures/guest.ts, src/features/creatures/prey.ts
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";
globalThis.self = globalThis;
globalThis.window ??= { location: { search: "" }, setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
globalThis.localStorage ??= globalThis.window.localStorage;
/* The bundler reads a .json import with no word about its type; Node wants one. */
registerHooks({ load(url, ctx, next) { return /\.json$/.test(url) ? { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true } : next(url, ctx); } });
const { check, done } = checker();
const src = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);
const G = await src("creatures/guest.ts"), P = await src("creatures/prey.ts"), T = await src("creatures/terrain.ts"), S = await src("models/stage/smart.ts");
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const FILES = { trex: ["trex", "trex_r1_t1.glb"], croc: ["croc", "croc_r1_t1.glb"], mammoth: ["mammoth", "mammoth_r1_t1.glb"] };

/** A sandbox with no page: the land world's own ground and water, its guests and animals. */
export class Box {
  constructor() {
    this.scene = new THREE.Scene(); this.guests = []; this.senseOver = {}; this.life = null; this.zombieMode = null; this.person = null; this.world = { base: new THREE.Vector3(), person: null, water: false };
    this.gen = { ground: "land", seed: 5, groundAt: (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z)), waterAt: (x, z) => T.waterAt("land", x, z), nearestWater: (x, z, d) => T.nearestWater("land", x, z, d), onMap: (x, z) => Math.abs(x) < 120 && Math.abs(z) < 120 };
    this.prey = P.preyFieldOf(this.scene); this.ground = (x, z) => this.gen.groundAt(x, z);
    this.w = { ground: this.ground, water: (x, z) => this.gen.waterAt(x, z), onMap: this.gen.onMap }; this.hits = 0; this.t = 0;
  }
  mainIsItem() { return true; } wakeFights() {}
  foe(id) { if (id.startsWith("prey:")) return this.prey.foe(id); const g = this.guests.find((x) => x.id === id); return g ? { id, at: () => g.base.clone(), radius: () => g.radius, hurt: (by, blow) => g.hurt(by, blow?.part, blow), dead: () => g.status.dead, fighter: () => g.fighter, parts: () => g.parts(), dodge: (f) => g.dodge(f) } : null; }
  async guest(file, id, x, z) {
    const gl = await loadGlb(file), g = new G.Guest(id, id, file.replace(/\\/g, "/"), gl.scene, gl.animations, true, 0, 7 + this.guests.length, false);
    g.mixer.update(0); this.scene.add(g.root); g.wet = { water: this.w.water, nearest: this.gen.nearestWater }; g.foeOf = (i) => this.foe(i); g.others = () => []; g.place(x, z, this.ground); this.guests.push(g); return g;
  }
  animal(kind, x, z, young = false) { const m = P.MOBS[kind], p = new P.PreyAnimal(`prey:${kind}:t${this.prey.list.length}`, kind, null, (Math.max(m.w, m.long) / 2) * (young ? 0.5 : 1), "world", x, this.ground(x, z), z, young); this.prey.group.add(p.mesh); this.prey.list.push(p); return p; }
  step(dt = 0.05) { this.t += dt; S.stepSmart.call(this, dt); for (const g of this.guests) { g.step(dt, this.ground); this.hits += g.events.filter((e) => e.kind === "hit").length; g.events.length = 0; } this.prey.step(dt, this.w, []); }
  run(s, f, dt = 0.05) { for (let t = 0; t < s; t += dt) { this.step(dt); if (f?.() === true) return true; } return false; }
  need(id, n) { this.step(0.01); S.smartNeeds(this, id, n); }
  say(id) { return S.smartState.call(this).mobs.find((m) => m.id === id); }
}
const file = (k) => join(LIB, ...FILES[k]), have = (k) => { const ok = existsSync(file(k)); if (!ok) console.log(`skipped: no ${FILES[k][1]} on this PC`); return ok; };
/** Dry, open ground near a spot. */
const open = (b, x, z) => b.gen.waterAt(x, z) === null;

if (have("trex")) {
  const b = new Box(), g = await b.guest(file("trex"), "trex_a", 0, 0), c = b.animal("cow", 5, 14);
  g.heading = 0; b.need("trex_a", { hunger: 0.02, thirst: 0, tired: 0 });
  b.run(8); const fed = { dead: c.dead, says: g.why };
  b.need("trex_a", { hunger: 0.95 }); const acts = new Set(); let ate = false;
  b.run(70, () => { const s = b.say("trex_a"); if (s) acts.add(s.act); if (s?.act === "eat" && s.needs.hunger < 0.6) ate = true; return ate; });
  check("A. J's T-rex, fed, leaves the cow; hungry, it hunts it with real strikes, kills it, then eats it", !fed.dead && c.dead && b.hits > 0 && ate, `fed: cow alive ${!fed.dead} ("${fed.says}") · hungry: ${[...acts].join(", ")} · ${b.hits} hits · cow dead ${c.dead} · ate ${ate}`);
  const b2 = new Box(), t = await b2.guest(file("trex"), "trex_b", 0, 0), herd = [0, 1, 2, 3].map((i) => b2.animal("cow", -46 + i * 2, -40 + (i % 2) * 2)), calf = b2.animal("cow", -43, -37, true);
  b2.run(1); t.place(-44, -60, b2.ground); t.heading = 0; b2.need("trex_b", { hunger: 0.02, thirst: 0, tired: 0 }); const said = new Set(); let ring = 0;
  b2.run(8, () => { const st = S.smartState.call(b2).mobs.filter((m) => m.kind === "grazer"); for (const m of st) said.add(m.say); ring = Math.max(ring, st.filter((m) => m.act === "ring" || m.act === "flee").length); });
  check("B. the sandbox's cows answer a T-rex together (alarm, young in the middle or away), and their bodies really move", ring >= 4 && [...said].some((x) => /alarm/.test(x)) && herd.some((h) => Math.hypot(h.at.x + 43, h.at.z + 39) > 4), `${ring} of 5 at once · ${[...said].filter(Boolean).slice(0, 4).join(" · ")} · calf ${calf.at.x.toFixed(0)}, ${calf.at.z.toFixed(0)}`);
  const held = new Box(), h = await held.guest(file("trex"), "trex_c", 0, 0); held.need("trex_c", { hunger: 0.95, thirst: 0, tired: 0 }); const cow = held.animal("cow", 0, 12); h.walkTo(30, 0); h.mind.held = true; h.why = "you sent it there"; held.run(3);
  check("C. sent somewhere by J, it goes there: its brain waits", h.why === "you sent it there" && h.base.x > 1 && !cow.dead, `at ${h.base.x.toFixed(1)}, ${h.base.z.toFixed(1)}`);
}
if (have("croc")) {
  const b = new Box(), w = b.gen.nearestWater(0, 40, 2), g = await b.guest(file("croc"), "croc_a", w[0], w[1]);
  b.need("croc_a", { hunger: 0.6, thirst: 0, tired: 0 }); let lay = false;
  b.run(25, () => { const s = b.say("croc_a"); if (s.act === "ambush" && g.state === "rest") lay = true; });
  check("D. J's croc goes to the water and lies still there", lay && b.gen.waterAt(g.base.x, g.base.z) !== null || (lay && Math.hypot(g.base.x - w[0], g.base.z - w[1]) < 12), g.why);
}
{
  const b = new Box(), kinds = ["cow", "sheep", "pig", "chicken"]; for (let i = 0; i < 40; i++) b.animal(kinds[i % 4], ((i * 37) % 80) - 40, ((i * 53) % 70) - 60);
  for (const p of b.prey.list) if (!open(b, p.at.x, p.at.z)) p.at.x += 12;
  const t0 = performance.now(); b.run(1); const first = performance.now() - t0, all = []; b.run(10, () => { all.push(S.smartState.call(b).cost.last); }, 1 / 60); all.sort((x, y) => x - y);
  check("E. 40 of the sandbox's animals on its real land: thinking costs little of a frame", S.smartState.call(b).thinking === 40 && all[Math.floor(all.length / 2)] < 2 && all[Math.floor(all.length * 0.99)] < 10, `half the frames under ${all[Math.floor(all.length / 2)].toFixed(2)} ms, 99 in 100 under ${all[Math.floor(all.length * 0.99)].toFixed(2)} ms (first second, land read in: ${first.toFixed(0)} ms)`);
}
process.exit(done());
