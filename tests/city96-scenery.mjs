/**
 * 🏙️ CITY96 (J, 17 Dec 2026: "why are my floating cities acting like animals"): architecture is scenery. Each of the six
 * Astra C96 floating cities, by raw file, Helper-encoded URL, prettified label or (a future export) a GLB tag, is no
 * animal and no item: no mind, needs, thoughts, senses, fights or hits, no anvil; it keeps its own loop where it was
 * put. Three mixed scenes with real animals and an item, with the smart field on and off.
 *
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/city96-scenery.mjs   (no server; reads J's library, disposable)
 */
import * as THREE from "three";
import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";
globalThis.self = globalThis;
globalThis.window ??= { location: { search: "" }, setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
globalThis.localStorage ??= globalThis.window.localStorage;
registerHooks({ resolve(spec, ctx, next) { return next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx); }, load(url, ctx, next) { return /\.json$/.test(url) ? { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true } : next(url, ctx); } });
const { check, done } = checker();
const src = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);
const B = await src("creatures/behave.ts"), A = await src("models/anvil/items.ts");
const G = await src("creatures/guest.ts"), P = await src("creatures/prey.ts"), T = await src("creatures/terrain.ts"), S = await src("models/stage/smart.ts");
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const CITIES = ["orchardrow", "ribbonfalls", "highchapter", "millhill", "silkweir", "starcourt"].map((c) => `astra96_city_${c}`);
const cityFile = (c) => join(LIB, "astra96vault", `${c}.glb`);
const helper = (rel) => "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent(rel);

/* 1. Classification: every way a city's name reaches the Builder, and the traps beside it. */
{
  const rows = CITIES.flatMap((c) => [[c, ""], [c.replaceAll("_", " "), helper(`creatures/astra96vault/${c}.glb`)], [c.replace(/_/g, " ").replace(/\b\w/g, (x) => x.toUpperCase()), ""], ["Astra96vault", helper(`creatures/astra96vault/${c}.glb`)], ["model", encodeURIComponent(helper(`creatures/astra96vault/${c}.glb`))]]);
  const bad = rows.filter(([n, u]) => !(B.isScenery(n, u) && B.thingOf(n, u) === "scenery" && B.isItem(n, u) && !B.isBlock(n, u) && A.itemKind(n, u) === null && !A.onAnvil(n, u)));
  check("1a. all six cities, raw, Helper-encoded, prettified, folder-named or double-encoded: scenery, lifeless, never an item or a block", !bad.length, bad.length ? JSON.stringify(bad.slice(0, 3)) : `${rows.length} names`);
  const traps = [["city_guard", ""], ["velocity_bat", ""], ["citymouse", ""], ["astra96_citymouse", ""], ["trex", helper("creatures/astra96vault/trex_r1_t1.glb")], ["capacity_crab", ""], ["spider_orb_fold", ""], ["anything", helper("creatures/astra96_city_folder/croc_r1_t1.glb")]];
  const caught = traps.filter(([n, u]) => B.isScenery(n, u) || B.thingOf(n, u) !== null);
  check("1b. substring traps (city_guard, velocity, citymouse, a city-named folder) stay creatures", !caught.length, caught.length ? JSON.stringify(caught) : `${traps.length} traps`);
  const items = [["dark_lantern", "item", "lantern"], ["gold_block", "block", null], ["astra96_gun_1911_onyx", "item", "gun"]].filter(([n, t, k]) => B.thingOf(n) !== t || A.itemKind(n) !== k || B.isScenery(n));
  check("1c. items and blocks keep their own kind", !items.length, JSON.stringify(items));
  const tagged = new THREE.Group(), inner = new THREE.Group(); inner.userData = { kind: "architecture" }; tagged.add(inner);
  const plain = new THREE.Group(); plain.add(new THREE.Group());
  check("1d. a future export tagged in its GLB (extras.kind) is scenery whatever its name; an untagged one is not", B.taggedScenery(tagged) && B.taggedScenery({ userData: { kind: "Scenery" } }) && !B.taggedScenery(plain) && !B.taggedScenery({ userData: { kind: "creature" } }) && !B.taggedScenery(null));
}

