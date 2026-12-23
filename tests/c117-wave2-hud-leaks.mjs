// Covers: src/features/sandrounds/stand.ts, src/features/creatures/scenefile.ts, src/features/home/boardShows.ts, src/features/home/HomeLayer.tsx, src/features/models/float/store.ts, src/features/models/float/oneFocus.ts, src/features/models/float/clear.ts, src/features/models/float/FloatModels.tsx, src/features/models/light/LightKey.tsx, src/features/models/ViewBar.tsx, src/features/models/fly.ts, src/features/rig/rigView.ts, src/features/rig/RigBench.tsx, src/features/agents/AgentsLeft.tsx, src/features/whatsnew/corner.ts, src/features/whatsnew/WhatsNew.tsx, src/features/whatsnew/MergeNews.tsx, src/features/hub/sandui/SandUi.tsx, src/features/builds/BuildsPage.tsx, src/features/builds/StartRow.tsx
// 🧹 C117 wave 2A: the five live faults of handovers/open/SWARM-BENCHMARK-C117.md. `node tests/c117-wave2-hud-leaks.mjs` needs no
// server (a second or two). `BASE=http://localhost:3532 node tests/c117-wave2-hud-leaks.mjs` also walks them in a real browser
// (PART=builds,names,rounds,hud,rig picks some; run them side by side to save time).
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const src = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8").replaceAll("\r\n", "\n");
let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- 1. a round's models leave with it */
/* STAND=<file> runs these on another copy (the one before this fix must fail them) */
const { RoundStand, SLIDE_OFF = 1.5 } = await import(process.env.STAND ?? "../src/features/sandrounds/stand.ts");
const freed = { geometry: 0, material: 0 };
const model = () => {
  const g = new THREE.Group();
  for (const name of ["body", "barrel"]) {
    const geo = new THREE.BoxGeometry(1, 0.2, 0.1), mat = new THREE.MeshStandardMaterial(), m = new THREE.Mesh(geo, mat);
    geo.addEventListener("dispose", () => freed.geometry++); mat.addEventListener("dispose", () => freed.material++);
    m.name = name; g.add(m);
  }
  return g;
};
GLTFLoader.prototype.loadAsync = async () => ({ scene: model(), animations: [] });
/** A stage with just what a round uses. */
function stage() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), bench = new THREE.Group();
  scene.add(bench);
  const anvil = {
    state: "lying", now: null, shelf: [], rise: 0, turn: new THREE.Quaternion(), top: new THREE.Vector3(0, 1, 0), group: bench, holder: new THREE.Group(), forge: { finish() {}, letView() {}, solids: () => [] },
    lift() { this.state = "up"; }, leave() { this.state = "lying"; }, async show() {},
    bring(ref, root) { this.clear(); const pivot = new THREE.Group(); pivot.add(root); bench.add(pivot); this.now = { ...ref, root, pivot, dims: new THREE.Vector3(1, 1, 1), scale: 1 }; },
    clear() { this.now?.pivot.removeFromParent(); this.now = null; this.state = "lying"; },
  };
  return { scene, camera, anvil, anvilOf: () => anvil, controls: { target: new THREE.Vector3(), update() {}, enabled: true, maxDistance: 10 }, renderer: { domElement: { clientWidth: 1200, clientHeight: 800 } },
    sun: { dress() {}, stale: false }, guests: [], person: null, world: null, wakeFights() {}, groundAt: () => 0, setFollow() {}, land() {}, moveOnPurpose() {}, toScreen: () => ({ x: 0, y: 0 }), dirty: false, disposed: false, paused: false };
}
const guns = (tag, keys) => [...keys].map((key) => ({ key, name: `gun_${tag}_${key}`, url: `http://x/gun_${tag}_${key}.glb` }));
const beasts = [..."ABC"].map((key) => ({ key, name: `spider ${key}`, url: `http://x/creatures/spider/spider_${key}.glb` }));
const standing = (r) => r.group.children.filter((c) => c.name.startsWith("round_")).map((c) => c.name + ":" + c.children[0].children.length);
const meshes = (st) => { let k = 0; st.scene.traverse((o) => { if (o.isMesh && /^(body|barrel)$/.test(o.name)) k++; }); return k; };

