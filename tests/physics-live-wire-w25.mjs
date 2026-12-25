// Covers: src/features/play/gun.ts, src/features/play/craterSim.ts, src/features/play/woundRules.ts, src/features/models/stage/zombies.ts, src/features/play/physicsSettings.ts
/**
 * 🎛 WAVE25: the six saved physics sliders change the live game: each is moved the way the panel moves it
 * (updatePhysicsSettings) and the real gun, crater, wound and zombie code is run after. No page, no server.
 * GOLDEN holds what the code gave before it was wired (commit c1dffdce1), so the defaults are held to the old game.
 *   node tests/physics-live-wire-w25.mjs            (add --golden to print the numbers)
 */
import assert from "node:assert/strict";
import test from "node:test";
import "./lib/node-ts.mjs";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx), load(url, ctx, next) { return /\/src\/.*\.json$/.test(url) ? { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true } : next(url, ctx); } });
const noop = () => {}, disk = new Map();
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => { disk.set(k, String(v)); }, removeItem: (k) => { disk.delete(k); } }, configurable: true });
const ctx2d = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 10 }) : noop), set: () => true });
globalThis.window ??= /** @type {any} */ ({ addEventListener: noop, removeEventListener: noop });
globalThis.document ??= /** @type {any} */ ({ createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }) });
globalThis.requestAnimationFrame ??= /** @type {any} */ (() => 0);

const THREE = await import("three");
const P = await import("../src/features/play/physicsSettings.ts");
const C = await import("../src/features/play/craterSim.ts");
const W = await import("../src/features/play/woundRules.ts");
const G = /** @type {any} */ (await import("../src/features/play/gun.ts"));
const Z = await import("../src/features/models/stage/zombies.ts");
const R = await import("../src/features/zombies/rules.ts");
const { Recoil } = await import("../src/features/play/gunRules.ts");

