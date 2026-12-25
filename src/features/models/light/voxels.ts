/**
 * 💎 LIGHTLAB: the block world as a 3D picture for the light's rays: one number a block (which colour, which glow), over
 * 128 × 64 × 128 blocks round what is looked at. Built a few rows a frame into a spare copy and swapped when it is whole,
 * so walking never stops for it. The blocks of the workshop (lamps, lava, the new blocks) are laid over it.
 */
import * as THREE from "three";
import type { World } from "@/features/world/world";
import { CHUNK, COLOURS, treesOf, type Ground } from "@/features/creatures/terrain";
import { colourOf } from "@/features/creatures/place";

export const VW = 128, VH = 64, VD = 128;
export type Stuff = { colour: [number, number, number]; glow?: [number, number, number]; rough?: number; leaf?: boolean; tile?: number; /** how much of it glows (0 to 1) */ cover?: number };
/** Blocks that give light by themselves: how strong, and their colour. */
const LIT: [RegExp, [number, number, number]][] = [
  [/lava/, [9, 3.1, 0.55]], [/magma/, [2.2, 0.7, 0.16]], [/sea_lantern|beacon/, [3.2, 4.2, 4.4]], [/glowstone|shroomlight/, [5.2, 3.3, 1.5]], [/ochre_froglight/, [5, 3.9, 1.8]], [/verdant_froglight/, [3, 4.6, 2.6]], [/pearlescent_froglight/, [4.6, 3.2, 4.3]], [/torch|lantern|campfire/, [4.5, 2.6, 1]],
];
const UNDER: Record<string, string> = { sand: "#c4b47a", gravel: "#6f6a66", clay: "#878f9c", grass: "#7a5636", dirt: "#6b4a2e", stone: "#6c6c6c" };
const lin = (hex: string): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

export class Voxels {
  readonly vox: THREE.Data3DTexture;
  readonly brick: THREE.Data3DTexture;
  readonly pal: THREE.DataTexture;
  /** the corner of the box, in blocks */
  readonly min = new THREE.Vector3(-64, -24, -64);
  readonly dim = new THREE.Vector3(VW, VH, VD);
  private now = new Uint8Array(VW * VH * VD);
  private next = new Uint8Array(VW * VH * VD);
  private bricks = new Uint8Array((VW / 4) * (VH / 4) * (VD / 4));
  private palData = new Float32Array(256 * 3 * 4);
  private ids = new Map<string, number>();
  private job: { x0: number; y0: number; z0: number; row: number; world: World } | null = null;
  private world: World | null = null;
  /** blocks of the same world were set or taken away since the last copy was started */
  private dirty = false;
  built = 0;
  /** blocks laid over the world: "x,y,z" → their stuff's number (0: a hole) */
  private extra = new Map<string, number>();