await ok("1a. DSR-50 to B23R: the five leave by the clock, with no frame drawn (a paused or slow view)", async () => {
  const st = stage(), r = new RoundStand(st);
  await r.open("dsr50", guns("dsr50", "ABCDE"), "A", "grid");
  assert.equal(meshes(st), 10);
  freed.geometry = freed.material = 0;
  await r.open("b23r", guns("b23r", "ABC"), "A", "grid");
  assert.equal(r.state().sliding, 1, "the old round slides off");
  await wait(SLIDE_OFF * 1000 + 250);
  assert.deepEqual([standing(r).length, r.cells.length, r.state().sliding, meshes(st)], [3, 3, 0, 6]);
  assert.equal(freed.geometry, 10, "their shapes leave the graphics card");
  assert.ok(freed.material >= 10, "and their materials");
});
await ok("1b. switched fast, only one old round is ever sliding off", async () => {
  const st = stage(), r = new RoundStand(st);
  for (const [i, k] of ["ABCDE", "ABC", "ABCDE", "ABC"].entries()) await r.open(`r${i}`, guns(`g${i}`, k), "A", "grid");
  assert.equal(r.state().sliding, 1);
  assert.equal(standing(r).length, 3 + 5);
  for (let i = 0; i < 20; i++) r.step(0.1);
  assert.deepEqual([standing(r).length, meshes(st), r.state().sliding], [3, 6, 0]);
});
await ok("1c. from guns to creatures on the ground, and back: no gun hangs in the slots", async () => {
  const st = stage(), r = new RoundStand(st);
  await r.open("dsr50", guns("dsr50", "ABCDE"), "A", "grid");
  await r.open("b23r", guns("b23r", "ABC"), "A", "grid");
  await r.open("spiders", beasts, "A", "grid");
  assert.equal(r.where, "ground");
  assert.deepEqual([standing(r).length, meshes(st), r.state().sliding], [3, 6, 0]);
  await r.open("dsr50", guns("dsr50", "ABCDE"), "A", "grid");
  assert.deepEqual([standing(r).length, meshes(st)], [5, 10]);
});
await ok("1d. the one on the anvil goes too, and a round put away leaves nothing", async () => {
  const st = stage(), r = new RoundStand(st);
  await r.open("dsr50", guns("dsr50", "ABCDE"), "B", "one");
  assert.equal(r.state().onAnvil, "B");
  await r.open("b23r", guns("b23r", "ABC"), "C", "one");
  assert.equal(r.state().onAnvil, "C");
  await wait(SLIDE_OFF * 1000 + 250);
  assert.equal(meshes(st), 6, "three B23Rs: two in the sky, one on the anvil");
  r.close();
  assert.deepEqual([standing(r).length, meshes(st)], [0, 0]);
});

