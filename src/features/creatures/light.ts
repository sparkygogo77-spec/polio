/**
 * 🪶 LIGHTMOBS: the light body of a heavy creature. Same parts by name, same clips, same shape and colours: its thousands
 * of small squares are joined into flat sheets with the colours as a pixel texture, and a square that is not there is a
 * see-through pixel. `src/data/lightmobs.json` says which file has one; the file's own address stays its name everywhere
 * else (picker, size, look, marks), and a missing light file falls back to the old one.
 */
import * as THREE from "three";
import type { GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import table from "@/data/lightmobs.json" with { type: "json" };
import { lightPath } from "./lightPath";
import { farOfScene, lookOf } from "./oneBody";

/** The address of a file's light body, or null (it has none, or `__lightMobsOff` is set: measuring the old ones). */
export function lightUrl(url: string): string | null {
  if (typeof window !== "undefined" && (window as unknown as { __lightMobsOff?: boolean }).__lightMobsOff) return null;
  return lightPath(url, table);
}

/**
 * A see-through pixel is there or not, a crisp square like the cubes (smoothed edges let the sky through as hairlines
 * where two sheets meet); read with `centroid`, so a sheet seen edge-on never reads past its rim. Its colour is taken at
 * four spots, as the graphics card does for real cubes, so small squares far away do not flicker.
 */
export function cleanCut(mat: THREE.Material) {
  const m = mat as THREE.MeshStandardMaterial;
  if (!m.map || !(m.alphaTest > 0) || m.userData.cleanCut) return;
  m.userData.cleanCut = true;
  m.map.minFilter = THREE.NearestFilter; m.map.generateMipmaps = false; m.map.needsUpdate = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = "centroid out vec2 vCut;\n" + s.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\nvCut = vMapUv;\n#endif");
    s.fragmentShader = "centroid in vec2 vCut;\n" + s.fragmentShader.replace("#include <map_fragment>", `#ifdef USE_MAP
        if (texture2D(map, vCut).a < .5) discard;
        vec2 lx = dFdx(vCut), ly = dFdy(vCut), dots = vec2(textureSize(map, 0));
        /* a sheet seen nearly edge-on reads only its own spot: a step to the side would be many squares off */
        float a = length(lx * dots), b = length(ly * dots), side = max(a, b) > 4. * min(a, b) || max(a, b) > 6. ? 0. : 1.;
        lx *= side; ly *= side;
        vec4 t1 = texture2D(map, vCut + .125 * lx + .375 * ly), t2 = texture2D(map, vCut - .125 * lx - .375 * ly);
        vec4 t3 = texture2D(map, vCut + .375 * lx - .125 * ly), t4 = texture2D(map, vCut - .375 * lx + .125 * ly);
        diffuseColor.rgb *= (t1.rgb * t1.a + t2.rgb * t2.a + t3.rgb * t3.a + t4.rgb * t4.a + texture2D(map, vCut).rgb * .01) / (t1.a + t2.a + t3.a + t4.a + .01);
      #endif`);
  };
  m.customProgramCacheKey = () => "lightmobs-cut";
  m.needsUpdate = true;
}

/** Is the sheet there at this spot? (A pointer goes through a see-through pixel to what is behind it.) */
function solidAt(map: THREE.Texture): ((u: number, v: number) => boolean) | null {
  const img = map.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img?.width || typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return null;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]!;
  const w = c.width, h = c.height;
  return (u, v) => a[Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))]! > 127;
}

/** Makes a light file's scene ready: clean edges, pointers through its see-through pixels, its far twin kept beside it. */
export async function dressLight(g: GLTF) {
  const tests = new Map<THREE.Texture, ReturnType<typeof solidAt>>();
  g.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!(mat.alphaTest > 0) || !mat.map) return;
    cleanCut(mat);
    const map = mat.map;
    mesh.raycast = function (ray, hits) {
      const mine: THREE.Intersection[] = [];
      THREE.Mesh.prototype.raycast.call(this, ray, mine);
      if (!mine.length) return;
      if (!tests.has(map)) tests.set(map, solidAt(map));
      const solid = tests.get(map);
      for (const h of mine) if (!solid || !h.uv || solid(h.uv.x, h.uv.y)) hits.push(h);
    };
  });
  const far = (g.parser.json as { extras?: { far?: { mesh: number; names: string[]; cell: number } } }).extras?.far;
  if (!far) return;
  try {
    const got = (await g.parser.getDependency("mesh", far.mesh)) as THREE.Object3D;
    const mesh = (got as THREE.Mesh).isMesh ? (got as THREE.Mesh) : (got.children[0] as THREE.Mesh);
    const geo = mesh.geometry, part = geo.getAttribute("_part") as THREE.BufferAttribute;
    const skin = new Uint16Array(part.count * 4), weight = new Uint8Array(part.count * 4);
    for (let i = 0; i < part.count; i++) { skin[i * 4] = part.getX(i); weight[i * 4] = 255; }
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(skin, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
    geo.deleteAttribute("_part");
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.side = THREE.FrontSide;
    const looks = new Map<THREE.Material, string>();
    g.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) looks.set(m, lookOf(m)); });
    farOfScene.set(g.scene, { geometry: geo, material: mat, names: far.names, cell: far.cell, looks });
  } catch (e) { console.warn("lightmobs: no far twin", e); }
}