  constructor() {
    const tex = (d: Uint8Array, w: number, h: number, z: number) => { const t = new THREE.Data3DTexture(d, w, h, z); t.format = THREE.RedIntegerFormat; t.type = THREE.UnsignedByteType; t.internalFormat = "R8UI"; t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    this.vox = tex(this.now, VW, VH, VD); this.brick = tex(this.bricks, VW / 4, VH / 4, VD / 4);
    this.pal = new THREE.DataTexture(this.palData, 256, 3, THREE.RGBAFormat, THREE.FloatType); this.pal.needsUpdate = true;
  }
  /** The number of a kind of block (made the first time it is asked for). */
  idOf(key: string, make: () => Stuff): number {
    const was = this.ids.get(key); if (was) return was;
    const id = Math.min(255, this.ids.size + 1), s = make(), d = this.palData;
    this.ids.set(key, id);
    d.set([...s.colour, s.leaf ? 1 : 0], id * 4); d.set([...(s.glow ?? [0, 0, 0]), s.rough ?? 1], (256 + id) * 4); d.set([s.tile ?? -1, s.cover ?? 1, 0, 0], (512 + id) * 4);
    this.pal.needsUpdate = true;
    return id;
  }
  private named(name: string): number {
    const n = name.replace(/^minecraft:/, "").split("|")[0]!;
    return this.idOf(n, () => ({ colour: lin(COLOURS[n as keyof typeof COLOURS] ?? colourOf(name)), glow: LIT.find(([r]) => r.test(n))?.[1], leaf: /leaves/.test(n) }));
  }
  private at(x: number, y: number, z: number) { return x + VW * (y + VH * z); }

  /** The workshop's own blocks, all of them, anew. */
  lay(blocks: readonly { x: number; y: number; z: number; id: number }[]) {
    const old = this.extra; this.extra = new Map(blocks.map((b) => [`${b.x},${b.y},${b.z}`, b.id]));
    for (const k of old.keys()) if (!this.extra.has(k)) { const [x, y, z] = k.split(",").map(Number) as [number, number, number]; this.set(x, y, z, this.worldId(x, y, z)); }
    for (const [k, id] of this.extra) { const [x, y, z] = k.split(",").map(Number) as [number, number, number]; this.set(x, y, z, id); }
    this.upload();
  }
  private worldId(x: number, y: number, z: number): number { const w = this.world; return w && w.solid(x + 0.5, y + 0.5, z + 0.5) ? this.named(w.blockAt(x + 0.5, y + 0.5, z + 0.5)) : 0; }
  private set(x: number, y: number, z: number, id: number) { const i = x - this.min.x, j = y - this.min.y, k = z - this.min.z; if (i >= 0 && j >= 0 && k >= 0 && i < VW && j < VH && k < VD) this.now[this.at(i, j, k)] = id; }

  /** The world's own blocks changed while the World object stayed the same (a house wall set or razed): copy it anew. */
  invalidate() { this.dirty = true; }

  /** Each frame: the box follows what is looked at (a jump of 24 blocks, a new world or changed blocks start a new copy). True: it changed. */
  follow(world: World | null, p: THREE.Vector3): boolean {
    if (!world || !Number.isFinite(p.x + p.y + p.z)) return false;
    const x0 = Math.round((p.x - VW / 2) / 8) * 8, y0 = Math.round((p.y - VH * 0.42) / 8) * 8, z0 = Math.round((p.z - VD / 2) / 8) * 8;
    const from = this.job ? this.job : { x0: this.min.x, y0: this.min.y, z0: this.min.z };
    const far = Math.abs(x0 - from.x0) >= 24 || Math.abs(z0 - from.z0) >= 24 || Math.abs(y0 - from.y0) >= 16;
    /* a change during a copy waits for that copy to end, so blocks set one after another never keep it from ending */
    if (world !== (this.job?.world ?? this.world) || far || (this.dirty && !this.job)) { this.dirty = false; this.job = { x0, y0, z0, row: 0, world }; this.next.fill(0); }
    const j = this.job; if (!j) return false;
    /* the first one at once (there is nothing to show till then), later ones 3 ms a frame */
    const until = performance.now() + (this.built ? 3 : 250);
    while (j.row < VD && performance.now() < until) this.row(j, j.row++);
    if (j.row < VD) return false;
    if (j.world.kind !== "place") this.trees(j);
    this.min.set(j.x0, j.y0, j.z0); this.world = j.world;
    const t = this.now; this.now = this.next; this.next = t;
    (this.vox.image as { data: Uint8Array }).data = this.now;
    for (const [k, id] of this.extra) { const [x, y, z] = k.split(",").map(Number) as [number, number, number]; this.set(x, y, z, id); }
    this.job = null; this.built++; this.upload();
    return true;
  }
  private row(j: NonNullable<Voxels["job"]>, k: number) {
    const w = j.world, z = j.z0 + k + 0.5;
    for (let i = 0; i < VW; i++) {
      const x = j.x0 + i + 0.5;
      if (w.kind === "place") {
        const b = w.bounds; if (b && (x < b.minX || x >= b.maxX || z < b.minZ || z >= b.maxZ)) continue;
        for (let y = 0; y < VH; y++) { const yy = j.y0 + y + 0.5; if (b && (yy < b.minY || yy >= b.maxY)) continue; const f = w.fillAt(x, yy, z); if (f !== "air" && f !== "water") { const n = w.blockAt(x, yy, z); if (f === "solid" || /leaves|lava|lantern|torch|froglight/.test(n)) this.next[this.at(i, y, k)] = this.named(n); } }
        continue;
      }
      const h = w.heightAt(x, z); if (!Number.isFinite(h)) continue;
      const top = Math.min(VH, h - j.y0); if (top <= 0) continue;
      const name = w.blockAt(x, h - 0.5, z), id = this.named(name), under = this.idOf(`${name}_under`, () => ({ colour: lin(UNDER[name] ?? "#6c6c6c") }));
      for (let y = Math.max(0, top - 14); y < top; y++) this.next[this.at(i, y, k)] = y === h - j.y0 - 1 ? id : under;
    }
  }
  private trees(j: NonNullable<Voxels["job"]>) {
    const w = j.world, put = (x: number, y: number, z: number, id: number) => { const a = x - j.x0, b = y - j.y0, c = z - j.z0; if (a >= 0 && b >= 0 && c >= 0 && a < VW && b < VH && c < VD) this.next[this.at(a, b, c)] = id; };
    for (let cx = Math.floor(j.x0 / CHUNK); cx <= Math.floor((j.x0 + VW) / CHUNK); cx++) for (let cz = Math.floor(j.z0 / CHUNK); cz <= Math.floor((j.z0 + VD) / CHUNK); cz++)
      for (const t of treesOf(w.kind as Ground, cx, cz, w.seed)) {
        const log = this.idOf(`${t.kind}_log`, () => ({ colour: lin(t.kind === "oak" ? "#6b5233" : "#d9d5c9") })), leaf = this.idOf(`${t.kind}_leaves`, () => ({ colour: lin(t.kind === "oak" ? "#4c8a2a" : "#6c9c45"), leaf: true }));
        for (const [x, y, z] of t.leaves) put(x, y, z, leaf);
        for (const [x, y, z] of t.logs) put(x, y, z, log);
      }
  }
  private upload() {
    this.bricks.fill(0);
    const W = VW / 4, H = VH / 4, n = this.now;
    for (let z = 0, i = 0; z < VD; z++) for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++, i++) if (n[i]) this.bricks[(x >> 2) + W * ((y >> 2) + H * (z >> 2))] = 1;
    this.vox.needsUpdate = true; this.brick.needsUpdate = true;
  }
  /** Every block that gives light in the box: where, how big, its light. The nearest 64 to `p`. */
  lamps(p: THREE.Vector3): { at: THREE.Vector3; glow: [number, number, number] }[] {
    const out: { at: THREE.Vector3; glow: [number, number, number] }[] = [], lit = new Set<number>();
    for (const id of this.ids.values()) if (this.palData[(256 + id) * 4]! + this.palData[(256 + id) * 4 + 1]! + this.palData[(256 + id) * 4 + 2]! > 0.05) lit.add(id);
    if (!lit.size) return out;
    const n = this.now;
    for (let z = 0, i = 0; z < VD; z++) for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++, i++) if (n[i] && lit.has(n[i]!)) {
      /* buried on all sides: nobody sees it */
      if (y < VH - 1 && n[i + VW] && x && n[i - 1] && x < VW - 1 && n[i + 1] && z && n[i - VW * VH] && z < VD - 1 && n[i + VW * VH]) continue;
      const g = (256 + n[i]!) * 4, k = this.palData[(512 + n[i]!) * 4 + 1]!; out.push({ at: new THREE.Vector3(this.min.x + x + 0.5, this.min.y + y + 0.5, this.min.z + z + 0.5), glow: [this.palData[g]! * k, this.palData[g + 1]! * k, this.palData[g + 2]! * k] });
    }
    return out.sort((a, b) => a.at.distanceToSquared(p) - b.at.distanceToSquared(p)).slice(0, 64);
  }
  /** Does this way out of a spot stay clear of blocks (the sun on the hand)? Steps of a third of a block, leaves half. */
  clear(p: THREE.Vector3, d: THREE.Vector3, len = 70): number {
    let k = 1;
    for (let t = 0.3; t < len; t += 0.33) {
      const x = Math.floor(p.x + d.x * t - this.min.x), y = Math.floor(p.y + d.y * t - this.min.y), z = Math.floor(p.z + d.z * t - this.min.z);
      if (x < 0 || y < 0 || z < 0 || x >= VW || y >= VH || z >= VD) break;
      const id = this.now[this.at(x, y, z)]!; if (!id) continue;
      if (this.palData[id * 4 + 3]! > 0.5) { k *= 0.8; if (k < 0.1) return 0; } else return 0;
    }
    return k;
  }
  dispose() { this.vox.dispose(); this.brick.dispose(); this.pal.dispose(); }
}
