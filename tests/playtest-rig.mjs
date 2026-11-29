/**
 * 🎮 PLAYTEST: a tiny web take for the checks (tests/playtest-aim.mjs), as a .glb made here, laid out like the round-5
 * takes (a Body with a Head, a …_strand that is scaled 0 when no line is out, a …_anchor_pad that pops up where the web
 * sticks). Two webs in 2 s:
 *   1st at 0.50 s: the head looks ahead (+Z), anchor dead ahead 10 blocks at eye height  → 0° off the crosshair;
 *   2nd at 1.50 s: the head turns 90° to +X in the 0.20 s before (450°/s), anchor 20° above the crosshair, 10 ahead.
 */
export const RIG_EYE = 1.62;
export const SHOT2_OFF = 20;
export const SHOT2_TURN = 450;

export function webTakeGlb() {
  const box = (s) => [-s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s, -s, -s, s, s, -s, s, s, s, s, -s, s, s];
  const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  const fps = 24, end = 2;
  const times = Array.from({ length: end * fps + 1 }, (_, i) => i / fps);
  /* Head: yaw 0 until 1.30 s, then turning to 90° by 1.50 s (a quaternion about +Y). */
  const yaw = (t) => (t <= 1.3 ? 0 : t >= 1.5 ? Math.PI / 2 : ((t - 1.3) / 0.2) * (Math.PI / 2));
  const headRot = times.flatMap((t) => [0, Math.sin(yaw(t) / 2), 0, Math.cos(yaw(t) / 2)]);
  /* The line is out 0.50-1.00 and 1.50-2.00 (step keys). */
  const stepTimes = [0, 0.5, 1.0, 1.5];
  const strandScale = [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1];
  /* The pad: hidden until 0.55, at the 1st anchor; hidden 1.00-1.55; at the 2nd anchor from 1.55. */
  const padTimes = [0, 0.55, 1.0, 1.55];
  const padScale = [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1];
  const a2 = [10, RIG_EYE + 10 * Math.tan((SHOT2_OFF * Math.PI) / 180), 0];
  const padMove = [0, RIG_EYE, 10, 0, RIG_EYE, 10, 0, RIG_EYE, 10, ...a2];
  const body = [-0.3, 0, -0.15, 0.3, 0, -0.15, 0.3, 1.4, -0.15, -0.3, 1.4, -0.15, -0.3, 0, 0.15, 0.3, 0, 0.15, 0.3, 1.4, 0.15, -0.3, 1.4, 0.15];
  const parts = [
    [new Float32Array(body), "VEC3", 5126, 34962],
    [new Float32Array(box(0.15)), "VEC3", 5126, 34962],
    [new Uint16Array(idx), "SCALAR", 5123, 34963],
    [new Float32Array(times), "SCALAR", 5126],
    [new Float32Array(headRot), "VEC4", 5126],
    [new Float32Array(stepTimes), "SCALAR", 5126],
    [new Float32Array(strandScale), "VEC3", 5126],
    [new Float32Array(padTimes), "SCALAR", 5126],
    [new Float32Array(padScale), "VEC3", 5126],
    [new Float32Array(padMove), "VEC3", 5126],
  ];
  const views = [], accessors = [], chunks = [];
  let off = 0;
  const width = { SCALAR: 1, VEC3: 3, VEC4: 4 };
  parts.forEach(([arr, type, comp, target], i) => {
    const b = Buffer.from(arr.buffer);
    const pad = (4 - (b.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) });
    chunks.push(b, Buffer.alloc(pad));
    off += b.length + pad;
    const a = { bufferView: i, componentType: comp, count: arr.length / width[type], type };
    if (type === "VEC3" && target === 34962) {
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < arr.length; k++) { mn[k % 3] = Math.min(mn[k % 3], arr[k]); mx[k % 3] = Math.max(mx[k % 3], arr[k]); }
      Object.assign(a, { min: mn, max: mx });
    }
    if (type === "SCALAR" && comp === 5126) Object.assign(a, { min: [Math.min(...arr)], max: [Math.max(...arr)] });
    accessors.push(a);
  });
  const bin = Buffer.concat(chunks);
  const json = {
    asset: { version: "2.0", generator: "polio playtest test" },
    scene: 0,
    scenes: [{ nodes: [0, 2, 3] }],
    nodes: [
      { name: "T_player", mesh: 0, children: [1] },
      { name: "T_head", translation: [0, 1.5, 0] },
      { name: "T_strand", mesh: 1, translation: [0.3, 1.5, 0.4], scale: [0, 0, 0] },
      { name: "T_anchor_pad", mesh: 1, translation: [0, RIG_EYE, 10], scale: [0, 0, 0] },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 2 }] }, { primitives: [{ attributes: { POSITION: 1 }, indices: 2 }] }],
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: bin.length }],
    animations: [{
      name: "take",
      samplers: [
        { input: 3, output: 4, interpolation: "LINEAR" },
        { input: 5, output: 6, interpolation: "STEP" },
        { input: 7, output: 8, interpolation: "STEP" },
        { input: 7, output: 9, interpolation: "STEP" },
      ],
      channels: [
        { sampler: 0, target: { node: 1, path: "rotation" } },
        { sampler: 1, target: { node: 2, path: "scale" } },
        { sampler: 2, target: { node: 3, path: "scale" } },
        { sampler: 3, target: { node: 3, path: "translation" } },
      ],
    }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const total = 12 + 8 + js.length + 8 + bin.length;
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, js, bh, bin]);
}