/** `loader.loadAsync(url)`, with the light body in place of the heavy one when there is one. */
export async function loadBody(loader: GLTFLoader, url: string): Promise<GLTF> {
  const light = lightUrl(url);
  if (light) {
    try { const g = await loader.loadAsync(light); await dressLight(g); return g; }
    catch (e) { console.warn("lightmobs: the light body did not load, the old one instead", e); }
  }
  return loader.loadAsync(url);
}

/**
 * 🚀 RENDERFIX's painted colours (a swatch for each colour of a part) on a light body: the part's own dots of the sheet,
 * read and written like the corners' colours of the old file (linear), so the same swatches recolour it. Null when the
 * mesh is not a light body's.
 */
export type SheetPaint = { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number; setXYZ(i: number, r: number, g: number, b: number): void; needsUpdate: boolean; spot(uv: { x: number; y: number }): number };
const sheets = new WeakMap<THREE.Texture, { x: CanvasRenderingContext2D; d: ImageData }>(), painted = new WeakMap<THREE.BufferGeometry, SheetPaint>();
export function sheetPaint(mesh: THREE.Mesh): SheetPaint | null {
  const mat = (Array.isArray(mesh.material) ? null : mesh.material) as THREE.MeshStandardMaterial | null, map = mat?.map, uv = mesh.geometry?.getAttribute("uv");
  if (!map || !mat.userData.cleanCut || !uv || typeof document === "undefined") return null;
  const had = painted.get(mesh.geometry);
  if (had) return had;
  let s = sheets.get(map);
  if (!s) {
    const img = map.image as CanvasImageSource & { width: number; height: number }, c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (!x) return null;
    x.drawImage(img, 0, 0);
    sheets.set(map, (s = { x, d: x.getImageData(0, 0, c.width, c.height) }));
  }
  const { x, d } = s, W = d.width, H = d.height, dots: number[] = [], at = new Map<number, number>();
  /* four corners a sheet: its own rectangle on the picture */
  for (let q = 0; q + 3 < uv.count; q += 4) {
    const us = [0, 1, 2, 3].map((k) => uv.getX(q + k) * W), vs = [0, 1, 2, 3].map((k) => uv.getY(q + k) * H);
    for (let v = Math.round(Math.min(...vs)); v < Math.round(Math.max(...vs)); v++) for (let u = Math.round(Math.min(...us)); u < Math.round(Math.max(...us)); u++) {
      const i = v * W + u;
      if (d.data[i * 4 + 3]! > 127 && !at.has(i)) { at.set(i, dots.length); dots.push(i); }
    }
  }
  if (!dots.length) return null;
  const c = new THREE.Color(), t = { r: 0, g: 0, b: 0 };
  const get = (i: number, k: number) => c.setRGB(d.data[dots[i]! * 4]! / 255, d.data[dots[i]! * 4 + 1]! / 255, d.data[dots[i]! * 4 + 2]! / 255, THREE.SRGBColorSpace).toArray()[k]!;
  const p: SheetPaint = {
    count: dots.length, getX: (i) => get(i, 0), getY: (i) => get(i, 1), getZ: (i) => get(i, 2),
    setXYZ: (i, r, g, b) => { c.setRGB(r, g, b).getRGB(t, THREE.SRGBColorSpace); const o = dots[i]! * 4; d.data[o] = Math.round(t.r * 255); d.data[o + 1] = Math.round(t.g * 255); d.data[o + 2] = Math.round(t.b * 255); },
    get needsUpdate() { return false; },
    set needsUpdate(_: boolean) { x.putImageData(d, 0, 0); map.image = x.canvas; map.needsUpdate = true; },
    spot: (w) => at.get(Math.min(H - 1, Math.floor(w.y * H)) * W + Math.min(W - 1, Math.floor(w.x * W))) ?? 0,
  };
  painted.set(mesh.geometry, p);
  return p;
}
