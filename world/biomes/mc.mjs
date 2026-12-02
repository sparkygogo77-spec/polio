/**
 * 🌳 BIOMES: a small reader for real Minecraft worlds (no new deps): region files (.mca), NBT, and a chunk's blocks and
 * biomes from the modern section format (`sections[].block_states` / `biomes`, palettes + packed longs).
 * Long arrays are kept as raw big-endian bytes (`{ longs: Buffer }`) and read by `packed()` without BigInt.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/** Parse one NBT payload (uncompressed, big-endian). Returns the root compound's value. */
export function readNbt(buf) {
  let o = 0;
  const u8 = () => buf[o++];
  const i16 = () => { const v = buf.readInt16BE(o); o += 2; return v; };
  const i32 = () => { const v = buf.readInt32BE(o); o += 4; return v; };
  const str = () => { const n = buf.readUInt16BE(o); o += 2; const s = buf.toString("utf8", o, o + n); o += n; return s; };
  const payload = (t) => {
    switch (t) {
      case 1: { const v = buf.readInt8(o); o += 1; return v; }
      case 2: return i16();
      case 3: return i32();
      case 4: { const hi = buf.readInt32BE(o), lo = buf.readUInt32BE(o + 4); o += 8; return hi * 4294967296 + lo; }
      case 5: { const v = buf.readFloatBE(o); o += 4; return v; }
      case 6: { const v = buf.readDoubleBE(o); o += 8; return v; }
      case 7: { const n = i32(); const v = buf.subarray(o, o + n); o += n; return { bytes: v }; }
      case 8: return str();
      case 9: { const et = u8(), n = i32(); const a = []; for (let i = 0; i < n; i++) a.push(payload(et)); return a; }
      case 10: { const c = {}; for (;;) { const tt = u8(); if (tt === 0) break; const name = str(); c[name] = payload(tt); } return c; }
      case 11: { const n = i32(); const a = new Int32Array(n); for (let i = 0; i < n; i++) a[i] = i32(); return a; }
      case 12: { const n = i32(); const v = buf.subarray(o, o + n * 8); o += n * 8; return { longs: v }; }
      default: throw new Error(`nbt tag ${t} at ${o}`);
    }
  };
  const t = u8();
  if (t !== 10) throw new Error("nbt root is not a compound");
  str();
  return payload(10);
}

/** The n-th value of `bits` bits from a packed long array (values never span two longs; 1.16+). */
export function packed(longs, bits, n) {
  const per = Math.floor(64 / bits), li = Math.floor(n / per), off = (n % per) * bits;
  const base = li * 8;
  /* the long is big-endian: lo word at +4, hi word at +0 */
  const lo = longs.readUInt32BE(base + 4), hi = longs.readUInt32BE(base);
  const mask = bits >= 32 ? 0xffffffff : (1 << bits) - 1;
  if (off >= 32) return (hi >>> (off - 32)) & mask;
  if (off + bits <= 32) return (lo >>> off) & mask;
  const low = lo >>> off, high = hi & ((1 << (off + bits - 32)) - 1);
  return (low | (high << (32 - off))) >>> 0 & mask;
}

/** One region file: read chunk (local cx, cz 0..31) as NBT, or null when not generated. */
export class Region {
  constructor(file) { this.file = file; this.buf = fs.readFileSync(file); }
  chunk(lx, lz) {
    const i = 4 * ((lx & 31) + (lz & 31) * 32), b = this.buf;
    if (b.length < 8192) return null;
    const off = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
    if (!off) return null;
    const at = off * 4096, len = b.readUInt32BE(at), kind = b[at + 4], data = b.subarray(at + 5, at + 4 + len);
    let raw;
    if (kind === 2) raw = zlib.inflateSync(data);
    else if (kind === 1) raw = zlib.gunzipSync(data);
    else if (kind === 3) raw = data;
    else throw new Error(`chunk compression ${kind} (lz4/custom) not supported`);
    return readNbt(raw);
  }
}

