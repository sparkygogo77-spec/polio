#!/usr/bin/env node
/**
 * 🪶 LIGHTMOBS (J, 12 Dec: "the same but worse for your pc to run"): a heavy creature's light body is read in its place,
 * and its parts are drawn as one body: the same corners in the same places, hidden and painted parts left out.
 *   node tests/lightmobs.mjs
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { lightPath } from "../src/features/creatures/lightPath.ts";
import { OneBody, drawAsOne, shownAs, lookOf, registerOutline } from "../src/features/creatures/oneBody.ts";
import { quickPlaces } from "../src/features/creatures/quickPlaces.ts";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const table = JSON.parse(readFileSync(new URL("../src/data/lightmobs.json", import.meta.url), "utf8"));
const at = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
check("the croc's address leads to its light body", new URL(lightPath(at("creatures/croc/croc_a100.glb"), table) ?? "x:").searchParams.get("path") === "creatures/lightmobs/_files/croc_a100.glb");
check("a mob with no light body keeps its own file", lightPath(at("creatures/trex/trex.glb"), table) === null && lightPath("not an address", table) === null);
for (const w of ["croc/", "shark/megalodon", "kraken/", "theropods/", "spider/"]) check(`a light body for ${w}`, Object.keys(table.files).some((f) => f.startsWith(`creatures/${w}`)));

/* a creature of ten boxes in a chain, two materials */
const scene = new THREE.Scene(), root = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0x336633 }), horn = new THREE.MeshStandardMaterial({ color: 0xffffff }), parts = [];
let on = root;
for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), i % 3 ? skin : horn); m.name = `part_${i}`; m.position.set(0.4, 0.9, 0.1); m.rotation.set(0.2, 0.1 * i, 0.3); if (i === 9) m.scale.set(-1, 1, 6);  on.add(m); on = m; parts.push(m); }
root.position.set(3, 1, 2); root.scale.setScalar(1.5); scene.add(root);
const far = { geometry: new THREE.BoxGeometry(1, 1, 1), material: new THREE.MeshStandardMaterial(), names: ["part_0"], cell: 0.1, looks: new Map([[skin, lookOf(skin)], [horn, lookOf(horn)]]) };
far.geometry.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(24 * 4), 4));
far.geometry.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(24 * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 1000); cam.position.set(0, 5, 20);
const frame = (f = () => {}) => drawAsOne(scene, [root], cam, 720, () => { scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); }); f(); });
let drawn = [];
const list = () => { drawn = []; scene.traverseVisible((o) => { if (o.isMesh && o.layers.test(cam.layers)) drawn.push(o.name); }); };
frame(list);
check("a frame draws one body and none of its ten parts", drawn.join() === "__one-body", drawn.join());
list();
check("outside a frame (marks, pictures, pointers) the parts are there and the body is not", drawn.length === 10 && !drawn.includes("__one-body"), drawn.join());
const body = () => scene.children.find((o) => o.isSkinnedMesh && o.visible);
/* every corner where its own part puts it, after the parts have moved */
parts[4].rotation.x += 0.7; parts[1].position.y += 0.5; frame();
const b = body(), v = new THREE.Vector3(), w = new THREE.Vector3(), ix = b.geometry.getAttribute("skinIndex");
let worst = 0;
for (let i = 0, seen = new Map(); i < ix.count; i++) {
  const p = ix.getX(i), k = seen.get(p) ?? 0; seen.set(p, k + 1);
  b.getVertexPosition(i, v); w.fromBufferAttribute(parts[p].geometry.attributes.position, k).applyMatrix4(parts[p].matrixWorld);
  worst = Math.max(worst, v.distanceTo(w));
}
check("every corner stands where its part puts it", worst < 1e-4, worst);
{
  /* the mirrored, stretched part: its outside out, lit as three.js lights it by itself */
  const g = b.geometry, n = new THREE.Vector3(), m3 = new THREE.Matrix3().getNormalMatrix(parts[9].matrixWorld), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let bad = 0, tris = 0;
  const firstOf9 = [...Array(ix.count).keys()].find((i) => ix.getX(i) === 9);
  for (let i = 0; i < g.index.count; i += 3) {
    const c = [0, 1, 2].map((k) => g.index.getX(i + k)); if (ix.getX(c[0]) !== 9) continue; tris++;
    [A, B, C].forEach((x, k) => b.getVertexPosition(c[k], x));
    const face = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), lit = n.fromBufferAttribute(g.attributes.normal, c[0]).clone().transformDirection(parts[9].matrixWorld);
    const own = n.fromBufferAttribute(parts[9].geometry.attributes.normal, c[0] - firstOf9).clone().applyMatrix3(m3).normalize();
    if (face.dot(own) < 0.99 || lit.dot(own) < 0.999) bad++;
  }
  check("a mirrored, stretched part: outside out, lit the same", tris === 12 && bad === 0, `${tris} ${bad}`);
}
check("one draw for each material", b.geometry.groups.length === 2);
parts[9].visible = false; frame();
b.getVertexPosition([...Array(ix.count).keys()].find((i) => ix.getX(i) === 9), v);
check("a hidden part is not drawn", b.skeleton.bones[9] !== parts[9] && v.length() < 1e-6);
parts[9].visible = true;
const ray = new THREE.Raycaster(new THREE.Vector3().setFromMatrixPosition(parts[5].matrixWorld).add(new THREE.Vector3(0, 0, 30)), new THREE.Vector3(0, 0, -1));
check("a pointer still finds the part by name", /^part_/.test(ray.intersectObject(scene, true)[0]?.object.name ?? ""));
parts[3].material = new THREE.MeshStandardMaterial({ color: 0xff0000 }); frame(list);
check("a painted part is drawn by itself, over the body", drawn.includes("part_3") && drawn.includes("__one-body") && drawn.length === 2, drawn.join());
for (let i = 0; i < 25; i++) frame(list);
check("a hit's red flash (450 ms) does not make the body again", drawn.includes("part_3"), drawn.join());
const clock = performance.now.bind(performance); let later = 900; performance.now = () => clock() + later;
frame(list);
check("a recolour that stays joins the body again", drawn.join() === "__one-body" && body().geometry.groups.length === 3, drawn.join());
parts[3].material = skin; for (let i = 0; i < 25; i++) frame(list); later = 1800; frame(list);
const own = OneBody.of(root, far); own.ready(scene, cam.position, 770);
check("close by, the full body", own.shown === "near");
cam.position.set(0, 5, 300); own.ready(scene, cam.position, 770);
check("far off, the simpler twin", own.shown === "far" && own.far.visible && !own.near.visible);
skin.emissive.set(0xff0000); own.ready(scene, cam.position, 770);
check("hurt (flashing red), the full body again, so the flash shows", own.shown === "near");
own.dispose();
drawAsOne(scene, [], cam, 720, list);
check("a creature that leaves takes its body with it", !scene.children.some((o) => o.isSkinnedMesh) && shownAs(scene).length === 0);
{
  const mat = new THREE.ShaderMaterial({ transparent: true });
  const shells = parts.map((p) => {
    const rim = new THREE.Mesh(p.geometry, mat);
    rim.name = "rim:" + p.name;
    rim.renderOrder = 2;
    p.add(rim);
    registerOutline(p, rim);
    return rim;
  });
  frame(() => {
    list();
    const mesh = body(), rim = mesh.children.find(c => c.name === "__one-outline");
    check("one outline follows the same bones, faces and status material", drawn.join() === "__one-body,__one-outline" &&
      rim?.skeleton === mesh.skeleton && rim.geometry === mesh.geometry && rim.material === mat && rim.renderOrder === 2);
  });
  list();
  check("individual outlines remain available to the editor", drawn.filter(n => n.startsWith("rim:")).length === parts.length);
  parts[9].visible = false;
  parts[3].material = horn;
  frame(list);
  check("painted parts own their rim and hidden parts stay hidden", drawn.includes("rim:part_3") &&
    drawn.includes("__one-outline") && !drawn.includes("rim:part_9") && body().skeleton.bones[9] !== parts[9]);
  parts[9].visible = true;
  parts[3].material = skin;
  shells[1].visible = false;
  frame(list);
  check("an incomplete outline uses the original visible pieces", !drawn.includes("__one-outline") && drawn.filter(n => n.startsWith("rim:")).length === 9);
  shells[1].visible = true;
  const fault = new Error("render fault");
  let failed = false;
  try { frame(() => { throw fault; }); } catch (e) { failed = e === fault; }
  list();
  check("throwing in a pass restores every part and rim", failed && drawn.length === 20 && shells.every(s => s.visible));
  drawAsOne(scene, [], cam, 720, list);
  for (const rim of shells) rim.removeFromParent();
}
/* where the parts are: the quick way gives three.js's own answer, whatever is moved, taken off or put back */
{
  const tree = () => { const r = new THREE.Group(); let all = [r]; for (let i = 0; i < 60; i++) { const o = new THREE.Object3D(); all[(i * 7) % all.length].add(o); all.push(o); } return all; };
  const a = tree(), c = tree(), home = [new THREE.Group(), new THREE.Group()]; home[0].add(a[0]); home[1].add(c[0]); quickPlaces(a[0]);
  let seed = 5, off = 0; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let step = 0; step < 300; step++) {
    const i = Math.floor(r() * a.length), what = r(), x = r() * 4 - 2, y = r() * 3;
    for (const l of [a, c]) {
      const o = l[i];
      if (what < 0.3) o.position.x = x; else if (what < 0.6) o.rotation.set(x, y, 0); else if (what < 0.7) o.scale.setScalar(0.5 + y); else if (what < 0.8) o.matrixWorld.elements[12] += x;
      else if (what < 0.85 && i > 40) { l[0].add(o); } else if (what < 0.9) l[0].parent.position.y = y; else if (what < 0.95) { o.visible = !o.visible; }
    }
    for (const h of home) h.updateMatrixWorld(true);
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (let k = 0; k < a.length; k++) if (shown(a[k])) for (let e = 0; e < 16; e++) off = Math.max(off, Math.abs(a[k].matrixWorld.elements[e] - c[k].matrixWorld.elements[e]));
  }
  check("the parts' places are three.js's own, 300 changes on", off === 0, off);
}
/* a light body's painted colours: its own dots of the sheet, read and recoloured like the old file's corners */
{
  await import("./lib/ts-alias.mjs");
  registerHooks({ load: (url, c, next) => (url.endsWith(".json") ? { format: "module", shortCircuit: true, source: `export default ${readFileSync(new URL(url), "utf8")}` } : next(url, c)) });
  const px = new Uint8ClampedArray(8 * 4 * 4); for (let i = 0; i < 32; i++) px.set(i % 8 < 4 ? [0, 128, 0, 255] : [200, 0, 0, 255], i * 4); px[3] = 0;
  globalThis.document = { createElement: () => { const c = { getContext: () => ({ canvas: c, drawImage() {}, getImageData: () => ({ data: px, width: 8, height: 4 }), putImageData() {} }) }; return c; } };
  const { sheetPaint } = await import("../src/features/creatures/light.ts");
  const map = new THREE.Texture({ width: 8, height: 4 }), mat = new THREE.MeshStandardMaterial({ map }); mat.userData.cleanCut = true;
  const geo = new THREE.BufferGeometry(); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, 0, 0.5, 1, 0, 1]), 2));
  const m = new THREE.Mesh(geo, mat), p = sheetPaint(m), v0 = map.version;
  check("a part's dots on the sheet: its own 16, less the see-through one", p.count === 15, p?.count);
  const c = new THREE.Color().setRGB(p.getX(3), p.getY(3), p.getZ(3)); p.setXYZ(p.spot({ x: 0.2, y: 0.6 }), 0, 0, 1); p.needsUpdate = true;
  check("read as the old colours, and one dot painted blue", c.getHexString() === "008000" && px[(2 * 8 + 1) * 4 + 2] === 255 && px[(2 * 8 + 5) * 4] === 200 && map.version > v0, c.getHexString());
  check("an old file's mesh is left to its corners", sheetPaint(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map }))) === null);
}
process.exit(done());
