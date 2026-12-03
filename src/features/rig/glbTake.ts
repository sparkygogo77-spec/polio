/**
 * 🦴 RIGBENCH: a new take is the model's own .glb with one more clip written into it. Nothing else in the file is
 * touched (its meshes, pictures, materials and older clips stay byte for byte), and the result is always a new file.
 * No imports, so tests run it in Node (tests/rigbench.mjs).
 */

type Json = Record<string, unknown> & {
  nodes?: { name?: string }[];
  skins?: { joints: number[] }[];
  animations?: { name?: string; channels: unknown[]; samplers: unknown[] }[];
  accessors?: Record<string, unknown>[];
  bufferViews?: Record<string, unknown>[];
  buffers?: { byteLength: number; uri?: string }[];
};
export type GlbTrack = { node: number; path: "rotation" | "translation"; times: Float32Array; values: Float32Array };

const MAGIC = 0x46546c67, JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;

/** A .glb's two parts: what it says (json) and its numbers (bin). */
export function readGlb(buf: ArrayBuffer): { json: Json; bin: Uint8Array } {
  const dv = new DataView(buf);
  if (buf.byteLength < 20 || dv.getUint32(0, true) !== MAGIC) throw new Error("not a .glb file");
  let at = 12, json: Json | null = null, bin = new Uint8Array(0);
  while (at + 8 <= buf.byteLength) {
    const len = dv.getUint32(at, true), kind = dv.getUint32(at + 4, true);
    const body = new Uint8Array(buf, at + 8, len);
    if (kind === JSON_CHUNK) json = JSON.parse(new TextDecoder().decode(body)) as Json;
    else if (kind === BIN_CHUNK && !bin.length) bin = body;
    at += 8 + len + ((4 - (len % 4)) % 4);
  }
  if (!json) throw new Error("this .glb has no scene in it");
  return { json, bin };
}

export function writeGlb(json: Json, bin: Uint8Array): ArrayBuffer {
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jl = text.length + ((4 - (text.length % 4)) % 4), bl = bin.length + ((4 - (bin.length % 4)) % 4);
  const out = new ArrayBuffer(12 + 8 + jl + (bl ? 8 + bl : 0));
  const dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, MAGIC, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, JSON_CHUNK, true);
  u8.fill(0x20, 20, 20 + jl); u8.set(text, 20);
  if (bl) { dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, BIN_CHUNK, true); u8.set(bin, 28 + jl); }
  return out;
}

/** The name three gives a node (spaces become _, and [ ] . : / go): bones are matched to the file's nodes by it. */
export const threeName = (name: string) => name.replace(/\s/g, "_").replace(/[\[\]\.:\/]/g, "");

/**
 * Which node of the file each bone is, by name. three numbers a second node of the same name "name_1", "name_2":
 * those are matched in the file's own order. -1 for a bone the file does not have.
 */
export function nodesFor(json: Json, boneNames: string[]): number[] {
  const byName = new Map<string, number[]>();
  /* Joints first: when a bone and a mesh share a name, the bone is the one meant. */
  const joints = new Set((json.skins ?? []).flatMap((s) => s.joints));
  (json.nodes ?? []).forEach((n, i) => { const k = threeName(n.name ?? ""); byName.set(k, [...(byName.get(k) ?? []), i]); });
  for (const list of byName.values()) list.sort((a, b) => Number(joints.has(b)) - Number(joints.has(a)) || a - b);
  return boneNames.map((name) => {
    const exact = byName.get(name);
    if (exact?.length) return exact[0]!;
    const m = /^(.*)_(\d+)$/.exec(name);
    return m ? byName.get(m[1]!)?.[Number(m[2])] ?? -1 : -1;
  });
}

/** A name no clip in the file has yet: "Pose", then "Pose 2", "Pose 3". */
export function freeClipName(json: Json, want: string): string {
  const have = new Set((json.animations ?? []).map((a) => a.name));
  if (!have.has(want)) return want;
  for (let n = 2; ; n++) if (!have.has(`${want} ${n}`)) return `${want} ${n}`;
}

/** The .glb again with one more clip in it. Tracks whose node is -1 are left out; the count written comes back. */
export function addClip(buf: ArrayBuffer, name: string, tracks: GlbTrack[]): { glb: ArrayBuffer; name: string; written: number } {
  const { json, bin } = readGlb(buf);
  const use = tracks.filter((t) => t.node >= 0 && t.times.length);
  if (!use.length) throw new Error("nothing moves in this clip yet: pose a bone and add a key first");
  if (json.buffers?.[0]?.uri) throw new Error("this .glb keeps its numbers in another file");
  json.accessors ??= []; json.bufferViews ??= []; json.animations ??= []; json.buffers ??= [];
  const parts: Uint8Array[] = [bin];
  let size = bin.length;
  const pad = () => { const p = (4 - (size % 4)) % 4; if (p) { parts.push(new Uint8Array(p)); size += p; } };
  const accessor = (a: Float32Array, type: "SCALAR" | "VEC3" | "VEC4", minmax: boolean) => {
    pad();
    json.bufferViews!.push({ buffer: 0, byteOffset: size, byteLength: a.byteLength });
    parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice());
    size += a.byteLength;
    const per = type === "SCALAR" ? 1 : type === "VEC3" ? 3 : 4;
    json.accessors!.push({ bufferView: json.bufferViews!.length - 1, componentType: 5126, count: a.length / per, type, ...(minmax ? { min: [Math.min(...a)], max: [Math.max(...a)] } : {}) });
    return json.accessors!.length - 1;
  };
  const inputs = new Map<Float32Array, number>();
  const samplers: unknown[] = [], channels: unknown[] = [];
  for (const t of use) {
    if (!inputs.has(t.times)) inputs.set(t.times, accessor(t.times, "SCALAR", true));
    samplers.push({ input: inputs.get(t.times), output: accessor(t.values, t.path === "rotation" ? "VEC4" : "VEC3", false), interpolation: "LINEAR" });
    channels.push({ sampler: samplers.length - 1, target: { node: t.node, path: t.path } });
  }
  pad();
  const clip = freeClipName(json, name);
  json.animations.push({ name: clip, channels, samplers });
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  if (json.buffers[0]) json.buffers[0].byteLength = size; else json.buffers.push({ byteLength: size });
  return { glb: writeGlb(json, all), name: clip, written: use.length };
}

/**
 * The .glb again with some nodes resized for good (J: "I should be able to resize any part of a model here once im
 * done"): each node's own scale is written; nothing else changes. A node kept as one matrix is left alone and counted.
 */
export function setScales(buf: ArrayBuffer, sizes: { node: number; scale: [number, number, number] }[]): { glb: ArrayBuffer; written: number; skipped: number } {
  const { json, bin } = readGlb(buf);
  let written = 0, skipped = 0;
  for (const s of sizes) {
    const n = (json.nodes as (Record<string, unknown> | undefined)[] | undefined)?.[s.node];
    if (!n || n.matrix) { skipped++; continue; }
    n.scale = s.scale.map((v) => Math.round(v * 1e6) / 1e6);
    written++;
  }
  return { glb: writeGlb(json, bin), written, skipped };
}

/** The file name of take number `n` of a model: "kraken.glb" gives "kraken.rig-01.glb" (a take of a take keeps one tag). */
export function takeName(file: string, n: number): string {
  const base = file.replace(/\.(glb|gltf|blend)$/i, "").replace(/\.rig-\d+$/i, "");
  return `${base}.rig-${String(n).padStart(2, "0")}.glb`;
}
