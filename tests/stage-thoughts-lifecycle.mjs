/**
 * LIVE-50: the words over each creature (models/stage/thoughts.ts) forget creatures that are gone, write to the page
 * only when something moved, and never write a broken number. A stand-in stage and page; no browser, no canvas.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-thoughts-lifecycle.mjs
 *
 * Covers: src/features/models/stage/thoughts.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { drawThoughts } from "../src/features/models/stage/thoughts.ts";

let clock = 1000, writes = [], asked = [], panel = null;
Object.defineProperty(performance, "now", { value: () => clock, configurable: true });
function element() {
  const kept = {};
  let text = "";
  const el = {
    dataset: {}, gone: false,
    style: new Proxy(kept, { set(o, k, v) { writes.push([k, v]); o[k] = v; return true; } }),
    get textContent() { return text; }, set textContent(v) { writes.push(["text", v]); text = v; },
    remove() { el.gone = true; },
  };
  return el;
}
globalThis.document = {
  createElement(tag) { assert.equal(tag, "div"); return element(); },
  elementFromPoint(x, y) { assert.ok(Number.isFinite(x) && Number.isFinite(y), "a real browser throws on NaN"); asked.push([x, y]); return panel; },
};

const guest = (id, x = 0) => ({ id, name: id, item: false, radius: 1, base: new THREE.Vector3(x, 0, 0), top: new THREE.Vector3(x, 1.5, 0),
  words: "resting", tagAt(out = new THREE.Vector3()) { return this.top && out.copy(this.top); }, thinks() { return this.words; } });
function stage(...guests) {
  const camera = new THREE.PerspectiveCamera(50, 2, 0.1, 100);
  camera.position.set(0, 1.5, 10);
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const st = {
    world: { look: new THREE.Group(), props: [], base: new THREE.Vector3(), person: Object.assign(new THREE.Group(), { visible: false }) },
    gen: {}, root: null, name: "croc", src: "", mainR: 1, sized: 1, mainWhy: "", life: null, status: { dead: false },
    guests, labels: new Map(), tagSpots: new Map(), camera, box: { left: 100, top: 50, width: 800, height: 400 },
    host: { appendChild() {}, contains: () => false }, canvasBox() { return this.box; }, mainIsItem: () => true, mainName: () => "croc",
    draw(ms = 16) { clock += ms; writes = []; asked = []; drawThoughts.call(st); return writes; },
    style: (id) => st.labels.get(id).style,
  };
  return st;
}
const px = (v) => parseFloat(v);

/** The covers map is the module's own: seen through the calls made on it. */
function coverIds(run) {
  const { set, delete: del } = Map.prototype, ids = new Map();
  Map.prototype.set = function (k, v) { if (v && typeof v === "object" && "hid" in v) ids.set(k, this); return set.call(this, k, v); };
  try { run(); } finally { Map.prototype.set = set; Map.prototype.delete = del; }
  return ids;
}

test("a tag stands over its creature, sized and placed as before", () => {
  const st = stage(guest("a"));
  st.draw();
  const s = st.style("a"), at = new THREE.Vector3(0, 1.75, 0), p = at.clone().project(st.camera);
  assert.equal(s.display, "block");
  assert.ok(Math.abs(px(s.left) - (100 + (p.x + 1) / 2 * 800)) < 1e-9);
  assert.ok(Math.abs(px(s.top) - (50 + (1 - p.y) / 2 * 400)) < 1e-9);
  const dist = st.camera.position.distanceTo(at);
  assert.equal(s.fontSize, `${Math.max(8, Math.min(22, 0.3 / (2 * dist * Math.tan(25 * Math.PI / 180)) * 400 * 2.2)).toFixed(1)}px`);
  assert.equal(st.labels.get("a").textContent, "resting");
  assert.deepEqual(st.guests[0].top.toArray(), [0, 1.5, 0], "the creature itself is not moved");
});

test("creatures that are gone are forgotten everywhere", () => {
  const st = stage(guest("a"), guest("b", 2));
  const ids = coverIds(() => st.draw()), covers = ids.get("a");
  assert.deepEqual([...covers.keys()].sort(), ["a", "b"]);
  const div = st.labels.get("b");
  st.guests.pop();
  st.draw();
  assert.ok(div.gone);
  for (const m of [st.labels, st.tagSpots, covers]) assert.deepEqual([...m.keys()], ["a"]);
  for (let i = 0; i < 50; i++) { st.guests[1] = guest(`new-${i}`, 1); st.draw(); }
  for (const m of [st.labels, st.tagSpots, covers]) assert.equal(m.size, 2);
  // Thoughts switched off (the stage empties the labels itself), a creature leaves, thoughts back on.
  st.labels.clear();
  st.guests.pop();
  st.draw();
  for (const m of [st.labels, st.tagSpots, covers]) assert.deepEqual([...m.keys()], ["a"]);
});