/* ---------------------------------------------------------------- 2. "sandbox" once */
const sf = await import("../src/features/creatures/scenefile.ts");
await ok("2a. opened again and again from its own title, a sandbox keeps one name", () => {
  const map = new Map(), kv = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  map.set(sf.MIGRATED, "1");
  let name = "sonnet56 med gun dsr50 v1";
  for (let i = 0; i < 6; i++) {
    const sc = sf.sceneForView(kv, `v${i}`, "http://x/gun_dsr50.glb", name);
    assert.match(sc.name, /^sonnet56 med gun dsr50 v1 sandbox( \(kept\))?$/);
    assert.equal(sc.mainName.includes("sandbox"), false);
    name = sc.name;
  }
});
await ok("2b. names saved too long read back right; a title he typed stays", () => {
  const id = "s1abcd", read = (name, mainName = "DSR-50 sandbox sandbox") => sf.readScene({ id, main: "http://x/a.glb", name, mainName });
  assert.equal(read("DSR-50 sandbox sandbox sandbox").name, "DSR-50 sandbox");
  assert.equal(read("DSR-50 sandbox sandbox sandb").name, "DSR-50 sandbox");
  assert.equal(read("DSR-50 sandbox sandbox (kept)").name, "DSR-50 sandbox (kept)");
  assert.equal(read("DSR-50 sandbox").mainName, "DSR-50");
  for (const t of ["My sandbox rifle", "Sandbox", "DSR-50 sandbox", "Doom range"]) assert.equal(read(t).name, t);
  assert.equal(sf.readIndex([{ id, main: "x", name: "A sandbox sandbox", at: 1 }])[0].name, "A sandbox");
  assert.deepEqual(["DSR-50 sandbox sandbox", "Sandbox", "my sandbox rifle"].map(sf.plainName), ["DSR-50", "Sandbox", "my sandbox rifle"]);
});
await ok("2c. a kept sandbox opens under its model's name, and the view keeps that name", () => {
  const s = src("home/boardShows.ts");
  assert.equal(s.match(/view\(\{ name: plainName\(scene\.name\), url: scene\.main \}\)/g)?.length, 2);
  assert.match(src("models/float/store.ts"), /name: plainName\(src\.name\)/);
  assert.match(src("models/float/store.ts"), /name: plainName\(String\(m\.name \?\? ""\)\)/);
});

/* ---------------------------------------------------------------- 3. Light, and Hold it from Rig */
await ok("3a. the Light key is lit by its panel, so the panel's × clears it", () => {
  const s = src("models/light/LightKey.tsx");
  assert.match(s, /aria-pressed=\{open\}/);
  assert.doesNotMatch(s, /background: on \?/);
  assert.match(s, /if \(open\) \{ ui\.close\("light"\); return; \}/);
});
await ok("3b. Hold it, Play and Fly end Rig, and Rig leaves them the camera", () => {
  assert.match(src("models/ViewBar.tsx"), /if \(rigNow\.current && st\?\.flyer\?\.on\) \{ rigNow\.current = false; setRigging\(false\); \}/);
  assert.match(src("rig/rigView.ts"), /if \(!this\.st\.flyer\?\.on\) \{ this\.st\.controls\.enabled = true; this\.st\.paused = this\.wasPaused; \}/);
});