const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why ?? ""} ${a} vs ${b}`);
/** Move sliders, run, put every slider back. */
function having(patch, run) { P.resetPhysicsSettings(); P.updatePhysicsSettings(patch); try { return run(); } finally { P.resetPhysicsSettings(); } }

/* ── the scenes ── */
const field = [];
for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) field.push({ at: [x, -1, z], kind: "stone" }, { at: [x, 0, z], kind: "snow_layer" });
const splash = (radius = 2) => C.computeRayGunSplash([0, 0, 0], radius, field);
const crowd = [0.05, 0.3, 0.55, 0.7, 1.1, 1.4].map((x, i) => ({ id: `m${i}`, kind: i % 2 ? "villager" : "zombie", at: [x, 0, 0] }));
const blast = () => W.resolveRayGunImpact({ mode: "splash", origin: [0, 0, 0], bulletDir: [1, 0, 0], mobs: crowd, splashRadius: 2, seed: 7 });
const bolt = () => W.resolveRayGunImpact({ mode: "body", origin: [-6, 0, 0], bulletDir: [1, 0, 0], mobs: crowd, targetId: "m0", seed: 7 });
const size = (v) => Math.hypot(...v);

/** The real zombie mode with one risen zombie; the player at the origin; `ground` its floor. */
function mob(x, speed, ground = (_x, _z) => 0) {
  const st = /** @type {any} */ ({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { addEventListener: noop, removeEventListener: noop } },
    controls: { target: new THREE.Vector3() }, groundAt: ground, gen: null, flyer: null, world: null, isDirty: false, shakeAmp: 0 });
  const mode = new Z.ZombieMode(st);
  mode.d.spawned++; /** @type {any} */ (mode).spawn(R.withTier("run", () => 0.5, mode.N), 500);
  const zb = mode.zs[0]; zb.p.set(x, ground(x, 0), 0); zb.rise = 0; zb.speed = speed; zb.fig.root.position.copy(zb.p);
  mode.d.phase = "pause"; mode.d.pauseLeft = 1e9;
  return { mode, zb };
}
const play = (mode, s) => { for (let i = 0; i < Math.round(s * 60); i++) mode.step(1 / 60); };
const shoot = (mode, zb, by = {}) => mode.handTargets()[0].hurt([1, 0], 1, { point: new THREE.Vector3(zb.p.x, zb.p.y + 1, 0), damage: 40, zone: "body", caliber: "9mm", ...by });
/** Shot off a 4-block ledge: where it is every frame. */
function ledge(ground = (x) => (x < 5.05 ? 4 : 0), s = 1.5) {
  const { mode, zb } = mob(5, 1, ground); shoot(mode, zb, { caliber: "12ga_buck" });
  const path = []; for (let i = 0; i < s * 60; i++) { mode.step(1 / 60); path.push([zb.p.x, zb.p.y]); }
  return path;
}

/* ── the defaults ── */
const digest = (v) => createHash("sha1").update(JSON.stringify(v, (_k, n) => typeof n === "number" ? Math.round(n * 1e8) / 1e8 + 0 : n)).digest("hex").slice(0, 12);
const scenes = {
  splash: () => [0.2, 1, 2, 3, 9, NaN].map((r) => splash(r)),
  blast, bolt,
  sever: () => ["1911", "ak", "olympia", "awm", "sword", "deagle"].map((n) => W.allowsLimbSever(W.roundOf(n))),
  shake: () => ["1911", "Desert Eagle", "m16", "Ray Gun"].flatMap((n) => [0, 0.5, 1].flatMap((aim) => [0, 1, 3, 6].map((q) => G.cameraShake(n, aim, q)))),
  momentum: () => ["9mm", "12ga_buck", "raygun"].map((c) => Z.momentumShot(/** @type {any} */ (c), [{ zone: "chest", vx: -3, vz: 1 }, { zone: "legs", vx: 0, vz: 0 }], { x: 0.6, z: 0.8 })),
  ledge: () => ledge(),
  shoved: () => { const { mode, zb } = mob(5, 1); shoot(mode, zb); play(mode, 0.5); return [zb.p.x, zb.jolt, zb.tip, zb.knock.x]; },
  death: () => { const { mode, zb } = mob(5, 0); zb.body.hp = 1; shoot(mode, zb, { zone: "head", caliber: "raygun" }); play(mode, 0.3); return [zb.dieT, zb.p.x, zb.tip]; },
  crawl: () => { const { mode, zb } = mob(8, 2); const cut = mode.severLegsNth(0); play(mode, 1); return [cut, zb.p.x, mode.crawlNow(zb.id)]; },
};
// C124 W3: sever reflects bullet threshold 4.0*need (no 1-shot AK sever); crawl/ledge/shoved reflect deterministic per-ID gait/flank/slot.
// C161: ledge again: the fall itself is the old 0.5 a frame at 60 fps, but its legs no longer walk while it is in the air (up to 2 cm further out).
const GOLDEN = { "splash": "99a05325d351", "blast": "d78dfb4d1d5f", "bolt": "933884897729", "sever": "e53fdde60636", "shake": "31d6232b61f8", "momentum": "aa16a4269f78", "ledge": "23b6b70e4fb8", "shoved": "c653233d649b", "death": "8a47a30f39b3", "crawl": "52ee07bb3264" };
const got = Object.fromEntries(Object.entries(scenes).map(([k, f]) => [k, digest(f())]));
if (process.argv.includes("--golden")) { console.log(JSON.stringify(got)); process.exit(0); }

test("defaults: every scene comes out exactly as it did before the sliders were wired", () => {
  assert.deepEqual(got, GOLDEN);
});

test("Ray Gun splash: the crater and the push zone grow and shrink, scaled once", () => {
  const cleared = (k) => having({ rayGunSplashScale: k }, () => splash().cleared.length);
  assert.ok(cleared(0.5) < cleared(1) && cleared(1) < cleared(2), `${cleared(0.5)} < ${cleared(1)} < ${cleared(2)}`);
  assert.deepEqual(having({ rayGunSplashScale: 2 }, () => splash(2).cleared), splash(4).cleared, "2 blocks at 2x is 4 blocks, not 8");
  assert.ok(having({ rayGunSplashScale: 2 }, splash).maxDepth <= 1, "still a scorch, never a quarry");
  const hit = (k) => having({ rayGunSplashScale: k }, () => blast().affected.length);
  assert.ok(hit(0.5) < hit(1) && hit(1) < hit(2), `${hit(0.5)} < ${hit(1)} < ${hit(2)}`);
  for (const k of [0.5, 1, 2]) having({ rayGunSplashScale: k }, () => { const p = G.rayGunSplashPlan([0, 0, 0], [0, -1, 0], field, crowd); near(p.splash.pushRadius, p.mobs.pushRadius); });
});

/** The real GunPlay methods on a stand-in gun: only its effects are blank. */
function gun(over = {}) {
  return Object.assign(Object.create(G.GunPlay.prototype), { state: { shots: 1, w: { damage: 40, headshot_x: 2 } }, raygun: { splashes: 0, cleared: 0, scorched: 0, blasted: 0, limbs: 0, legs: 0 },
    wounds: { blastLimbs: (_t, l) => l.length }, tex: {}, debris: { throw: noop }, hole: noop, burst: noop, dust: noop, tracer: noop, popDamage: noop, hits: [], shred: { pellets: 0 }, worn: { tune: { volume: 1 } }, clock: 0 }, over);
}
test("Ray Gun splash, live gun: the ground is read as far as the bigger splash reaches", () => {
  const cleared = (k) => having({ rayGunSplashScale: k }, () => {
    const g = gun(), broke = [];
    const blocks = { kindOf: (_w, _x, y) => (y === 0 ? "snow" : y < 0 ? "stone" : "air"), breakAt: (_w, at) => broke.push(at) };
    g.rayGunSplash(new THREE.Vector3(0.5, 0.5, 0.5), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), { world: {}, blocks, creatures: () => [] });
    return Math.max(...broke.map((a) => a[0]));
  });
  assert.deepEqual([0.5, 1, 2].map(cleared), [1, 2, 4]);
});

test("Knockback: the shove in the rules, from the live gun, and on the live zombie", () => {
  const push = (k, f) => having({ knockbackScale: k }, () => size(f().affected[0].knockbackImpulse));
  for (const f of [blast, bolt]) { near(push(3, f) / push(1, f), 3, "3x"); assert.ok(push(0.25, f) < push(1, f) * 0.26); }
  /* a round, and a Ray Gun blast, as the creature's own hurt gets them */
  const root = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4)); new THREE.Group().add(root); root.position.x = 0.3; root.updateMatrixWorld(true);
  const felt = (k, run) => having({ knockbackScale: k }, () => { const got = []; run(gun(), { id: "a", root, name: "zombie", hurt: (d) => got.push(size(d)) }); assert.ok(got.length); return got[0]; });
  const round = (g, target) => { g.cast = () => ({ point: new THREE.Vector3(), dist: 3, creature: target }); g.pellet(new THREE.Vector3(-3, 0, 0), new THREE.Vector3(1, 0, 0), { creatures: () => [target] }, "1911", 0, 1, new THREE.Vector3(), { impact: 1, damage: 40, bulletMm: 9, velocity: 100, caliber: "9mm" }); };
  const ray = (g, target) => g.rayGunSplash(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), { creatures: () => [target] });
  for (const run of [round, ray]) for (const k of [0.25, 1, 3]) near(felt(k, run), k);
  /* the zombie: scaled once though both the gun and the zombie read the slider */
  const slid = (k, dir = 1) => having({ knockbackScale: k }, () => { const { mode, zb } = mob(5, 0); mode.handTargets()[0].hurt([dir, 0], 1, { point: new THREE.Vector3(5, 1, 0), damage: 40, zone: "body", caliber: "9mm" }); return zb.knock.x; });
  near(slid(3) / slid(1), 3); near(slid(0.25) / slid(1), 0.25); near(slid(3, 3), slid(3), "a longer push from the gun is not counted again");
  const awm = (k) => having({ knockbackScale: k }, () => { const { mode, zb } = mob(5, 0); shoot(mode, zb, { caliber: ".338_awm" }); return zb.knock.x; });
  assert.ok(awm(3) > awm(1) && awm(1) > awm(0.25), "the top speed does not hide the slider");
  const fall = (k) => having({ knockbackScale: k }, () => Z.momentumShot("5.56", [{ zone: "chest", vx: -0.9, vz: 0 }], { x: 1, z: 0 })[0].tip);
  assert.deepEqual([fall(0.25), fall(3)], [-1, 1], "a harder push turns a forward fall into a backward one");
});

test("Force to lose a limb: Ray Gun legs and one-shot limb cuts", () => {
  const legs = (t) => having({ dismemberForceThreshold: t }, () => blast().affected.filter((o) => o.legsSevered).length);
  assert.ok(legs(0.3) > legs(1) && legs(1) > legs(2) && legs(2) >= 1, `${legs(0.3)} > ${legs(1)} > ${legs(2)}`);
  const cut = (n, t) => having({ dismemberForceThreshold: t }, () => W.allowsLimbSever(W.roundOf(n)));
  assert.deepEqual([cut("1911", 0.3), cut("1911", 1)], [true, false]);
  assert.deepEqual([cut("ak", 1), cut("ak", 2)], [false, false]);
  assert.deepEqual([cut("sword", 1), cut("sword", 2)], [true, false]);
  assert.equal(cut("awm", 2), true, "a sniper always does");
  assert.equal(having({ dismemberForceThreshold: 0.3 }, () => W.allowsHeadBurst(W.roundOf("1911"))), false, "pistols still never burst a head");
});

test("Pistol shake limit: the camera's cap, the shake under it, pistols only", () => {
  const at = (cap, n = "1911") => having({ pistolShakeCapDeg: cap }, () => G.cameraShake(n, 0, 1));
  for (const cap of [0.2, 0.5, 0.9, 1.4, 2]) assert.equal(at(cap).capDeg, cap);
  assert.ok(at(0.5).gain < at(0.9).gain && at(0.9).gain < at(2).gain && at(0.5).feel < at(0.9).feel);
  assert.deepEqual(at(0.2, "m16"), at(2, "m16"));
  /* a plain 1911 shot, through the real recoil spring */
  const peak = (cap) => having({ pistolShakeCapDeg: cap }, () => { const r = new Recoil(); r.kick(0, () => 0.5, 1); let top = 0; for (let i = 0; i < 60; i++) { r.step(1 / 120); const s = G.cameraShake("1911", 0, 1); top = Math.max(top, Math.min(s.capDeg, r.pitch * s.gain)); } return top; });
  assert.ok(peak(0.2) < peak(0.9) && peak(0.9) < peak(2) && peak(0.2) <= 0.2, [0.2, 0.9, 2].map(peak).join(" "));
});

test("Zombie crawl speed: at the leg loss, and at once on one already crawling", () => {
  const cut = (k) => having({ zombieCrawlSpeedCap: k }, () => mob(8, 2).mode.severLegsNth(0)?.speed);
  near(cut(0.15), 0.3); near(cut(0.35), 0.7); near(cut(0.6), 1.2);
  const went = (k) => having({}, () => { const { mode, zb } = mob(8, 2); mode.severLegsNth(0); P.updatePhysicsSettings({ zombieCrawlSpeedCap: k }); play(mode, 1); near(zb.speed, 2 * k); near(mode.crawlNow(zb.id)?.pace, k); return 8 - zb.p.x; });
  assert.ok(went(0.15) < went(0.35) && went(0.35) < went(0.6));
  having({ zombieCrawlSpeedCap: 0.15 }, () => { const { mode, zb } = mob(8, 2); play(mode, 0.2); assert.equal(zb.speed, 2, "one on its feet is not slowed"); });
});

test("Gravity: how fast a shoved zombie drops off a ledge, how far it slides, how fast the dead go down", () => {
  const landed = (g) => having({ gravityScale: g }, () => { const i = ledge(undefined, 3).findIndex(([, y]) => y === 0); assert.ok(i >= 0, `lands at ${g}x`); return i; });
  assert.ok(landed(0.1) > landed(0.5) && landed(0.5) > landed(1) && landed(1) >= landed(2.5), [0.1, 0.5, 1, 2.5].map(landed).join(" "));
  having({ gravityScale: 0.1 }, () => { const ys = ledge(undefined, 3).map((p) => p[1]); assert.ok(ys.every((y, i) => !i || y <= ys[i - 1]) && ys.at(-1) === 0, "falls steadily, never hangs or snaps down"); assert.ok(ys.every((y, i) => !i || ys[i - 1] - y <= 0.05 + 1e-9)); });
  const ys = ledge().map((p) => p[1]), off = ys.findIndex((y) => y < 4); ys.slice(off, off + 8).forEach((y, i) => near(y, 3.5 - 0.5 * i, "1x at 60 fps: 0.5 a frame, as before the sliders"));
  const slid = (g) => having({ gravityScale: g }, () => { const { mode, zb } = mob(5, 0); zb.body.hp = 1; shoot(mode, zb, { zone: "head" }); play(mode, 0.4); return zb.p.x; });
  assert.ok(slid(0.1) > slid(1) && slid(1) > slid(2.5));
  const down = (g) => having({ gravityScale: g }, () => { const { mode, zb } = mob(5, 0); zb.body.hp = 1; shoot(mode, zb, { zone: "head" }); play(mode, 0.3); return zb.dieT; });
  assert.ok(down(0.1) < down(1) && down(1) < down(2.5));
});

test("Reset to Defaults brings the old game back, and the panel says it is live", () => {
  P.applyPhysicsPreset("Arcade Chaos"); assert.notEqual(digest(scenes.blast()), GOLDEN.blast);
  P.resetPhysicsSettings();
  for (const [k, f] of Object.entries(scenes)) assert.equal(digest(f()), GOLDEN[k], k);
  const panel = readFileSync(new URL("../src/features/play/MomentumLabPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /Live: connected to guns, craters, wounds &amp; zombies/); assert.doesNotMatch(panel, /not connected yet/);
});