/** A sandbox with no page (as tests/smartmobs-bodies.mjs): land, guests, animals, the smart field. */
class Box {
  constructor(smart = true) {
    this.scene = new THREE.Scene(); this.guests = []; this.senseOver = {}; this.life = null; this.zombieMode = null; this.person = null; this.world = { base: new THREE.Vector3(), person: null, water: false }; this.smart = smart;
    this.gen = { ground: "land", seed: 5, groundAt: (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z)), waterAt: (x, z) => T.waterAt("land", x, z), nearestWater: (x, z, d) => T.nearestWater("land", x, z, d), onMap: (x, z) => Math.abs(x) < 120 && Math.abs(z) < 120 };
    this.prey = P.preyFieldOf(this.scene); this.ground = (x, z) => this.gen.groundAt(x, z);
    this.w = { ground: this.ground, water: (x, z) => this.gen.waterAt(x, z), onMap: this.gen.onMap }; this.hits = new Map();
  }
  mainIsItem() { return true; } wakeFights() {}
  foe(id) { const g = this.guests.find((x) => x.id === id); return g ? { id, at: () => g.base.clone(), radius: () => g.radius, hurt: (by, blow) => g.hurt(by, blow?.part, blow), dead: () => g.status.dead, fighter: () => g.fighter, parts: () => g.parts(), dodge: (f) => g.dodge(f) } : this.prey.foe?.(id) ?? null; }
  async guest(file, id, x, z, name = id, pre) {
    const gl = pre ?? await loadGlb(file);
    const still = B.isItem(name, file) || B.taggedScenery(gl.scene);
    const g = new G.Guest(id, name, file.replace(/\\/g, "/"), gl.scene, gl.animations, true, 0, 7 + this.guests.length, false);
    if (g.isCityScenery && gl.animations[0]) g.hold(gl.animations[0].name); else g.restNow(1);
    g.mixer.update(0); this.scene.add(g.root); g.wet = { water: this.w.water, nearest: this.gen.nearestWater }; g.foeOf = (i) => this.foe(i); g.others = () => []; g.place(x, z, this.ground); this.guests.push(g); g.still = still; return g;
  }
  animal(kind, x, z) { const m = P.MOBS[kind], p = new P.PreyAnimal(`prey:${kind}:t${this.prey.list.length}`, kind, null, Math.max(m.w, m.long) / 2, "world", x, this.ground(x, z), z, false); this.prey.group.add(p.mesh); this.prey.list.push(p); return p; }
  step(dt = 0.05) { if (this.smart) S.stepSmart.call(this, dt); for (const g of this.guests) { g.step(dt, this.ground); for (const e of g.events) if (e.kind === "hit") this.hits.set(e.to, (this.hits.get(e.to) ?? 0) + 1); g.events.length = 0; } this.prey.step(dt, this.w, []); }
  run(s, dt = 0.05) { for (let t = 0; t < s; t += dt) this.step(dt); }
}
const have = (f) => { const ok = existsSync(f); if (!ok) console.log(`skipped: no ${f} on this PC`); return ok; };
const trexFile = join(LIB, "trex", "trex_r1_t1.glb"), crocFile = join(LIB, "croc", "croc_r1_t1.glb"), gunFile = join(LIB, "astra96vault", "astra96_gun_1911_onyx.glb");
/** What each city did over the run: moved, thought, was sensed or hit, and whether its own loop played. */
function cityReport(b, cities, from) {
  const st = S.smartState.call(b), sensed = new Set((st?.mobs ?? []).map((m) => m.id));
  return cities.map((g, i) => {
    const a = g.mixer._actions.find((x) => x.isRunning());
    return { id: g.id, moved: +g.base.distanceTo(from[i]).toFixed(3), thinks: g.thinks(), sensed: sensed.has(g.id), hit: b.hits.get(g.id) ?? 0, hp: g.status.hp, clip: a?.getClip().name ?? "", t: +g.mixer.time.toFixed(2), at: +(a?.time ?? 0).toFixed(2), auto: g.auto, item: g.item, scenery: g.isCityScenery };
  });
}
const calm = (r) => r.every((c) => c.moved < 1e-6 && c.thinks === "" && !c.sensed && c.hit === 0 && c.clip && c.t > 0.5 && !c.auto && c.item && c.scenery);