/** A world's overworld region folder, with chunks cached by region. */
export class World {
  constructor(dir) { this.dir = path.join(dir, "region"); this.regions = new Map(); this.cache = new Map(); }
  region(rx, rz) {
    const k = `${rx},${rz}`;
    if (!this.regions.has(k)) { const f = path.join(this.dir, `r.${rx}.${rz}.mca`); this.regions.set(k, fs.existsSync(f) ? new Region(f) : null); }
    return this.regions.get(k);
  }
  /** Decoded chunk (cx, cz world chunk coords): { sections: Map<sy, {pal, idx(x,y,z)}>, biome(x,y,z) } or null. */
  chunk(cx, cz) {
    const k = `${cx},${cz}`;
    if (this.cache.has(k)) return this.cache.get(k);
    const r = this.region(Math.floor(cx / 32), Math.floor(cz / 32));
    const nbt = r ? r.chunk(((cx % 32) + 32) % 32, ((cz % 32) + 32) % 32) : null;
    const c = nbt ? decodeChunk(nbt) : null;
    if (this.cache.size > 4000) this.cache.clear();
    this.cache.set(k, c);
    return c;
  }
  /** Block name at world x, y, z ("minecraft:air" when absent). */
  block(x, y, z) {
    const c = this.chunk(Math.floor(x / 16), Math.floor(z / 16));
    return c ? c.block(((x % 16) + 16) % 16, y, ((z % 16) + 16) % 16) : null;
  }
  biome(x, y, z) {
    const c = this.chunk(Math.floor(x / 16), Math.floor(z / 16));
    return c ? c.biome(((x % 16) + 16) % 16, y, ((z % 16) + 16) % 16) : null;
  }
}

/** Blocks and biomes of one chunk NBT (modern format). Block names keep a few properties that matter for looks. */
export function decodeChunk(nbt) {
  const root = nbt.Level ?? nbt;
  const status = root.Status ?? root.status ?? "";
  const secs = new Map();
  for (const s of root.sections ?? root.Sections ?? []) {
    const sy = s.Y;
    const bs = s.block_states, bi = s.biomes;
    const sec = { pal: ["minecraft:air"], bits: 0, longs: null, bpal: ["minecraft:plains"], bbits: 0, blongs: null };
    if (bs && bs.palette) {
      sec.pal = bs.palette.map((p) => p.Name + (p.Properties && (p.Properties.half === "upper" || p.Properties.type === "top") ? "|top" : ""));
      if (bs.data && sec.pal.length > 1) { sec.longs = bs.data.longs; sec.bits = Math.max(4, Math.ceil(Math.log2(sec.pal.length))); }
    }
    if (bi && bi.palette) {
      sec.bpal = bi.palette;
      if (bi.data && sec.bpal.length > 1) { sec.blongs = bi.data.longs; sec.bbits = Math.ceil(Math.log2(sec.bpal.length)); }
    }
    secs.set(sy, sec);
  }
  return {
    status,
    block(x, y, z) {
      const s = secs.get(Math.floor(y / 16));
      if (!s) return "minecraft:air";
      if (!s.longs) return s.pal[0];
      const ly = ((y % 16) + 16) % 16;
      return s.pal[packed(s.longs, s.bits, (ly * 16 + z) * 16 + x)] ?? "minecraft:air";
    },
    biome(x, y, z) {
      const s = secs.get(Math.floor(y / 16));
      if (!s) return null;
      if (!s.blongs) return s.bpal[0];
      const ly = ((y % 16) + 16) % 16;
      return s.bpal[packed(s.blongs, s.bbits, ((ly >> 2) * 4 + (z >> 2)) * 4 + (x >> 2))];
    },
    /** The top non-air y in a column (from the section list), or null. */
    top(x, z, skip = AIRISH) {
      const ys = [...secs.keys()].sort((a, b) => b - a);
      for (const sy of ys) { for (let ly = 15; ly >= 0; ly--) { const y = sy * 16 + ly; if (!skip.has(this.block(x, y, z).split("|")[0])) return y; } }
      return null;
    },
  };
}

export const AIRISH = new Set(["minecraft:air", "minecraft:cave_air", "minecraft:void_air"]);
