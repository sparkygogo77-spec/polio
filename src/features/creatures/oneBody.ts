/**
 * 🪶 LIGHTMOBS (J, 12 Dec: "the same but worse for your pc to run"): a creature is 26 to 209 separate parts, each drawn on
 * its own, twice with its shadow; ten of them were thousands of draws a frame. Here its parts are drawn as one body: the
 * same faces, moved by the same parts (each corner follows the part it belongs to), in one draw for each material.
 *
 * The parts stay where they are, with their names: marks, the right-click menu, hits and recolours still find them. A
 * part that is hidden, painted, cloaked or taken off draws by itself again (or not at all), as it always did.
 * Far away (`far`), a light file's own simpler twin is drawn instead, once its squares are no wider than a screen dot.
 */
import * as THREE from "three";
import { quickPlaces } from "./quickPlaces.ts";

type Part = { mesh: THREE.Mesh; mat: THREE.Material; layers: THREE.Layers; own: boolean };
/** Simpler twin: its faces with, on each corner, the name index of the part it follows; `cell` is one square's width in blocks at size 1. */
export type Far = { geometry: THREE.BufferGeometry; material: THREE.Material; names: string[]; cell: number; looks: Map<THREE.Material, string> };
/** A material's colours now: recoloured, hurt (flashing) or glowing otherwise, the twin's own picture would be wrong. */
export const lookOf = (m: THREE.Material) => { const s = m as THREE.MeshStandardMaterial; return `${s.color?.getHex()}|${s.emissive?.getHex()}|${s.emissiveIntensity}|${s.map?.version}`; };

/** True only while the stage draws its frame: the parts step aside for the one body then, and for nobody else. */
let drawing = false;
// Status rims follow the same bones as the opaque body. Keep the original
// shells on their respective meshes for inspection and per-part editing.
const outlines = new WeakMap<THREE.Mesh, THREE.Mesh>();
export function registerOutline(part: THREE.Mesh, shell: THREE.Mesh) { outlines.set(part, shell); }
/** Peeled off by the anatomy layers (`anatomyLayers.ts`): not drawn, and not a new look to make the body again for. */
const peeled = (m: THREE.Mesh) => m.userData.__anatomyHidden === true;
/** A hit's flash: what each part wears for a moment, and what it wore before. The one body wears the flash too, whole:
 * without this a hit took every part off the body and drew each by itself for the flash (209 draws, twice with shadows). */
const flashes = new WeakMap<THREE.Mesh, { red: THREE.Material; was: THREE.Material | THREE.Material[] }>();
export function flashPart(mesh: THREE.Mesh, red: THREE.Material) {
  if (peeled(mesh)) return;
  flashes.set(mesh, { red, was: flashes.get(mesh)?.was ?? mesh.material });
  mesh.material = red;
}
export function unflashPart(mesh: THREE.Mesh) {
  const f = flashes.get(mesh);
  if (!f) return;
  mesh.material = f.was;
  flashes.delete(mesh);
}
/** What a part wears once its flash is over. */
const wornBy = (m: THREE.Mesh) => { const f = flashes.get(m); return f && f.red === m.material ? f.was : m.material; };
const GONE = { matrixWorld: new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) } as unknown as THREE.Bone;
const sphere = new THREE.Sphere(), at = new THREE.Vector3();
/** A part's squares may grow to this many screen dots before the full body is drawn again. */
export const FAR_DOTS = 1.25;

class PartLayers extends THREE.Layers {
  private part: () => boolean;
  constructor(part: () => boolean, was: THREE.Layers) { super(); this.part = part; this.mask = was.mask; }
  override test(l: THREE.Layers) { return (!drawing || this.part()) && (this.mask & l.mask) !== 0; }
}
class BodyLayers extends THREE.Layers { override test(l: THREE.Layers) { return drawing && super.test(l); } }