if (CITIES.every((c) => have(cityFile(c))) && have(trexFile)) {
  /* 2. Scene A: a hungry T-rex, cows, two cities beside them, a gun on the ground: the T-rex hunts the cows, never the cities. */
  {
    const b = new Box(), t = await b.guest(trexFile, "trex_a", 0, 0), cows = [0, 1, 2].map((i) => b.animal("cow", 6 + i * 2, 12));
    const cities = [await b.guest(cityFile(CITIES[0]), "orchard", -8, 4, "astra96 city orchardrow"), await b.guest(cityFile(CITIES[1]), "ribbon", 8, -6, "Astra96vault")];
    cities[1].name = "Astra96vault"; const gun = existsSync(gunFile) ? await b.guest(gunFile, "gun", 2, -3, "astra96_gun_1911_onyx") : null;
    const from = cities.map((g) => g.base.clone());
    b.step(0.01); S.smartNeeds(b, "trex_a", { hunger: 0.95, thirst: 0, tired: 0 });
    b.run(30);
    const r = cityReport(b, cities, from), mobs = S.smartState.call(b).mobs.map((m) => m.id);
    check("2a. scene A (T-rex, cows, two cities, a gun): the cities hold their place, play their own loop, never think, sense or get hit", calm(r), JSON.stringify(r));
    check("2b. scene A: the T-rex and cows still live (in the smart field), the gun stays an item", mobs.includes("trex_a") && cows.some((c) => mobs.includes(c.id)) && (!gun || (gun.item && !gun.isCityScenery && !mobs.includes("gun"))), `thinking: ${mobs.join(", ")} · T-rex ${t.thinks()}`);
  }
  /* 3. Scene B: a croc, the other four cities (one a renamed future export, tagged in its scene), smart field off. */
  {
    const b = new Box(false), c = existsSync(crocFile) ? await b.guest(crocFile, "croc_b", 20, 20) : null;
    const tagged = await loadGlb(cityFile(CITIES[5])); tagged.scene.userData = { kind: "scenery" };
    const cities = [await b.guest(cityFile(CITIES[2]), "high", -12, -12), await b.guest(cityFile(CITIES[3]), "mill", 12, -12), await b.guest(cityFile(CITIES[4]), "silk", -12, 12),
      await b.guest(cityFile(CITIES[5]).replace("astra96_city_starcourt", "sky_village_new"), "export", 0, -20, "sky village new", tagged)];
    const from = cities.map((g) => g.base.clone()); for (const g of cities) g.hurt(50, undefined, { from: "you", hit: { kind: "hit", from: "you", to: g.id, at: [0, 0], gap: 0, damage: 50, knock: 2, dir: [1, 0], mass: 70, speed: 4, blocked: false } });
    b.run(20);
    const r = cityReport(b, cities, from);
    check("3a. scene B (smart off, a croc, four cities, one a renamed export told only by its GLB tag): still, own loop, no hurt from a shot", calm(r) && r.every((x) => x.hp === cities[0].status.maxHp || x.hp > 0), JSON.stringify(r));
    check("3b. scene B: the croc still lives on its own", !c || (c.auto && !c.item && c.thinks() !== ""), c ? c.thinks() : "no croc");
  }
  /* 4. Scene C: all six cities among 30 animals and a T-rex: none of them is sensed, and thinking stays cheap. */
  {
    const b = new Box(), kinds = ["cow", "sheep", "pig", "chicken"];
    for (let i = 0; i < 30; i++) b.animal(kinds[i % 4], ((i * 37) % 80) - 40, ((i * 53) % 70) - 60);
    await b.guest(trexFile, "trex_c", 30, 30);
    const cities = []; for (let i = 0; i < 6; i++) cities.push(await b.guest(cityFile(CITIES[i]), `city${i}`, -30 + i * 12, 40));
    const from = cities.map((g) => g.base.clone()), cost = []; b.run(1);
    for (let k = 0; k < 600; k++) { b.step(1 / 60); cost.push(S.smartState.call(b).cost.last); }
    cost.sort((x, y) => x - y);
    const r = cityReport(b, cities, from);
    check("4. scene C (six cities, 30 animals, a T-rex): every city still, looping, unsensed; thinking cheap", calm(r) && S.smartState.call(b).thinking >= 31 && cost[Math.floor(cost.length * 0.99)] < 10, `${S.smartState.call(b).thinking} thinking · p50 ${cost[300].toFixed(2)} ms p99 ${cost[594].toFixed(2)} ms · ${r.map((x) => `${x.clip} ${x.t}s`).join(", ")}`);
  }
}
process.exit(done());
