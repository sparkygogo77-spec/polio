// Covers: src/features/world/mesh.ts
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";

// Resolve the app's TS imports without booting Next or mocking the wind shader.
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
  resolve(name, context, next) {
    if (name.startsWith("@/")) return next(new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href, context);
    if (name.startsWith(".") && !/\.\w+$/.test(name)) return next(name + ".ts", context);
    return next(name, context);
  },
});
assert.equal(typeof document, "undefined");
const { CROSS, plantMaterial } = await import("../src/features/world/mesh.ts");
hooks.deregister();

const mat = plantMaterial();
assert.equal(mat.side, THREE.DoubleSide);
assert.equal(mat.alphaTest, 0.5);
assert.equal(mat.transparent, false);
assert.ok(mat.depthWrite && mat.depthTest && mat.vertexColors);
const map = mat.map;
assert.ok(map.isDataTexture);
assert.equal(plantMaterial().map, map);
assert.equal(map.minFilter, THREE.NearestFilter);
assert.equal(map.magFilter, THREE.NearestFilter);
assert.equal(map.generateMipmaps, false);
const { data, width, height } = map.image;
assert.equal(width, 16);
assert.equal(height, 16);
assert.deepEqual(new Set(data.filter((_, i) => i % 4 === 3)), new Set([0, 255]));
assert.ok(data.slice(0, width * 4).includes(255), "root touches ground");

const { position, normal, color, uv } = CROSS.attributes;
assert.equal(position.count, 8);
assert.equal(CROSS.index.count, 12);
const vector = (attr, i) => new THREE.Vector3().fromBufferAttribute(attr, i);
const a = vector(normal, 0), b = vector(normal, 4);
assert.ok(Math.abs(a.dot(b)) < 1e-6);
assert.ok(Math.abs(color.getX(0) - color.getX(4)) > 0.1);
for (let i = 0; i < 8; i++) {
  const v = vector(position, i);
  assert.ok(Math.abs(v.x) < 0.5 && Math.abs(v.z) < 0.5);
  assert.ok(Math.abs(v.dot(i < 4 ? a : b)) < 1e-6);
  assert.equal(v.y, uv.getY(i));
  assert.equal(color.getX(i), color.getX(i < 4 ? 0 : 4));
}
console.log("PASS headless foliage, pixel cutout, crossed cards and directional shading");