/** Joins the parts' faces: one geometry, a group for each material, on each corner the number of its part. */
export function joinParts(meshes: THREE.Mesh[]): { geometry: THREE.BufferGeometry; materials: THREE.Material[] } {
  const order = [...new Set(meshes.map((m) => wornBy(m) as THREE.Material))];
  const sorted = order.map((mat) => meshes.map((m, i) => [m, i] as const).filter(([m]) => wornBy(m) === mat));
  const count = meshes.reduce((n, m) => n + m.geometry.attributes.position!.count, 0);
  const has = (k: string) => meshes.some((m) => !!m.geometry.attributes[k]);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = has("uv") ? new Float32Array(count * 2) : null, col = has("color") ? new Float32Array(count * 3).fill(1) : null;
  const skin = new Uint16Array(count * 4), weight = new Uint8Array(count * 4), index: number[] = [];
  const g = new THREE.BufferGeometry();
  let v = 0;
  sorted.forEach((list, gi) => {
    const start = index.length;
    for (const [m, part] of list) {
      const a = m.geometry.attributes, p = a.position!, n = a.normal, t = a.uv, c = a.color, ix = m.geometry.index;
      /* a stretched part: its light directions leaned the other way first, as three.js does for a mesh drawn by itself */
      const e = m.matrixWorld.elements, big = Math.hypot(e[0]!, e[1]!, e[2]!) ** 2 || 1;
      const ny = big / (Math.hypot(e[4]!, e[5]!, e[6]!) ** 2 || big), nz = big / (Math.hypot(e[8]!, e[9]!, e[10]!) ** 2 || big);
      for (let i = 0; i < p.count; i++) {
        const o = v + i;
        pos[o * 3] = p.getX(i); pos[o * 3 + 1] = p.getY(i); pos[o * 3 + 2] = p.getZ(i);
        if (n) { nor[o * 3] = n.getX(i); nor[o * 3 + 1] = n.getY(i) * ny; nor[o * 3 + 2] = n.getZ(i) * nz; }
        if (uv && t) { uv[o * 2] = t.getX(i); uv[o * 2 + 1] = t.getY(i); }
        if (col && c) { col[o * 3] = c.getX(i); col[o * 3 + 1] = c.getY(i); col[o * 3 + 2] = c.getZ(i); }
        skin[o * 4] = part; weight[o * 4] = 255;
      }
      const k = ix ? ix.count : p.count;
      /* a mirrored part (the other side's leg): its corners the other way round, so its outside is out */
      const turned = m.matrixWorld.determinant() < 0;
      for (let i = 0; i < k; i++) { const j = turned ? i - (i % 3) + 2 - (i % 3) : i; index.push(v + (ix ? ix.getX(j) : j)); }
      v += p.count;
    }
    g.addGroup(start, index.length - start, gi);
  });
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(skin, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
  g.setIndex(index);
  return { geometry: g, materials: order };
}

/** A part that can be drawn with the others: a plain mesh with one plain material. */
const joins = (m: THREE.Mesh) => {
  const mat = wornBy(m);
  return m.isMesh && !peeled(m) && !(m as THREE.SkinnedMesh).isSkinnedMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mat) && !!mat
    && !mat.transparent && !mat.clippingPlanes?.length && !m.geometry.morphAttributes.position && !!m.geometry.attributes.position?.count;
};

/** ⚡ ROWSONLY: how long a new look must stay before the body is made again (ms). A hit's red flash is 450 ms, and making a
 * big mob again takes up to 30 ms, twice a hit. */
const SETTLED = 800;

