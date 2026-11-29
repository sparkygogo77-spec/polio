/**
 * 🎞 VIEWER: a tiny walking player for the checks (tests/viewer.mjs), as a .glb made here: a body box (0.6 × 1.8 × 0.3
 * blocks, feet at 0) with a Head node at 1.5, walking 4 blocks forward (+Z, Blender's -Y) in 2 seconds, a key every
 * frame at `fps`. With `ownCamera`, a glTF camera named 3P-BACK rides with the body 4 behind and 2 up, looking forward.
 */
export function rigGlb({ fps = 24, ownCamera = false } = {}) {
  const frames = 2 * fps + 1;
  const pos = [-0.3, 0, -0.15, 0.3, 0, -0.15, 0.3, 1.8, -0.15, -0.3, 1.8, -0.15, -0.3, 0, 0.15, 0.3, 0, 0.15, 0.3, 1.8, 0.15, -0.3, 1.8, 0.15];
  const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  const times = Array.from({ length: frames }, (_, i) => i / fps);
  const moves = times.flatMap((t) => [0, 0, 2 * t]);
  const parts = [new Float32Array(pos), new Uint16Array(idx), new Float32Array(times), new Float32Array(moves)];
  const views = [];
  let off = 0;
  const chunks = [];
  for (const p of parts) {
    const b = Buffer.from(p.buffer);
    const pad = (4 - (b.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: off, byteLength: b.length });
    chunks.push(b, Buffer.alloc(pad));
    off += b.length + pad;
  }
  const bin = Buffer.concat(chunks);
  const nodes = [
    { name: "Body", mesh: 0, children: ownCamera ? [1, 2] : [1] },
    { name: "Head", translation: [0, 1.5, 0] },
  ];
  if (ownCamera) nodes.push({ name: "3P-BACK", camera: 0, translation: [0, 2, -4], rotation: [0, 1, 0, 0] });
  const json = {
    asset: { version: "2.0", generator: "polio viewer test" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    meshes: [{ name: "Body", primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    ...(ownCamera ? { cameras: [{ name: "3P-BACK", type: "perspective", perspective: { yfov: 0.9, znear: 0.05, aspectRatio: 1.5 } }] } : {}),
    buffers: [{ byteLength: bin.length }],
    bufferViews: views,
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-0.3, 0, -0.15], max: [0.3, 1.8, 0.15] },
      { bufferView: 1, componentType: 5123, count: idx.length, type: "SCALAR" },
      { bufferView: 2, componentType: 5126, count: frames, type: "SCALAR", min: [0], max: [2] },
      { bufferView: 3, componentType: 5126, count: frames, type: "VEC3" },
    ],
    animations: [{ name: "walk", channels: [{ sampler: 0, target: { node: 0, path: "translation" } }], samplers: [{ input: 2, output: 3, interpolation: "LINEAR" }] }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, js, bh, bin]);
}
