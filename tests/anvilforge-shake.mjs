#!/usr/bin/env node
/**
 * 🔨 ANVILFORGE (J, 12 Dec 2026: "the pistol firing constantly is shaking the camera way too much"): how far the round view's
 * camera moves while a 1911 fires over and over, now and as it was.
 *   node --import ./tests/lib/ts-alias.mjs tests/anvilforge-shake.mjs [more.glb …]
 */
import "./lib/ts-alias.mjs"; // "@/…" in the Builder's own files, also when run as plain node
import fs from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
globalThis.self = globalThis; globalThis.document ??= { createElementNS: () => ({ addEventListener(t, f) { if (t === "error") setTimeout(() => f(new Error("no pictures here")), 0); }, removeEventListener() {} }) };
console.error = () => {}; console.warn = () => {};
const { makeBody, aimBody } = await import("../src/features/hub/stage/body.ts");
const { bodyBox } = await import("../src/features/models/poseTile.ts");
for (const f of ["public/models/gun1911b_E.glb", ...process.argv.slice(2)]) {
  const b = fs.readFileSync(f);
  const g = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), "");
  const clip = g.animations.find((a) => /fire$/.test(a.name)).name, m = makeBody(g, clip);
  const now = [], was = [];
  for (let i = 0; i < 60; i++) { m.mixer.setTime((m.seconds * i) / 60); aimBody(m, "best", null, "#fff", 1); now.push(m.cam.position.clone()); was.push(bodyBox(m.root).getCenter(new THREE.Vector3()).setY(0)); }
  const span = (l) => new THREE.Box3().setFromPoints(l).getSize(new THREE.Vector3()).length();
  const pct = (span(now) / m.dist) * 100, before = (span(was) / m.dist) * 100;
  console.log(`${pct < 1 && before > 5 ? "ok" : "FAIL"} ${f.split("/").pop()} ${clip}: the camera moves ${pct.toFixed(2)}% of its distance (was ${before.toFixed(1)}%)`);
  if (pct >= 1) process.exitCode = 1;
}
