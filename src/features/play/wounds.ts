/**
 * 🔫 GUNHAND: what a round does to a creature in the sandbox: a hole as big as the round, with what is inside it showing; blocks
 * that fly out; a head that comes apart. The numbers are in woundRules.ts. All loose blocks are one drawn thing.
 */
import * as THREE from "three";
import { HOLES, LOOSE, allowsHeadBurst, headBlocks, headShots, hideOf, madeOf, matterOf, zoneOf, type Round, type Zone } from "./woundRules.ts";

type Bit = { on: boolean; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; t: number; life: number };
type Struck = { id: string; root: THREE.Object3D; name?: string; alive?: () => boolean };
type Gone = { root: THREE.Object3D; undo: () => void; alive?: () => boolean; died: boolean; t: number };
export type Wound = { zone: Zone; stopped: boolean; burst: boolean };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), C = new THREE.Color();
const UNIT = new THREE.BoxGeometry(1, 1, 1);

export class Wounds {
  readonly group = new THREE.Group();
  private mesh = new THREE.InstancedMesh(UNIT, new THREE.MeshLambertMaterial(), LOOSE);
  private bits: Bit[] = Array.from({ length: LOOSE }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0, t: 0, life: 0 }));
  private next = 0;
  private holes: THREE.Object3D[] = [];
  private mats = new Map<string, THREE.MeshLambertMaterial>();
  private holeMats = new Map<string, THREE.MeshBasicMaterial>();
  private heads = new Map<string, number>();
  private gone: Gone[] = [];
  bursts = 0; made = 0; stopped = 0;
  constructor() {
    this.group.name = "gun_wounds"; this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
    for (let i = 0; i < LOOSE; i++) { this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); this.mesh.setColorAt(i, C.set("#fff")); }
    this.group.add(this.mesh);
  }
  private mat(c: string) { let m = this.mats.get(c); if (!m) this.mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c }))); return m; }
  private bit(at: THREE.Vector3, v: THREE.Vector3, s: number, colour: THREE.ColorRepresentation, life: number) {
    const i = this.next; this.next = (this.next + 1) % LOOSE;
    const b = this.bits[i]!; b.on = true; b.p.copy(at); b.v.copy(v); b.s = s; b.t = 0; b.life = life;
    b.r.set(Math.random() * 3, Math.random() * 3, 0); b.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
    this.mesh.setColorAt(i, C.set(colour)); this.mesh.instanceColor!.needsUpdate = true;
  }
  private spray(at: THREE.Vector3, way: THREE.Vector3, n: number, s: number, colours: readonly string[], speed: number) {
    for (let i = 0; i < n; i++) this.bit(at, way.clone().multiplyScalar(speed * (0.4 + Math.random() * 0.7)).add(V.set(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(speed * 0.6)), s * (0.75 + Math.random() * 0.5), colours[i % colours.length]!, 5 + Math.random() * 3);
  }

  /** A round lands on a creature. `hit`: the triangle met. */
  strike(c: Struck, hit: THREE.Intersection, dir: THREE.Vector3, round: Round): Wound {
    const name = c.name ?? c.root.name, box = visibleBody(c.root), tall = Math.max(0.1, box.max.y - box.min.y), share = (hit.point.y - box.min.y) / tall, { stuff, blood } = madeOf(name);
    const width = round.hole * Math.min(3, Math.max(1, Math.sqrt(tall/2.2)));
    const bone = boneAt(hit), names: string[] = [];
    for (let o: THREE.Object3D | null = bone; o && o !== c.root; o = o.parent) names.push(o.name);
    const zone = zoneOf(names, share, tall > Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 1.1), inside = matterOf(zone, stuff);
    const n = surfaceNormal(hit,dir);
    if (zone === "tusk") {
      // Pure dry ivory/bone chipping (zero blood): scales with bullet size & power, shortens/snaps on heavy rounds
      const chip = Math.min(0.48, 0.085 * round.force);
      this.hole(bone, hit.point, n, width * 0.65, ["#d8d0be", "#9e947d"], true);
      this.spray(hit.point, n, Math.min(12, Math.max(3, Math.round(round.force * 2.5))), 0.055, ["#ece6d4", "#cfc7ae", "#8c7f68"], 3.1);
      if (hit.object instanceof THREE.Mesh && chip >= 0.16 && hit.object.scale.y > 0.35) {
        hit.object.scale.multiplyScalar(1 - Math.min(0.35, chip * 0.6));
      }
      return { zone, stopped: false, burst: false };
    }
    /* the hide stops a weak round: a dent and dust, as in the game */
    if (round.force < hideOf(tall, stuff)) { this.stopped++; this.hole(bone, hit.point, n, width * 0.7, ["#3a3632"], true); this.spray(hit.point, n, 3, 0.05, ["#8d857a"], 1.6); return { zone, stopped: true, burst: false }; }
    this.hole(bone, hit.point, n, width, blood ? [blood, inside[1]!] : inside, false);
    this.made++;
    this.spray(hit.point, n, 5, 0.06, blood ? [blood, ...inside] : inside, 2.4);
    // Trace back from beyond the struck mesh. A gap or open surface has no invented exit.
    if (round.force >= 2 && zone !== "head") {
      const depth = box.getSize(new THREE.Vector3()).length() + .05;
      const back = dir.clone().negate();
      const exit = new THREE.Raycaster(hit.point.clone().addScaledVector(dir,depth),back,0,depth-.01)
        .intersectObject(hit.object,false).find(x=>surfaceNormal(x,back).dot(dir)>.02);
      if (exit && hit.point.distanceTo(exit.point) <= round.force * .7) {
        this.hole(boneAt(exit),exit.point,surfaceNormal(exit,back),width*1.6,blood?[blood,...inside]:inside,false);
        this.spray(exit.point,dir,8,.07,inside,4);
      }
    }
    if (zone !== "head" || !allowsHeadBurst(round)) return { zone, stopped: false, burst: false };
    const head = headOf(c.root, bone, hit), hb = head ? head.box : new THREE.Box3().setFromCenterAndSize(hit.point.clone().addScaledVector(dir, tall * 0.07), V.setScalar(tall * 0.2)), size = hb.getSize(new THREE.Vector3());
    const shots = (this.heads.get(c.id) ?? 0) + 1; this.heads.set(c.id, shots);
    if (!head || shots < headShots(round.force, Math.max(size.x, size.z))) return { zone, stopped: false, burst: false };
    this.burst(c, head, hb, size, dir, inside, hit, round);
    return { zone, stopped: false, burst: true };
  }

  /** A head's blocks, outward and on along the shot. */
  scatter(mid: THREE.Vector3, size: THREE.Vector3, dir: THREE.Vector3, skin: THREE.ColorRepresentation, inside: string[], force: number) {
    this.bursts++; const push = Math.min(7, 3 + force);
    for (const b of headBlocks([size.x, size.y, size.z])) {
      const at = mid.clone().add(V.set(...b.at)), out = at.clone().sub(mid).normalize();
      this.bit(at, out.multiplyScalar(1.6 + Math.random() * 1.4).addScaledVector(dir, push * (0.3 + Math.random() * 0.7)).add(V.set(0, 1.5 + Math.random() * 1.8, 0)), b.s * 0.92, b.layer === 0 ? skin : b.layer === 1 ? inside[1] ?? skin : inside[2] ?? inside[0]!, 9 + Math.random() * 3);
    }
  }
  /** A few blocks out of a body that was hit. */
  chips(at: THREE.Vector3, way: THREE.Vector3, zone: Zone, name: string) { const { stuff, blood } = madeOf(name), inside = matterOf(zone, stuff); this.spray(at, way, 5, 0.06, blood ? [blood, ...inside] : inside, 2.4); }
  private burst(c: Struck, head: Head, box: THREE.Box3, size: THREE.Vector3, dir: THREE.Vector3, inside: string[], hit: THREE.Intersection, round: Round) {
    this.heads.delete(c.id);
    const mid = box.getCenter(new THREE.Vector3());
    this.scatter(mid, size, dir, skinOf(hit), inside, round.force);
    const undo = head.hide(), stump = this.stump(head.under, new THREE.Vector3(mid.x, box.min.y, mid.z), Math.max(0.1, Math.min(size.x, size.z) * 0.5), inside);
    this.gone.push({ root: c.root, undo: () => { undo(); stump.removeFromParent(); }, alive: c.alive, died: false, t: 0 });
  }
  /** What is left on the neck: flesh with the bone in the middle. */
  private stump(on: THREE.Object3D, at: THREE.Vector3, s: number, inside: string[]) {
    const g = new THREE.Group(); g.name = "wound_stump";
    const a = new THREE.Mesh(UNIT, this.mat(inside[0]!)), b = new THREE.Mesh(UNIT, this.mat(inside[1] ?? inside[0]!)); a.scale.set(s, s * 0.25, s); b.scale.set(s * 0.35, s * 0.45, s * 0.35); g.add(a, b);
    g.position.copy(at); pin(g, on); return g;
  }
  /** Crisp 16x16 pixel-art jagged wound decal matching the real Minecraft mod look (works in browser & Node tests). */
  private holeMat(colours: string[], dent: boolean, variant: number) {
    const key = `${dent ? "d" : "w"}:${colours.join(",")}:${variant}`;
    let m = this.holeMats.get(key);
    if (m) return m;
    const S = 16, data = new Uint8Array(S * S * 4);
    const rgb = (hex: string) => {
      const col = new THREE.Color(hex).convertLinearToSRGB();
      return [Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255)];
    };
    const outer = rgb(colours[0] ?? "#7a1010"), rim = rgb(colours[1] ?? "#4a0909"), core = rgb(dent ? "#282522" : "#120404");
    const seed = (variant * 73 + 19) & 255;
    const h = (x: number, y: number) => Math.sin((x + seed) * 12.9898 + (y + seed * 0.5) * 78.233) * 43758.5453;
    const rnd = (x: number, y: number) => { const v = h(x, y); return v - Math.floor(v); };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - 7.5, dy = y - 7.5;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const jag = (rnd(x, y) - 0.5) * 2.1 + Math.sin(angle * 5 + seed) * 0.85;
        const r = dist + jag;
        let px: number[] | null = null;
        if (r < (dent ? 2.8 : 2.9)) px = core;
        else if (r < (dent ? 4.4 : 4.8)) px = rim;
        else if (r < (dent ? 5.4 : 6.4)) px = outer;
        else if (!dent && dist < 7.6 && rnd(x * 3, y * 3) > 0.84) px = outer;
        if (px) {
          const o = (y * S + x) * 4;
          data[o] = px[0]!; data[o + 1] = px[1]!; data[o + 2] = px[2]!; data[o + 3] = 255;
        }
      }
    }
    const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.holeMats.set(key, m);
    return m;
  }
  /** 3D stepped recessed bloody dark voxel indent (replaces flat 2D sticker holes with real 3D bullet depth!). */
  private hole(on: THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3, s: number, colours: string[], dent: boolean) {
    const g = new THREE.Group(); g.name = "wound_hole";
    const w = Math.min(s * 1.35, 0.22);
    const depth = dent ? w * 0.14 : w * 0.34;
    const outerCol = dent ? (colours[0] ?? "#3a3632") : (colours[0] ?? "#7a1010");
    const midCol = dent ? "#24211e" : (colours[1] ?? "#4a0808");
    const coreCol = dent ? "#181614" : "#120202";
    const variant = this.holes.length % 4;
    // Outer flush jagged pixel-art splatter lip
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.15, w * 1.15), this.holeMat(colours, dent, variant));
    decal.position.z = 0.003;
    g.add(decal);
    // 3D stepped recessed collar walls (4 crisp voxel slabs forming an indented pocket into the surface)
    const rimT = w * 0.18;
    const rimSpan = w * 0.62;
    const wallMat = this.mat(midCol);
    const lipMat = this.mat(outerCol);
    const walls: [number, number, number, number][] = [
      [0, rimSpan * 0.44, rimSpan, rimT],
      [0, -rimSpan * 0.44, rimSpan, rimT],
      [rimSpan * 0.44, 0, rimT, rimSpan * 0.68],
      [-rimSpan * 0.44, 0, rimT, rimSpan * 0.68],
    ];
    for (let i = 0; i < walls.length; i++) {
      const [wx, wy, ww, wh] = walls[i]!;
      const wall = new THREE.Mesh(UNIT, i % 2 === 0 ? wallMat : lipMat);
      wall.scale.set(ww, wh, depth * 0.72);
      wall.position.set(wx, wy, -depth * 0.18);
      g.add(wall);
    }
    // Deep recessed bloody dark voxel cavity core (gives true 3D depth on every bullet impact!)
    const cavity = new THREE.Mesh(UNIT, this.mat(coreCol));
    cavity.scale.set(w * 0.42, w * 0.42, depth);
    cavity.position.z = -depth * 0.42;
    g.add(cavity);
    g.traverse((o) => { o.raycast = () => {}; });
    g.position.copy(at); g.lookAt(at.clone().add(n)); pin(g, on);
    this.holes.push(g); if (this.holes.length > HOLES) this.holes.shift()!.removeFromParent();
  }

  /** One frame: blocks fall, bounce and lie; a creature brought back gets its head back. True while something moves. */
  step(dt: number, floor: (x: number, z: number) => number): boolean {
    let moving = false;
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const g = this.gone[i]!; g.t += dt;
      const alive = g.alive?.() ?? true; if (!alive) g.died = true;
      /* one with no life of its own (a plain model) has it back after a while, to be shot at again */
      if ((g.died && alive) || (!g.died && g.t > 12) || !g.root.parent) { g.undo(); this.gone.splice(i, 1); moving = true; }
    }
    if (dt <= 0) return false;
    for (let i = 0; i < LOOSE; i++) {
      const b = this.bits[i]!; if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); moving = true; continue; }
      if (b.v.lengthSq() > 0) {
        b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt; moving = true;
        const y = floor(b.p.x, b.p.z) + b.s / 2;
        if (b.p.y < y && b.v.y < 0) { b.p.y = y; if (b.v.y > -1.2) { b.v.set(0, 0, 0); b.r.x = b.r.z = 0; } else { b.v.y *= -0.32; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.5); } }
      }
      const s = b.s * Math.min(1, (b.life - b.t) * 2); if (s < b.s) moving = true;
      this.mesh.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(b.r), V.setScalar(s)));
    }
    if (moving) this.mesh.instanceMatrix.needsUpdate = true;
    return moving;
  }
  info() { return { holes: this.holes.length, loose: this.bits.filter((b) => b.on).length, bursts: this.bursts, made: this.made, stopped: this.stopped, headless: this.gone.length }; }
  dispose() { for (const g of this.gone) g.undo(); this.gone = []; for (const h of this.holes) h.removeFromParent(); this.holes = []; this.group.removeFromParent(); this.mesh.material.dispose(); this.mesh.dispose(); for (const m of this.mats.values()) m.dispose(); for (const m of this.holeMats.values()) { m.map?.dispose(); m.dispose(); } this.holeMats.clear(); }
}