export class OneBody {
  readonly near: THREE.SkinnedMesh;
  readonly far: THREE.SkinnedMesh | null = null;
  readonly parts: Part[] = [];
  /** Which is drawn now (tests and the engine card read it). */
  shown: "near" | "far" | "parts" = "parts";
  private bones: THREE.Bone[];
  private farBones: THREE.Bone[] = [];
  private farPart: number[] = [];
  private radius: number[];
  private mats: Set<THREE.Material>;
  /** Meshes it could not take when it was made (cloaked, half beamed in). */
  private others: THREE.Mesh[] = [];
  /** Its own materials, put back when a flash ends. */
  private readonly plain: THREE.Material | THREE.Material[];
  private readonly there: boolean[] = [];
  private changed = 0;
  private changedAt = 0;
  private rim: THREE.SkinnedMesh | null = null;
  private readonly covered: THREE.Mesh[] = [];
  /** Its parts wear other materials than when it was made, and have for a while (a recolour, a beam or cloak that ended): make it again. */
  get stale() { return this.changed > 20 && performance.now() - this.changedAt > SETTLED; }

  readonly root: THREE.Object3D;
  private farOf: Far | null;

  private constructor(root: THREE.Object3D, meshes: THREE.Mesh[], farOf: Far | null) {
    this.root = root; this.farOf = farOf;
    for (const mesh of meshes) {
      const part: Part = { mesh, mat: wornBy(mesh) as THREE.Material, layers: mesh.layers, own: false };
      mesh.layers = new PartLayers(() => part.own, part.layers);
      this.parts.push(part);
    }
    this.radius = meshes.map((m) => { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere!; return s.center.length() + s.radius; });
    const { geometry, materials } = joinParts(meshes);
    this.mats = new Set(materials);
    this.bones = meshes.map((m) => m as unknown as THREE.Bone);
    this.plain = materials.length === 1 ? materials[0]! : materials;
    this.near = this.body(geometry, this.plain, this.bones);
    if (farOf) {
      const byName = new Map(meshes.map((m, i) => [m.name, i] as const));
      this.farPart = farOf.names.map((n) => byName.get(n) ?? byName.get(THREE.PropertyBinding.sanitizeNodeName(n)) ?? -1);
      this.farBones = farOf.names.map(() => GONE);
      this.far = this.body(farOf.geometry, farOf.material, this.farBones);
    }
  }
  private body(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], bones: THREE.Bone[]) {
    const s = new THREE.SkinnedMesh(g, m);
    s.name = "__one-body";
    s.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    s.castShadow = s.receiveShadow = true;
    s.boundingSphere = new THREE.Sphere();
    s.layers = new BodyLayers();
    s.raycast = () => {};
    s.visible = false;
    return s;
  }

  /** The one body of a creature's root (made from the parts it shows now), or null when it has too few to be worth it. */
  static of(root: THREE.Object3D, far: Far | null = null): OneBody | null {
    quickPlaces(root);
    root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [], others: THREE.Mesh[] = [];
    root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) (joins(o as THREE.Mesh) ? meshes : others).push(o as THREE.Mesh); });
    if (meshes.length < 8) return null;
    const b = new OneBody(root, meshes, far);
    b.others = others;
    return b;
  }

  /** Before a frame: which parts it draws, how far off it is. `dots`: screen dots a block is high at one block away (0: not known, the full body is drawn). */
  ready(scene: THREE.Object3D, camera: THREE.Vector3, dots: number) {
    let drawn = 0, painted = 0;
    const s = this.near.boundingSphere!;
    s.makeEmpty();
    let seen = true;
    for (let o: THREE.Object3D | null = this.root; o; o = o.parent) if (!o.visible) seen = false;
    /* most of what shows is flashing: the whole body wears the flash, in one draw. A flash on one part: that part by itself. */
    let red: THREE.Material | null = null, lit = 0, calm = 0;
    this.parts.forEach((p, i) => {
      let there = seen && p.mesh.visible && !peeled(p.mesh), o: THREE.Object3D | null = p.mesh.parent;
      while (there && o && o !== this.root) { there = o.visible; o = o.parent; }
      const on = peeled(p.mesh) || o === this.root;
      this.there[i] = there && on;
      const plain = peeled(p.mesh) || wornBy(p.mesh) === p.mat, flashing = plain && p.mesh.material !== p.mat;
      /* off the body, painted or cloaked: it draws by itself, as any mesh */
      p.own = !plain || !on;
      if (p.own) painted++;
      else if (this.there[i]) { if (flashing) { lit++; red = p.mesh.material as THREE.Material; } else calm++; }
    });
    const flash = lit > calm ? red : null, mixed = lit > 0 && calm > 0;
    this.parts.forEach((p, i) => {
      if (!p.own && (p.mesh.material !== p.mat) !== !!flash) p.own = true;
      const use = this.there[i]! && !p.own;
      this.bones[i] = this.near.skeleton.bones[i] = use ? (p.mesh as unknown as THREE.Bone) : GONE;
      if (!use) return;
      drawn++;
      sphere.center.setFromMatrixPosition(p.mesh.matrixWorld);
      sphere.radius = this.radius[i]! * p.mesh.matrixWorld.getMaxScaleOnAxis();
      if (s.isEmpty()) s.copy(sphere); else s.union(sphere);
    });
    if (painted || this.others.some((m) => m.visible && joins(m))) { if (!this.changed++) this.changedAt = performance.now(); }
    else this.changed = 0;
    /* it moved since: the frame's own matrices come after this, so leave it room */
    if (!s.isEmpty()) s.radius = s.radius * 1.1 + 0.5;
    const size = at.setFromMatrixScale(this.root.matrixWorld).x;
    const away = Math.max(0.01, camera.distanceTo(s.center) - s.radius);
    this.near.material = flash ?? this.plain;
    if (this.far) this.far.material = flash ?? this.farOf!.material;
    const useFar = dots > 0 && !!this.far && !painted && !mixed && drawn > 0 && [...this.mats].every((m) => (this.farOf!.looks.get(m) ?? lookOf(m)) === lookOf(m)) && this.farOf!.cell * size * dots <= FAR_DOTS * away * (this.shown === "far" ? 1.08 : 1);
    if (useFar) {
      this.farPart.forEach((p, i) => { this.far!.skeleton.bones[i] = p >= 0 ? this.bones[p]! : GONE; });
      this.far!.boundingSphere!.copy(s);
    }
    this.near.visible = drawn > 0 && !useFar;
    if (this.far) this.far.visible = useFar;
    this.shown = !drawn ? "parts" : useFar ? "far" : "near";
    for (const b of [this.near, this.far]) if (b && b.parent !== scene) scene.add(b);
  }

  /** A single transparent pass over the same geometry. Untouched parts only.
   * Keep the per-part path for far models and incomplete or mixed outlines. */
  beginOutline() {
    if (!this.near.visible) return;
    let material: THREE.Material | undefined;
    for (let i = 0; i < this.parts.length; i++) {
      if (this.bones[i] === GONE) continue;
      const part = this.parts[i]!.mesh, shell = outlines.get(part);
      if (!shell?.visible || shell.parent !== part || shell.geometry !== part.geometry ||
          Array.isArray(shell.material) || (material && material !== shell.material)) {
        this.covered.length = 0;
        return;
      }
      material = shell.material;
      this.covered.push(shell);
    }
    if (!material) return;
    if (!this.rim) {
      const rim = new THREE.SkinnedMesh(this.near.geometry, material);
      rim.name = "__one-outline";
      rim.userData.outlineShell = true;
      rim.bind(this.near.skeleton, this.near.bindMatrix);
      rim.boundingSphere = this.near.boundingSphere;
      rim.raycast = () => {};
      rim.layers = new BodyLayers();
      this.near.add(rim);
      this.rim = rim;
    }
    this.rim.material = material;
    this.rim.renderOrder = this.covered[0]!.renderOrder;
    this.rim.visible = true;
    for (const shell of this.covered) shell.visible = false;
  }

  endOutline() {
    if (this.rim) this.rim.visible = false;
    for (const shell of this.covered) shell.visible = true;
    this.covered.length = 0;
  }

  /** Its own body let go of. The far twin belongs to the root (`farOfScene`) and serves the next body too: only
   * `disposeFar` lets go of that as well, for a creature that never comes back. */
  dispose(disposeFar = false) {
    // All GPU resources on the rim belong to the near body or the stage.
    this.rim?.removeFromParent();
    for (const p of this.parts) p.mesh.layers = p.layers;
    for (const b of [this.near, this.far]) { b?.removeFromParent(); b?.skeleton.dispose(); }
    this.near.geometry.dispose();
    if (disposeFar && this.farOf) freeFar(this.farOf);
  }
}
function freeFar(far: Far) {
  const m = far.material as THREE.MeshStandardMaterial;
  far.geometry.dispose(); m.map?.dispose(); m.dispose();
}

