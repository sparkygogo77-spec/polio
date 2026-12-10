// 🌫 SANDREAL exploration (no page): J's models through the sandbox's own creature code in Node, frame by frame.
//   node tests/sandreal-explore.mjs [godzilla|boa] [clip]
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";

globalThis.self = globalThis;
globalThis.window ??= { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
globalThis.localStorage ??= globalThis.window.localStorage;
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const G = await import("../src/features/creatures/guest.ts");
const T = await import("../src/features/creatures/terrain.ts");
const which = process.argv[2] ?? "godzilla", clip = process.argv[3];
const file = which === "boa" ? join(LIB, "titanoboa", "titanoboa_r1_t1_a100.glb") : join(LIB, "godzilla", process.argv[4] ?? "godzilla_r2_t2.glb");
const gltf = await loadGlb(file);
const ground = (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z));
const g = new G.Guest("a", which, file, gltf.scene, gltf.animations, true, 0, 7, false);
new THREE.Scene().add(g.root);
g.place(40, -30, ground);
console.log("radius", g.radius.toFixed(1), "moves", g.sort.moves.join(" "), "| rests", g.sort.rests.join(" "), "| acts", g.sort.acts.join(" "), "| legs?", "props", g.props.map((p) => p.name).join(","));
const meshes = [];
g.body.traverse((o) => { if (!o.isMesh || G.EFFECT?.test(o.name)) return; for (let p = o; p; p = p.parent) if (g.props.includes(p)) return; meshes.push(o); });
const pos = new Map();
const box = new THREE.Box3(), v = new THREE.Vector3();
function frame(i, dt = 1 / 30) {
  g.step(dt, ground); g.root.updateMatrixWorld(true);
  /* lowest body part against the ground under it, and the biggest move of any part since the last frame */
  let gap = Infinity, jump = 0, who = "", lowName = ""; const gaps = [];
  for (const m of meshes) {
    if (!m.visible) continue;
    G.ownBox(m, box); if (box.isEmpty()) continue;
    box.getCenter(v);
    const gr = ground(v.x, v.z); if (/_seg_/.test(m.name)) gaps.push(box.min.y - gr); if (box.min.y - gr < gap) { gap = box.min.y - gr; lowName = m.name; }
    const was = pos.get(m); if (was) { const d = was.distanceTo(v); if (d > jump) { jump = d; who = m.name; } was.copy(v); } else pos.set(m, v.clone());
  }
  gaps.sort((a, b) => a - b); return { i, med: gaps[gaps.length >> 1] ?? 0, time: g.clipTime()?.time, low: lowName, state: g.state, doing: g.baseName, y: g.root.position.y - ground(g.base.x, g.base.z), gap, jump, who, lastGap: g.lastGap };
}
const rows = [];
for (let i = 0; i < 150; i++) rows.push(frame(i));
if (clip) g.hold(clip);
for (let i = 150; i < 450; i++) rows.push(frame(i));
g.letLive?.();
for (let i = 450; i < 900; i++) rows.push(frame(i));
const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n));
const sum = (a, b, label) => { const r = rows.slice(a, b); const worst = r.reduce((m, x) => (x.jump > m.jump ? x : m), r[0]); console.log(label, "root over ground", f(Math.min(...r.map((x) => x.y))), "..", f(Math.max(...r.map((x) => x.y))), "| lowest part gap", f(Math.min(...r.map((x) => x.gap))), "..", f(Math.max(...r.map((x) => x.gap))), "| median seg gap max", f(Math.max(...r.map((x) => x.med))), "| biggest one-frame move", f(worst.jump), "at frame", worst.i, worst.who, worst.doing, "| clips", [...new Set(r.map((x) => x.doing))].join(",")); };
sum(1, 150, "alive   "); sum(150, 450, "held    "); sum(450, 900, "let live");
/* the frames round each clip change */
for (let i = 2; i < rows.length; i++) if (rows[i].doing !== rows[i - 1].doing) console.log(" change at", i, rows[i - 1].doing, "->", rows[i].doing, "moves/frame", rows.slice(i - 2, i + 8).map((x) => f(x.jump)).join(" "));
/* detail round the worst frames */
if (process.env.DETAIL) for (const at of process.env.DETAIL.split(",").map(Number)) console.log("detail", at, rows.slice(at - 3, at + 4).map((x) => `${x.i}:${x.state}/${x.doing} y${f(x.y)} gap${f(x.gap)} j${f(x.jump)} ${x.who} t${f(x.time ?? 0)} lg${x.lastGap} low:${x.low}`).join("\n   "));
if (process.env.DEBUGAT) {
  /* run again to a frame and list what is lowest against the highest ground under its box */
  const g2 = new G.Guest("b", which, file, (await loadGlb(file)).scene, gltf.animations, true, 0, 7, false);
  new THREE.Scene().add(g2.root); g2.place(40, -30, ground);
  for (let i = 0; i < 150; i++) g2.step(1 / 30, ground);
  if (clip) g2.hold(clip);
  for (let i = 150; i < Number(process.env.DEBUGAT); i++) g2.step(1 / 30, ground);
  g2.root.updateMatrixWorld(true);
  console.log("base.y", f(g2.base.y), "root.y", f(g2.root.position.y), "lift", f(g2.lift), "dip", f(g2.dip), "size", g2.size, "ground", ground(g2.base.x, g2.base.z));
  const list = [];
  g2.root.traverseVisible((o) => { if (!o.isMesh) return; const b = G.ownBox(o, new THREE.Box3()); if (b.isEmpty()) return; const s = b.getSize(new THREE.Vector3()); list.push({ n: o.name + " sc" + o.getWorldScale(new THREE.Vector3()).toArray().map((x) => x.toFixed(3)).join("/"), min: b.min.y, top: b.max.y, w: Math.max(s.x, s.z) }); });
  list.sort((a, b) => a.min - b.min);
  console.log(list.slice(0, 8).map((x) => `${x.n} min ${f(x.min)} top ${f(x.top)} wide ${f(x.w)}`).join("\n"));
}
