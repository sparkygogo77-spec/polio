// Covers: src/features/models/anvil/camoScrap.ts, src/features/models/anvil/AnvilUi.tsx, src/features/hub/sandui/SandUi.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { Mesh, Group, Box3 } from "three";
import { fragmentRungs, camoAction, emptyCamos, readCamos, wheelStep } from "../src/features/models/anvil/camoScrap.ts";
import { useSandUi, opening, pinKey } from "../src/features/hub/sandui/sandStore.ts";

const scrap = camoAction(emptyCamos, "scrap", "Woodland Camo");
assert.deepEqual(scrap.scrapped, ["Woodland Camo"]);
assert.equal(camoAction(scrap, "scrap", "Original"), scrap);
assert.equal(camoAction(scrap, "scrap", "Woodland Camo"), scrap);
const queued = camoAction(scrap, "request", "Replace Woodland on grip");
const retry = readCamos(JSON.stringify(queued));
assert.deepEqual(retry.pending, ["Replace Woodland on grip"]);
assert.equal(camoAction(retry, "request", retry.pending[0]), retry);
assert.deepEqual(camoAction(retry, "sent", retry.pending[0]), scrap);
assert.deepEqual(camoAction(scrap, "restore", "Woodland Camo"), emptyCamos);
assert.deepEqual(readCamos("{"), emptyCamos);

const piece = new Mesh(), grip = new Group(), frame = new Group(), gun = new Group();
grip.add(piece, new Mesh());
frame.add(grip, new Mesh());
gun.add(frame, new Mesh());
const rungs = fragmentRungs(piece, gun, [{ obj: gun }], obj => new Box3().setFromObject(obj));
assert.deepEqual(rungs.map(r => r.obj), [piece, grip, frame, gun]);
let at = 0;
assert.deepEqual([120, 1, 999, 1, 0, -1, -120, -1, -1].map(d => at = wheelStep(at, rungs.length, d)),
  [1, 2, 3, 3, 3, 2, 1, 0, 0]);
const source = path => readFileSync(new URL("../src/features/" + path, import.meta.url), "utf8");
const anvil = source("models/anvil/AnvilUi.tsx");
assert.match(anvil, /obj\.getObjectById\(hit.mesh.id\)[\s\S]*?wheelStep\(current.at/);
assert.match(anvil, /data-finish-palette[\s\S]*?<GunSettings[\s\S]*?Scrap camo/);
assert.match(anvil, /<b>Fire<\/b>[\s\S]*?<b>Ballistics<\/b>[\s\S]*?<b>Tuning<\/b>/);

// Exercise the actual launcher and store across a fresh load without a 3D stage.
const sand = source("hub/sandui/SandUi.tsx");
const launcher = sand.slice(sand.indexOf("export function openIface"), sand.indexOf("/* ---- 2. the pop-ups")).replace("export ", "");
const open = new Function("useSandUi", "opening", stripTypeScriptTypes(launcher) + "\nreturn openIface")(useSandUi, opening);
const disk = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v),
} });
const ui = useSandUi.getState;
const win = { id: "gun", owner: "builder", w: 430, h: 370, x: 215, y: 130, z: 1 };
const iface = { id: win.id, size: { w: 560, h: 520 } };
const box = { w: 1200, h: 800 };
ui().pin(win, true);
ui().pin({ ...win, owner: "sandbox", x: 42 }, true);
useSandUi.setState({ loaded: false, pins: {} });
open(iface, box);
assert.deepEqual(ui().windows[0], win);
ui().close(win.id);
open(iface, { w: 300, h: 300 });
assert.equal(ui().windows[0].x, 8);
assert.equal(ui().pins[pinKey(win)].x, 215);
ui().close(win.id);
ui().pin(win, false);
useSandUi.setState({ loaded: false, pins: {} });
open(iface, box);
assert.equal(ui().windows[0].w, iface.size.w);
assert.equal(ui().pins[pinKey(win)], undefined);
console.log("ok  camo-scrap-and-tabs");
