/**
 * ⚙ ENGINE: a tiny scene for the checks (tests/engine.mjs), as a .glb made here: a ground slab (12 × 0.4 × 12 blocks,
 * its top at 0) and a cube (1.5 blocks) hanging over its middle, from 2 to 3.5 up. With `moving`, the cube slides 2
 * blocks along X and back in 2 seconds (a key every frame at 24), so the take plays.
 */
const box = (x0, y0, z0, x1, y1, z1) => [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1];
const IDX = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
export const CUBE = { centre: [0, 2.75, 0], size: 1.5 };

export function engineGlb({ moving = false } = {}) {
  const ground = box(-6, -0.4, -6, 6, 0, 6), cube = box(-0.75, 2, -0.75, 0.75, 3.5, 0.75);
  const fps = 24, frames = 2 * fps + 1;
  const times = Array.from({ length: frames }, (_, i) => i / fps);
  const moves = times.flatMap((t) => [2 * Math.sin(Math.PI * t), 0, 0]);
  const parts = [new Float32Array(ground), new Float32Array(cube), new Uint16Array(IDX), new Float32Array(times), new Float32Array(moves)];
  const views = [], chunks = [];
  let off = 0;
  for (const p of parts) {
    const b = Buffer.from(p.buffer);
    const pad = (4 - (b.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: off, byteLength: b.length });
    chunks.push(b, Buffer.alloc(pad));
    off += b.length + pad;
  }
  const bin = Buffer.concat(chunks);
  const json = {
    asset: { version: "2.0", generator: "polio engine test" },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: "Ground", mesh: 0 }, { name: "Cube", mesh: 1 }],
    materials: [
      { name: "pale ground", pbrMetallicRoughness: { baseColorFactor: [0.7, 0.7, 0.7, 1], metallicFactor: 0, roughnessFactor: 1 } },
      { name: "cube", pbrMetallicRoughness: { baseColorFactor: [0.5, 0.3, 0.2, 1], metallicFactor: 0, roughnessFactor: 1 } },
    ],
    meshes: [
      { name: "Ground", primitives: [{ attributes: { POSITION: 0 }, indices: 2, material: 0 }] },
      { name: "Cube", primitives: [{ attributes: { POSITION: 1 }, indices: 2, material: 1 }] },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: views,
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-6, -0.4, -6], max: [6, 0, 6] },
      { bufferView: 1, componentType: 5126, count: 8, type: "VEC3", min: [-0.75, 2, -0.75], max: [0.75, 3.5, 0.75] },
      { bufferView: 2, componentType: 5123, count: IDX.length, type: "SCALAR" },
      { bufferView: 3, componentType: 5126, count: frames, type: "SCALAR", min: [0], max: [2] },
      { bufferView: 4, componentType: 5126, count: frames, type: "VEC3" },
    ],
    ...(moving ? { animations: [{ name: "slide", channels: [{ sampler: 0, target: { node: 1, path: "translation" } }], samplers: [{ input: 3, output: 4, interpolation: "LINEAR" }] }] } : {}),
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, js, bh, bin]);
}
