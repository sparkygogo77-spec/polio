/**
 * 🎞 ANIMAUDIT: a creature file (.glb) read in Node with no browser: its nodes, meshes and clips as three.js objects
 * (materials, textures and pictures dropped: only shapes and movement are measured).
 */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export function glbJson(path) {
  const buf = readFileSync(path);
  const len = buf.readUInt32LE(12);
  return { buf, json: JSON.parse(buf.subarray(20, 20 + len).toString("utf8")), jsonLen: len };
}

/** The file with its looks dropped, as an ArrayBuffer the loader takes. */
function stripped(path) {
  const { buf, json, jsonLen } = glbJson(path);
  delete json.images; delete json.textures; delete json.samplers; delete json.materials;
  delete json.extensionsUsed; delete json.extensionsRequired;
  for (const m of json.meshes ?? []) for (const p of m.primitives) {
    delete p.material; delete p.extensions; delete p.targets;
    p.attributes = Object.fromEntries(Object.entries(p.attributes).filter(([k]) => k === "POSITION" || k === "JOINTS_0" || k === "WEIGHTS_0"));
  }
  let text = Buffer.from(JSON.stringify(json), "utf8");
  const pad = (4 - (text.length % 4)) % 4;
  if (pad) text = Buffer.concat([text, Buffer.alloc(pad, 0x20)]);
  const rest = buf.subarray(20 + jsonLen);
  const out = Buffer.alloc(20 + text.length + rest.length);
  buf.copy(out, 0, 0, 12);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(text.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  text.copy(out, 20);
  rest.copy(out, 20 + text.length);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
}

export async function loadGlb(path) {
  globalThis.self ??= globalThis;
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(stripped(path), "", res, rej));
  return { scene: gltf.scene, animations: gltf.animations, THREE };
}