/* ---------------------------------------------------------------- 4. each key on its own pixels */
const { liftOver, dropUnder, rateSpot } = await import("../src/features/models/float/clear.ts");
const { newsSpot } = await import("../src/features/whatsnew/corner.ts");
const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
await ok("4a. a key at the bottom climbs over what is in its own column only", () => {
  const foot = box(0, 870, 1500, 30), keys = box(8, 800, 1100, 60), moves = box(600, 780, 200, 40);
  assert.equal(liftOver([], { left: 48, right: 144 }, 24, 900), 8);
  assert.equal(liftOver([foot, moves], { left: 48, right: 144 }, 24, 900), 38);
  assert.equal(liftOver([foot, keys], { left: 48, right: 144 }, 24, 900), 108, "above Rig's keys too");
  assert.equal(dropUnder([box(0, 8, 1500, 80)], { left: 900, right: 1220 }, 40, 0), 96);
});
await ok("4b. What's New keeps off Rig and View, and out of the right pane", () => {
  const foot = box(0, 870, 1500, 30), pane = box(1180, 110, 310, 750), w = 130, h = 30;
  assert.deepEqual(newsSpot(1500, 900, w, h, [], []), { right: 16, bottom: 16 }, "a plain page: the corner");
  const s = newsSpot(1500, 900, w, h, [foot], [pane]), pill = { left: 1500 - s.right - w, right: 1500 - s.right, top: 900 - s.bottom - h, bottom: 900 - s.bottom };
  assert.ok(!hit(pill, foot) && !hit(pill, pane), JSON.stringify(s));
  for (const f of ["WhatsNew.tsx", "MergeNews.tsx"]) assert.match(src("whatsnew/" + f), /data-corner-avoid=""/, `toasts stand above ${f}`);
});
await ok("4c. Restore Notes keeps under the folded Rounds bar and Rig's tools, and beside a tall one", () => {
  const host = box(0, 70, 1500, 800), at = (s) => ({ left: 1500 - s.right - 320, right: 1500 - s.right, top: 70 + s.top, bottom: 110 + s.top });
  for (const b of [box(1000, 78, 360, 36), box(1000, 78, 360, 160), box(8, 78, 1200, 74), box(1000, 78, 360, 600)])
    for (const right of [8, 326]) { const s = rateSpot([b], host, right); assert.ok(!hit(at(s), b), JSON.stringify([b, s])); }
  assert.deepEqual(rateSpot([], host, 8), { top: 40, right: 8 });
});
await ok("4d. the other coordinators' tabs do not lie under the Agents key", () => {
  const s = src("agents/AgentsLeft.tsx");
  assert.doesNotMatch(s, /marginLeft: -/);
  assert.doesNotMatch(s.slice(s.indexOf("data-agents-tab-coord")), /translateX\(5px\)/);
});
await ok("4e. 1 to 9 pick a slot with the Gun Panel or its slider in focus; typing keeps its digits", async () => {
  const { Flyer } = await import("../src/features/models/fly.ts");
  const heard = {}, old = { window: globalThis.window, document: globalThis.document };
  globalThis.window = { addEventListener: (t, f) => { heard[t] ??= f; }, removeEventListener() {} };
  globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, pointerLockElement: null };
  try {
    const slots = [], me = Object.create(Flyer.prototype);
    Object.assign(me, { el: { addEventListener() {}, removeEventListener() {} }, on: true, play: true, cursor: true, inventory: false, off: null, kit: { slot: (i) => slots.push(i), hotbar: { held: {} } }, wake() {}, moves: { press() {}, release() {} } });
    me.listen();
    const panel = {}, el = (tagName, type, inPanel = true) => ({ tagName, type, isContentEditable: false, closest: (q) => (inPanel && /ballistics/.test(q) ? panel : null) });
    const press = (target, code = "Digit4") => { const was = slots.length; let stopped = false; heard.keydown({ code, target, repeat: false, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { stopped = true; } }); return slots.length > was && stopped; };
    for (const t of [el("BUTTON"), el("SPAN"), el("INPUT", "range"), el("INPUT", "checkbox"), el("DIV", undefined, false)]) assert.ok(press(t), `${t.tagName} ${t.type ?? ""}`);
    assert.deepEqual([...new Set(slots)], [3]);
    for (const t of [el("INPUT", "text"), el("INPUT", "number"), el("TEXTAREA"), el("SELECT")]) assert.ok(!press(t), `${t.tagName} ${t.type ?? ""} keeps its digits`);
  } finally { Object.assign(globalThis, old); }
});
await ok("4f. Rig's first-run line stands under its tools, never on Rest and Test", () => {
  assert.match(src("rig/RigBench.tsx"), /data-rig-guide=\{step \+ 1\}[^>]*top: under/);
});

/* ---------------------------------------------------------------- 5. Builds */
await ok("5. Builds has Home and Projects, and Start something keeps a readable width", () => {
  const s = src("builds/BuildsPage.tsx");
  assert.match(s, /data-builds-home=""[\s\S]{0,60}href="\/home"/);
  assert.match(s, /data-builds-projects=""[\s\S]{0,60}href="\/home\?tab=projects"/);
  assert.match(src("home/HomeLayer.tsx"), /React\.useState\(askedTab\)/);
  assert.doesNotMatch(src("builds/StartRow.tsx"), /grid-cols-7/);
});

if (process.env.BASE) await (await import("./lib/c117-w2-live.mjs")).run(process.env.BASE.replace(/\/$/, ""), ok);
console.log(`\n${n} checks passed${process.env.BASE ? "" : " (no BASE: the browser walks did not run)"}`);