/** Keeps where it is in the world, and its size, on a part that may be scaled. */
function pin(g: THREE.Object3D, on: THREE.Object3D) {
  on.updateWorldMatrix(true,false);
  g.updateMatrix();
  g.matrix.premultiply(M.copy(on.matrixWorld).invert());
  g.matrixAutoUpdate = false;
  on.add(g);
}

function surfaceNormal(hit: THREE.Intersection, dir: THREE.Vector3) {
  const n = hit.face ? hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)) : dir.clone().negate();
  return n.dot(dir)>0 ? n.negate() : n;
}

function visibleBody(root: THREE.Object3D) {
  const box = new THREE.Box3(), part = new THREE.Box3();
  root.traverseVisible(o=>{
    const mesh=o as THREE.SkinnedMesh;
    if (!mesh.isMesh || /dragline|prey|boulder|web_|^wound/.test(o.name) || /^wound/.test(o.parent?.name ?? "")) return;
    const source = mesh.isSkinnedMesh ? mesh : mesh.geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    if (source.boundingBox) box.union(part.copy(source.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  return box.isEmpty()?box.setFromObject(root):box;
}
/** The part a triangle moves with: its mesh, or on a skin the bone that holds it most. */
function boneAt(h: THREE.Intersection): THREE.Object3D {
  const m = h.object as THREE.SkinnedMesh;
  if (!m.isSkinnedMesh || !h.face) return m;
  const ix = m.geometry.attributes.skinIndex!, w = m.geometry.attributes.skinWeight!, a = h.face.a; let best = 0;
  for (let i = 1; i < 4; i++) if (w.getComponent(a, i) > w.getComponent(a, best)) best = i;
  return m.skeleton.bones[ix.getComponent(a, best)] ?? m;
}
type Head = { box: THREE.Box3; under: THREE.Object3D; hide: () => () => void };
/** The whole head: the highest part up the chain still named one, and all that hangs on it. */
function headOf(root: THREE.Object3D, part: THREE.Object3D, hit: THREE.Intersection): Head | null {
  let top: THREE.Object3D | null = null;
  for (let o: THREE.Object3D | null = part; o && o !== root; o = o.parent) if (/head|skull/i.test(o.name)) top = o;
  top ??= part === hit.object && !(part as THREE.SkinnedMesh).isSkinnedMesh && part !== root ? part : (part as THREE.Bone).isBone ? part : null;
  if (!top || top === root || !top.parent) return null;
  const node = top, box = new THREE.Box3(), kin = new Set<THREE.Object3D>(); node.traverse((o) => kin.add(o));
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isMesh || !m.visible) return;
    if (!m.isSkinnedMesh) { if (kin.has(m) && !/^wound/.test(m.parent?.name ?? "")) box.expandByObject(m); return; }
    const ix = m.geometry.attributes.skinIndex!, w = m.geometry.attributes.skinWeight!, ours = m.skeleton.bones.map((b) => kin.has(b));
    for (let i = 0; i < ix.count; i++) { let b = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, b)) b = k; if (ours[ix.getComponent(i, b)]) box.expandByPoint(m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld)); }
  });
  if (box.isEmpty()) return null;
  return { box, under: node.parent!, hide: () => {
    const was = node.scale.clone(), seen = node.visible;
    /* a bone drawn by a skin is shrunk to nothing every frame (a clip may set its size back) */
    if ((node as THREE.Bone).isBone) { const small = () => { node.scale.setScalar(1e-4); }; small(); const up = node.updateMatrixWorld; node.updateMatrixWorld = function (f) { small(); this.updateMatrix(); up.call(this, true || f); }; return () => { node.updateMatrixWorld = up; node.scale.copy(was); }; }
    node.visible = false; return () => { node.visible = seen; };
  } };
}
/** The skin's colour where it was struck (its texture's own pixel, else the material's colour). */
function skinOf(h: THREE.Intersection): THREE.Color {
  const m = h.object as THREE.Mesh, mt = (Array.isArray(m.material) ? m.material[h.face?.materialIndex ?? 0] : m.material) as THREE.MeshStandardMaterial, c = mt?.color?.clone() ?? new THREE.Color("#b98b6b"), img = mt?.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!img || !h.uv) return c;
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 1;
    const u = h.uv.x - Math.floor(h.uv.x), v0 = h.uv.y - Math.floor(h.uv.y), v = mt.map!.flipY ? 1 - v0 : v0, g = cv.getContext("2d")!;
    g.drawImage(img, Math.floor(u * img.width), Math.floor(v * img.height), 1, 1, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; if (d[3]! > 20) c.setRGB(d[0]! / 255, d[1]! / 255, d[2]! / 255, THREE.SRGBColorSpace);
  } catch { /* a picture it may not read: the material's colour */ }
  return c;
}