/** The simpler twin a light file brought, by its scene (set by the loader in `light.ts`). */
export const farOfScene = new WeakMap<THREE.Object3D, Far>();
/** A creature gone for good: its far twin is let go of. `drawAsOne` calls it for a drawn creature whose root has left the scene. */
export function retireFar(root: THREE.Object3D) {
  const far = farOfScene.get(root);
  if (!far) return;
  farOfScene.delete(root); freeFar(far);
}
const bodies = new WeakMap<THREE.Object3D, Map<THREE.Object3D, OneBody>>();
/** The roots of this call, for a quick look-up; empty between calls, so it keeps no creature alive. */
const wantedNow = new Set<THREE.Object3D>();
/** Screen dots a block is high at one block away; 0 when the view has no real angle or height. */
const dotsOf = (fov: number, high: number) => {
  if (!(fov > 0 && fov < 180) || !(high > 0 && high < Infinity)) return 0;
  const dots = high / (2 * Math.tan((fov * Math.PI) / 360));
  return Number.isFinite(dots) ? dots : 0;
};

/** One frame of `scene`: every creature in `roots` drawn as one body. `?parts` in the address (or `__oneBodyOff`) draws the parts as before. */
export function drawAsOne(scene: THREE.Object3D, roots: THREE.Object3D[], camera: THREE.PerspectiveCamera, high: number, draw: () => void) {
  const off = typeof window !== "undefined" && (window as unknown as { __oneBodyOff?: boolean }).__oneBodyOff;
  let mine = bodies.get(scene);
  if (!mine) { bodies.set(scene, (mine = new Map())); if (typeof window !== "undefined") (window as unknown as { __oneBodies?: () => unknown }).__oneBodies = () => shownAs(scene); }
  wantedNow.clear();
  for (const root of roots) wantedNow.add(root);
  for (const [root, b] of mine) if (off || b.stale || !wantedNow.has(root)) {
    b.dispose(false); mine.delete(root);
    /* Removed or swapped, not just out of this call: whoever let go of the creature took its root out of the scene. */
    if (!wantedNow.has(root) && !root.parent) retireFar(root);
  }
  wantedNow.clear();
  if (off || !roots.length) return draw();
  const dots = dotsOf(camera.fov, high);
  for (const root of roots) {
    let b = mine.get(root);
    if (!b) { const made = OneBody.of(root, farOfScene.get(root) ?? null); if (!made) continue; mine.set(root, (b = made)); }
    b.ready(scene, camera.position, dots);
  }
  drawing = true;
  try {
    for (const body of mine.values()) body.beginOutline();
    draw();
  } finally {
    for (const body of mine.values()) body.endOutline();
    drawing = false;
  }
}
/** What each creature of a scene is drawn as now (tests). */
export const shownAs = (scene: THREE.Object3D) => [...(bodies.get(scene)?.values() ?? [])].map((b) => ({ shown: b.shown, parts: b.parts.length, faces: (b.near.geometry.index!.count / 6) | 0, far: b.far ? (b.far.geometry.index!.count / 6) | 0 : 0 }));
