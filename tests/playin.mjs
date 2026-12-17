#!/usr/bin/env node
/**
 * 🦅 PLAYIN (J, 2 Dec 2026: "make sure the fights and play exist IN THIS SANDBOX … i want to pop out like im flying
 * looking at the landscape from the same view im watching now"). No server:
 *   - Fly starts exactly at the camera's place and look (< 0.01 m, < 1°) and stays there with no key held;
 *   - W flies forward at creative speed, Space up, Shift down; the wheel's speed is used;
 *   - Walk falls to the ground and stands 1.62 up; in deep water it floats;
 *   - the view bar: Fly button + F key; Play in a sandbox walks in it (Play's own block world is "Old world", not
 *     loaded by default); landing gives the orbit back; the stage steps the flyer inside its own loop (creatures go on).
 * Red on base: no models/fly.ts.
 *
 *   node tests/playin.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const has = existsSync(new URL("src/features/models/fly.ts", ROOT));
check("1. There is a flyer for the sandbox (models/fly.ts)", has);
if (!has) process.exit(done());

/* A window and document just enough for the listeners. */
const noop = () => {};
globalThis.window ??= { addEventListener: noop, removeEventListener: noop };
globalThis.document ??= { pointerLockElement: null, exitPointerLock: noop };
const THREE = await import("three");
const { Flyer, FLY_SPEED } = await import(new URL("src/features/models/fly.ts", ROOT).href);
const el = { addEventListener: noop, removeEventListener: noop };

const cam = new THREE.PerspectiveCamera(40, 1.5, 0.1, 5000);
cam.position.set(31.4, 22.7, -48.2);
const target0 = new THREE.Vector3(-3, 4, 9);
cam.lookAt(target0);
cam.updateMatrixWorld();
const d0 = new THREE.Vector3(); cam.getWorldDirection(d0);
const p0 = cam.position.clone();
const f = new Flyer(el, noop);
f.begin(cam, target0.clone(), "fly");
const target = target0.clone();
const flat = () => 0, dry = () => null;
for (let i = 0; i < 30; i++) f.step(1 / 60, cam, target, flat, dry);
cam.updateMatrixWorld();
const d1 = new THREE.Vector3(); cam.getWorldDirection(d1);
const off = cam.position.distanceTo(p0), deg = (d0.angleTo(d1) * 180) / Math.PI;
check("2. Fly starts at the sandbox camera's place and look (< 0.01 m, < 1°), half a second with no key", off < 0.01 && deg < 1, `off ${off.toFixed(4)} m, turn ${deg.toFixed(3)}°`);
check("3. The start view is kept (Back returns there)", !!f.start && Math.hypot(f.start.p[0] - 31.4, f.start.p[1] - 22.7, f.start.p[2] + 48.2) < 1e-6 && f.start.t.join() === "-3,4,9");

f.held = new Set(["KeyW"]);
const a = cam.position.clone();
for (let i = 0; i < 60; i++) f.step(1 / 60, cam, target, flat, dry);
const flat2 = new THREE.Vector3(d0.x, 0, d0.z).normalize();
const went = cam.position.clone().sub(a);
check("4. W flies forward along the look at creative speed (10.92 blocks/s)", Math.abs(went.length() - FLY_SPEED) < 0.2 && went.clone().normalize().dot(flat2) > 0.99, `${went.length().toFixed(2)} blocks in 1 s`);
f.held = new Set(["Space"]);
const y0 = cam.position.y;
for (let i = 0; i < 30; i++) f.step(1 / 60, cam, target, flat, dry);
const up = cam.position.y - y0;
f.held = new Set(["ShiftLeft"]);
for (let i = 0; i < 30; i++) f.step(1 / 60, cam, target, flat, dry);
check("5. Space flies up, Shift down", up > 5 && Math.abs(cam.position.y - y0) < 0.01, `up ${up.toFixed(2)}`);
f.speed = 40; f.held = new Set(["KeyW"]);
const b = cam.position.clone();
for (let i = 0; i < 60; i++) f.step(1 / 60, cam, target, flat, dry);
check("6. A faster speed (the wheel) flies faster", Math.abs(cam.position.distanceTo(b) - 40) < 0.5, `${cam.position.distanceTo(b).toFixed(2)} blocks in 1 s`);
f.held = new Set();
f.setMode("walk");
const hill = (x) => 3 + x * 0.01;
for (let i = 0; i < 400; i++) f.step(1 / 60, cam, target, (x) => hill(x), dry);
check("7. Walk falls to the ground and stands with its eyes 1.62 up", f.onGround && Math.abs(cam.position.y - (hill(cam.position.x) + 1.62)) < 0.01, `y ${cam.position.y.toFixed(2)}`);
/* 🏊 SAMEFEEL2 (J, 6 Dec: "I cant swim and go under the water"): deep water no longer floats you at the top; you sink
   slowly with the eyes under, and Space swims you up. */
for (let i = 0; i < 200; i++) f.step(1 / 60, cam, target, () => -10, () => -0.4);
const sunk = cam.position.y;
f.held = new Set(["Space"]);
for (let i = 0; i < 60; i++) f.step(1 / 60, cam, target, () => -10, () => -0.4);
const swamUp = cam.position.y - sunk;
f.held = new Set();
check("8. In deep water it swims: sinks slowly with the eyes under (never to the bed in 3 s), and Space swims up", f.player.swimming !== false && sunk < -0.4 && sunk > -10 + 1.62 - 0.01 && swamUp > 0.3, `y ${sunk.toFixed(2)}, Space +${swamUp.toFixed(2)} in 1 s`);
f.end();
check("9. Ending lets go", !f.on);

const vb = read("src/features/models/ViewBar.tsx");
check("10. The view bar has Fly (button and F key)", vb.includes("data-model-fly=") && vb.includes('e.code !== "KeyF"'));
check("11. Play in a sandbox walks in it; the old block world's key is gone", /data-model-game=""[^]*?onClick=\{\(\) => \{[^]*?toggleFly\("walk"\);/.test(vb) && !vb.includes("data-model-old-world="));
const vw = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");
check("12. The stage steps the flyer in its own loop (creatures, fights and fish go on) and lands to the orbit", vw.includes("this.flyer.step(held ? 0 : dt, this.camera, this.controls.target") && /land\(back = false\)[^]{0,200}?this\.controls\.enabled = true/.test(vw));
check("13. A click on the ground pings: a marker, and the others head there too (J 03:03)", vw.includes("ping(id: string, x: number, z: number): number") && withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx").includes("st.ping(inSandbox ? sbSel"));
check("14. Far creatures are not drawn but go on living (J 19:54)", vw.includes("private cullFar()") && vw.includes("if (this.guests.length) this.cullFar();"));
process.exit(done());
