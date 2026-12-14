/** 💎 LIGHTLAB: the new blocks' pictures: for the rays (so a polished block shows its neighbour's own dots), and as materials. */
import * as THREE from "three";
import { KIT, LAVA_FRAMES, SIDE, kitBlock, leanOf, pixelsOf, type Pixels } from "./kit/kit";

let array: THREE.DataArrayTexture | null = null;
const at = new Map<string, number>();
/** Every take's picture, one layer each: colour as light, alpha how much it glows there. */
export function tileArray(): THREE.DataArrayTexture {
  if (array) return array;
  const all = KIT.flatMap((b) => b.takes.map((t) => [b.id, t.id] as const)), data = new Uint8Array(SIDE * SIDE * 4 * all.length), c = new THREE.Color();
  all.forEach(([b, t], i) => {
    at.set(`${b}/${t}`, i); const p = pixelsOf(b, t), k = SIDE / p.n;
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      /* the rays count up from the block's foot, pictures down from its top */
      const s = Math.floor((SIDE - 1 - y) / k) * p.n + Math.floor(x / k), o = (i * SIDE * SIDE + y * SIDE + x) * 4;
      c.setRGB(p.colour[s * 3]!, p.colour[s * 3 + 1]!, p.colour[s * 3 + 2]!, THREE.SRGBColorSpace);
      data.set([c.r, c.g, c.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), o); data[o + 3] = Math.round(p.glow[s]! * 255);
    }
  });
  array = new THREE.DataArrayTexture(data, SIDE, SIDE, all.length); array.format = THREE.RGBAFormat; array.magFilter = THREE.NearestFilter; array.minFilter = THREE.LinearMipmapLinearFilter; array.generateMipmaps = true; array.wrapS = array.wrapT = THREE.RepeatWrapping; array.needsUpdate = true;
  return array;
}
export const tileOf = (block: string, take: string) => { tileArray(); return at.get(`${block}/${take}`) ?? -1; };
/** The whole picture's own colour as light (what a far ray sees), and how much of it glows. */
export function meanOf(p: Pixels): { colour: [number, number, number]; glow: number } {
  const c = new THREE.Color(), s = [0, 0, 0]; let g = 0;
  for (let i = 0; i < p.n * p.n; i++) { c.setRGB(p.colour[i * 3]!, p.colour[i * 3 + 1]!, p.colour[i * 3 + 2]!, THREE.SRGBColorSpace); s[0]! += c.r; s[1]! += c.g; s[2]! += c.b; g += p.glow[i]!; }
  const k = 1 / (p.n * p.n); return { colour: [s[0]! * k, s[1]! * k, s[2]! * k], glow: g * k };
}

type Maps = { map: Uint8Array<ArrayBuffer>; bumps: Uint8Array<ArrayBuffer>; stuff: Uint8Array<ArrayBuffer>; glow: Uint8Array<ArrayBuffer>; n: number };
const b8 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** The four pictures three.js wants, from the dots (rows from the foot up). The bumps' alpha is the height. */
function mapsOf(p: Pixels, deep: number): Maps {
  const n = p.n, lean = leanOf(p, deep), m = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4), s = new Uint8Array(n * n * 4), g = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (n - 1 - y) * n + x, o = (y * n + x) * 4, e = p.glow[i]!;
    m.set([b8(p.colour[i * 3]!), b8(p.colour[i * 3 + 1]!), b8(p.colour[i * 3 + 2]!), 255], o); b.set([b8(lean[i * 3]! * 0.5 + 0.5), b8(lean[i * 3 + 1]! * 0.5 + 0.5), b8(lean[i * 3 + 2]! * 0.5 + 0.5), b8(p.height[i]!)], o);
    s.set([255, b8(p.rough[i]!), b8(p.metal[i]!), 255], o); g.set([b8(p.colour[i * 3]! * Math.sqrt(e)), b8(p.colour[i * 3 + 1]! * Math.sqrt(e)), b8(p.colour[i * 3 + 2]! * Math.sqrt(e)), 255], o);
  }
  return { map: m, bumps: b, stuff: s, glow: g, n };
}
const pic = (d: Uint8Array<ArrayBuffer>, n: number, colour: boolean) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
const mats = new Map<string, THREE.MeshStandardMaterial>(), frames = new Map<string, Maps[]>();
/** A block's material (made once; lava's pictures change by themselves, `moveLava`). Its name starts "lab_": its heights are walked. */
export function blockMat(block: string, take: string): THREE.MeshStandardMaterial {
  const key = `${block}/${take}`, was = mats.get(key); if (was) return was;
  const b = kitBlock(block), deep = b?.deep ?? kitBlock("quartz_pillar")!.deep, a = mapsOf(pixelsOf(block, take), deep), lit = (b?.glow && pixelsOf(block, take).glow.some((v) => v > 0)) || false;
  const m = new THREE.MeshStandardMaterial({ map: pic(a.map, a.n, true), normalMap: pic(a.bumps, a.n, false), roughnessMap: pic(a.stuff, a.n, false), roughness: 1, metalness: 1 });
  m.metalnessMap = m.roughnessMap; m.name = `lab_${block}_${take}`; m.userData.labDeep = deep;
  if (lit && b?.glow) { m.emissiveMap = pic(a.glow, a.n, true); m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = block === "lava_still" ? 2.3 : 1.9; }
  mats.set(key, m); return m;
}
let step = -1;
/** Lava flows: the next picture ten times a second. True: it changed. */
export function moveLava(now: number): boolean {
  const f = Math.floor(now / 110) % LAVA_FRAMES; if (f === step) return false; step = f; let any = false;
  for (const [key, m] of mats) {
    if (!key.startsWith("lava_still/")) continue;
    const t = key.split("/")[1]!; let all = frames.get(t); if (!all) { all = []; frames.set(t, all); }
    const a = (all[f] ??= mapsOf(pixelsOf("lava_still", t, f), 0.14)), put = (x: THREE.Texture | null, d: Uint8Array) => { if (x) { (x.image as { data: Uint8Array }).data = d; x.needsUpdate = true; } };
    put(m.map, a.map); put(m.normalMap, a.bumps); put(m.roughnessMap, a.stuff); put(m.emissiveMap, a.glow); any = true;
  }
  return any;
}