test("one that comes back with the same name gets a full new tag", () => {
  const st = stage(guest("a"));
  st.draw();
  const [g] = st.guests.splice(0);
  st.draw();
  st.guests.push(g);
  st.draw();
  for (const k of ["display", "fontSize", "left", "top"]) assert.ok(st.style("a")[k], k);
});

test("a steady frame writes nothing to the page", () => {
  const st = stage(guest("a"), guest("b", 2));
  st.world.person.visible = true;
  st.world.person.userData.name = "Chud";
  st.draw();
  assert.equal(st.labels.size, 3);
  for (let i = 0; i < 60; i++) assert.deepEqual(st.draw(), [], `frame ${i}`);
});

test("small drifts add up: the tag is never more than a quarter pixel off", () => {
  const st = stage(guest("a"));
  st.draw();
  let left = 0;
  for (let i = 0; i < 200; i++) {
    st.box.left += 0.1;
    const w = st.draw();
    left += w.length;
    assert.ok(w.every(([k]) => k === "left"));
    assert.ok(Math.abs(px(st.style("a").left) - (st.box.left + 400)) <= 0.25 + 1e-9, `frame ${i}`);
  }
  assert.ok(left > 50 && left < 110, `${left} writes for 200 small moves`);
});

test("only what changed is written: words, a panel over it, distance", () => {
  const st = stage(guest("a"));
  st.draw();
  st.guests[0].words = "eating";
  assert.deepEqual(st.draw(), [["text", "eating"]]);
  panel = { contains: () => false };
  assert.deepEqual(st.draw(300), [["display", "none"]]);
  panel = null;
  assert.deepEqual(st.draw(300), [["display", "block"]]);
  st.camera.position.z = 14; st.camera.updateMatrixWorld();
  assert.ok(st.draw().some(([k]) => k === "fontSize"));
});

test("a view of 0 or 180 degrees, or any broken number, never reaches the page", () => {
  const breaks = {
    ...Object.fromEntries([0, 180, -20, 400, NaN, Infinity].flatMap((fov) => [true, false].map((built) =>
      [`fov ${fov}${built ? "" : " before the lens is rebuilt"}`, (st) => { st.camera.fov = fov; if (built) st.camera.updateProjectionMatrix(); }]))),
    "creature nowhere": (st) => st.guests[0].top.set(NaN, 0, 0),
    "creature endlessly far": (st) => st.guests[0].top.set(Infinity, 0, 0),
    "camera nowhere": (st) => { st.camera.position.x = NaN; st.camera.updateMatrixWorld(); },
    "no canvas height": (st) => { st.box.height = NaN; },
    "on the camera": (st) => st.guests[0].top.set(0, 1.25, 10),
  };
  for (const [why, hurt] of Object.entries(breaks)) for (const drawnBefore of [true, false]) {
    const st = stage(guest("a"));
    if (drawnBefore) st.draw();
    hurt(st);
    for (const [k, v] of st.draw(100)) assert.ok(!/NaN|Infinity/.test(v), `${why}: ${k} ${v}`);
    const s = st.style("a");
    assert.ok(["none", "block"].includes(s.display), why);
    if (s.display === "block") assert.ok(px(s.fontSize) >= 8 && px(s.fontSize) <= 22, `${why}: ${s.fontSize}`);
  }
  const st = stage(guest("a"));
  st.guests[0].top.x = NaN;
  st.draw();
  assert.equal(st.style("a").display, "none");
  st.guests[0].top.x = 0;
  st.draw(100);
  assert.equal(st.style("a").display, "block", "it comes back once it is somewhere");
});

test("with no top found the tag stands over its feet, and the spot is one vector for good", () => {
  const st = stage(guest("a"));
  st.draw();
  const { at } = st.tagSpots.get("a");
  st.guests[0].top = null;
  st.draw(100);
  assert.equal(st.tagSpots.get("a").at, at);
  assert.deepEqual(at.toArray(), [0, 1.8, 0]);
  assert.deepEqual(st.guests[0].base.toArray(), [0, 0, 0]);
});

test("a steady frame clones no vectors", () => {
  const st = stage(guest("a"), guest("b", 2));
  st.world.person.visible = true;
  st.world.person.userData.name = "Chud";
  st.draw();
  let clones = 0;
  const { clone } = THREE.Vector3.prototype;
  THREE.Vector3.prototype.clone = function () { clones++; return clone.call(this); };
  try { for (let i = 0; i < 30; i++) st.draw(); } finally { THREE.Vector3.prototype.clone = clone; }
  assert.equal(clones, 0);
});
