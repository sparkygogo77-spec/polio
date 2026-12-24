/**
 * LIVE-39: the faint status rim round a creature (stage/outline.ts) is one material and a shell for each mesh, coloured by
 * its status; let go of, its shells are gone and its material freed once, and nothing the model owns is touched.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-outline-dispose.mjs
 *
 * Covers: src/features/models/stage/outline.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { MOODS } from "../src/features/creatures/status.ts";
import * as outline from "../src/features/models/stage/outline.ts";

const { stepOutlines, setOutlines, outlineState, statusTint, disposeOutline } = outline;
const [CALM, OTHER] = MOODS, status = (mood = CALM.mood, dead = false) => ({ mood, dead, hp: 20, maxHp: 20 });
/** A creature of every kind of mesh: a plain one, one with bones, a set of copies, and one with no normals (no rim). */
function creature() {
  const root = new THREE.Group(), own = new THREE.MeshStandardMaterial(), box = () => new THREE.BoxGeometry();
  const plain = new THREE.Mesh(box(), own), skinned = new THREE.SkinnedMesh(box(), own), many = new THREE.InstancedMesh(box(), own, 3), bare = new THREE.Mesh(box().deleteAttribute("normal"), own);
  const bone = new THREE.Bone(); skinned.add(bone); skinned.bind(new THREE.Skeleton([bone]));
  root.add(plain, skinned, many, bare); plain.add(new THREE.Object3D());
  return { root, own, plain, skinned, many, bare };
}
const stage = (main, guests = []) => ({ world: {}, root: main?.root ?? null, status: status(), guests, dirty: false, item: false, mainIsItem() { return this.item; } });
const guest = (id, c, s = status()) => ({ id, root: c.root, status: s });
const shellsOf = (root) => { const out = []; root.traverse((o) => { if (o.userData.outlineShell) out.push(o); }); return out; };
const count = (o) => { const c = { n: 0 }; o.addEventListener("dispose", () => c.n++); return c; };

test("one material for a creature, a shell for each mesh that can have one, made once", () => {
  const c = creature(), st = stage(c); stepOutlines(st); const shells = shellsOf(c.root);
  assert.equal(shells.length, 3); assert.equal(new Set(shells.map((s) => s.material)).size, 1);
  const mat = shells[0].material; assert.ok(mat.isShaderMaterial); assert.equal(mat.name, "status-outline"); assert.ok(mat !== c.own);
  assert.equal(mat.uniforms.tint.value.getHexString(), new THREE.Color(CALM.tint).getHexString()); assert.equal(st.dirty, true);
  for (const s of shells) assert.ok(s.geometry === s.parent.geometry, "on the mesh's own shape");
  st.dirty = false; stepOutlines(st); assert.equal(st.dirty, false, "nothing changed, nothing redrawn");
  assert.ok(shellsOf(c.root).every((s, i) => s === shells[i]) && shellsOf(c.root).length === 3);
});

test("the rim follows the status, and the switch", () => {
  const a = creature(), b = creature(), g = guest("b", b), st = stage(a, [g]); stepOutlines(st); const mat = shellsOf(b.root)[0].material;
  const lit = (c) => shellsOf(c.root).filter((s) => s.visible).length;
  st.dirty = false; g.status = status(OTHER.mood); stepOutlines(st); assert.equal(mat.uniforms.tint.value.getHexString(), new THREE.Color(OTHER.tint).getHexString()); assert.equal(st.dirty, true);
  g.status = status(OTHER.mood, true); assert.equal(statusTint(g.status), null); stepOutlines(st); assert.deepEqual([lit(a), lit(b)], [3, 0], "a dead one has none");
  g.status = status(); stepOutlines(st); assert.equal(lit(b), 3);
  setOutlines(st, false); assert.deepEqual([lit(a), lit(b)], [0, 0]); assert.deepEqual(outlineState(st).bodies.map((x) => [x.id, x.tint, x.shells, x.meshes]), [["main", null, 0, 4], ["b", null, 0, 4]]);
  setOutlines(st, true); assert.deepEqual([lit(a), lit(b)], [3, 3]); assert.ok(shellsOf(b.root)[0].material === mat, "the same rim again");
});

test("an item, no world or no model gets no rim; the guests still do", () => {
  for (const change of [{ item: true }, { world: null }, { root: null }]) {
    const a = creature(), b = creature(), st = Object.assign(stage(a, [guest("b", b)]), change); stepOutlines(st);
    assert.deepEqual([shellsOf(a.root).length, shellsOf(b.root).length], [0, 3]); assert.deepEqual(outlineState(st).bodies.map((x) => x.id), ["b"]);
  }
  const off = creature(), st = stage(off); setOutlines(st, false); assert.equal(shellsOf(off.root).length, 0, "switched off, none is made");
});

test("let go of: shells off, the material freed once, the model's own things left alone", () => {
  const c = creature(), other = creature(), st = stage(c, [guest("o", other)]); stepOutlines(st);
  const shells = shellsOf(c.root), mat = count(shells[0].material), kept = [c.own, c.plain.geometry, c.skinned.geometry, c.many.geometry, c.many].map(count), rest = count(shellsOf(other.root)[0].material);
  let bones = 0; const was = c.skinned.skeleton.dispose; c.skinned.skeleton.dispose = function () { bones++; return was.call(this); };
  disposeOutline(c.root);
  assert.equal(mat.n, 1); assert.equal(shellsOf(c.root).length, 0); assert.ok(shells.every((s) => s.parent === null));
  assert.deepEqual([c.plain.children.length, c.skinned.children.length, c.many.children.length], [1, 1, 0], "their own children stay");
  assert.deepEqual(kept.map((k) => k.n), [0, 0, 0, 0, 0]); assert.equal(bones, 0);
  assert.deepEqual([rest.n, shellsOf(other.root).length], [0, 3], "the other creature keeps its rim");
  assert.deepEqual(outlineState(st).bodies[0], { id: "main", tint: null, shells: 0, meshes: 4 });
  disposeOutline(c.root); disposeOutline(new THREE.Group()); assert.equal(mat.n, 1, "again, or with no rim: nothing");
});

test("drawn again after that: a new rim, let go of in its turn", () => {
  const c = creature(), st = stage(c); stepOutlines(st); const first = shellsOf(c.root)[0].material, a = count(first); disposeOutline(c.root);
  st.dirty = false; stepOutlines(st); const shells = shellsOf(c.root), second = shells[0].material, b = count(second);
  assert.equal(shells.length, 3); assert.ok(second !== first); assert.ok(shells.every((s) => s.visible)); assert.equal(st.dirty, true);
  assert.equal(second.uniforms.tint.value.getHexString(), new THREE.Color(CALM.tint).getHexString());
  disposeOutline(c.root); assert.deepEqual([a.n, b.n], [1, 1]);
});

test("the shader divides by no zero length", () => {
  const c = creature(); stepOutlines(stage(c)); const { vertexShader, fragmentShader } = shellsOf(c.root)[0].material;
  for (const code of [vertexShader, fragmentShader]) assert.doesNotMatch(code, /\bnormalize\s*\(/);
  assert.match(vertexShader, /nLen > 1e-6 \?/); assert.match(fragmentShader, /nLen > 1e-6 && vLen > 1e-6\) \?/); assert.match(fragmentShader, /max\(0\.0, 1\.0 - abs/, "pow is never given less than none");
});
