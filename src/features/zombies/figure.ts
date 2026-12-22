/**
 * 🧟 ZOMBIESAND: a stand-in zombie until the zombie model round lands (a modelling lane's job): a blocky cube figure with a
 * pixel texture on every face (J, 9 Dec: "did you forget were making blocky textured mobs??"), our own look (grey-green
 * skin, torn dark clothes, sunk red eyes), 1.95 blocks tall like the game's. One rig, every clip by pose: shamble, walk,
 * run, sprint (lean and arm swing grow with the tier), crawl (lying down, legs gone), swipe, tear at boards, rising
 * out of the ground. Its stride follows the distance it moves, so the feet do not slide.
 *
 * Used by the Test box's picture and the sandbox's Zombies mode. Textures are drawn once on a canvas (client only).
 */
import * as THREE from "three";

export const ZOMBIE_TALL = 1.95;
/** Blocks per full stride, by tier (two steps): longer as it speeds up. */
export const STRIDE: Record<string, number> = { crawl: 0.7, shamble: 0.9, walk: 1.15, run: 1.9, sprint: 2.5, super_sprint: 2.8 };

type Paint = { base: [number, number, number]; spots: [number, number, number][]; seed: number };
const SKIN: Paint = { base: [104, 128, 96], spots: [[84, 104, 78], [122, 140, 104], [70, 82, 64]], seed: 3 };
const SHIRT: Paint = { base: [52, 62, 82], spots: [[40, 46, 62], [66, 74, 92], [96, 72, 58]], seed: 7 };
const TROUSERS: Paint = { base: [70, 56, 44], spots: [[56, 44, 34], [84, 68, 52], [44, 36, 30]], seed: 11 };

let cache: Map<string, THREE.Texture> | null = null;
/** A 16 × 16 pixel face: the base colour with seeded spots, darker at the edges; the head's front gets eyes and a mouth. */
function face(p: Paint, kind: "plain" | "face" | "torn"): THREE.Texture {
  cache ??= new Map();
  const key = `${p.seed}:${kind}`;
  const had = cache.get(key);
  if (had) return had;
  const c = document.createElement("canvas");
  c.width = 16; c.height = 16;
  const g = c.getContext("2d")!;
  let s = p.seed * 9973 + (kind === "face" ? 17 : kind === "torn" ? 31 : 0);
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const pick = rnd();
    const col = pick < 0.62 ? p.base : p.spots[Math.floor(rnd() * p.spots.length)]!;
    const edge = x === 0 || y === 0 || x === 15 || y === 15 ? 0.82 : 1;
    g.fillStyle = `rgb(${Math.round(col[0] * edge)},${Math.round(col[1] * edge)},${Math.round(col[2] * edge)})`;
    g.fillRect(x, y, 1, 1);
  }
  if (kind === "torn") {
    /* Rips in the cloth showing skin underneath. */
    g.fillStyle = `rgb(${SKIN.base.join(",")})`;
    for (const [x, y, w] of [[3, 11, 3], [10, 4, 2], [7, 13, 4], [12, 9, 2]] as const) g.fillRect(x, y, w, 1);
  }
  if (kind === "face") {
    g.fillStyle = "rgb(24,14,16)"; g.fillRect(3, 6, 3, 2); g.fillRect(10, 6, 3, 2);
    g.fillStyle = "rgb(170,36,32)"; g.fillRect(4, 6, 1, 1); g.fillRect(11, 6, 1, 1);
    g.fillStyle = "rgb(40,22,22)"; g.fillRect(5, 11, 6, 2);
    g.fillStyle = "rgb(190,180,150)"; g.fillRect(6, 11, 1, 1); g.fillRect(9, 11, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
  cache.set(key, t);
  return t;
}

/** ⚡ ROWSONLY: a box whose sides wearing the same material are drawn in one go (a head took six draws, one a side). */
export function joinSides<T extends THREE.BoxGeometry>(box: T, sides: readonly unknown[]): T {
  const old = box.index!, next = new (old.array.constructor as Uint16ArrayConstructor)(old.count), groups = [...box.groups];
  box.clearGroups();
  let n = 0;
  for (const mat of new Set(sides)) {
    const start = n;
    for (const g of groups) if (sides[g.materialIndex!] === mat) for (let i = 0; i < g.count; i++) next[n++] = old.getX(g.start + i);
    box.addGroup(start, n - start, sides.indexOf(mat));
  }
  box.setIndex(new THREE.BufferAttribute(next, 1));
  return box;
}

let mats: { head: THREE.Material[]; body: THREE.Material; arm: THREE.Material[]; leg: THREE.Material } | null = null;
let geos: { head: THREE.BoxGeometry; body: THREE.BoxGeometry; arm: THREE.BoxGeometry; leg: THREE.BoxGeometry } | null = null;
function shared() {
  if (!mats) {
    const m = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    const skin = m(face(SKIN, "plain")), shirt = m(face(SHIRT, "torn")), trousers = m(face(TROUSERS, "plain"));
    /* Box faces: +x, -x, +y, -y, +z (front), -z. */
    mats = { head: [skin, skin, skin, skin, m(face(SKIN, "face")), skin], body: shirt, arm: [shirt, shirt, shirt, skin, shirt, shirt], leg: trousers };
  }
  geos ??= { head: joinSides(new THREE.BoxGeometry(0.5, 0.5, 0.5), mats.head), body: new THREE.BoxGeometry(0.5, 0.75, 0.26), arm: joinSides(new THREE.BoxGeometry(0.24, 0.72, 0.24), mats.arm), leg: new THREE.BoxGeometry(0.24, 0.75, 0.24) };
  return { mats, geos };
}

export type Figure = { root: THREE.Group; rig: THREE.Group; head: THREE.Object3D; body: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; phase: number };

/** A new figure, feet at its origin, facing +z. */
export function zombieFigure(): Figure {
  const { mats, geos } = shared();
  const root = new THREE.Group(), rig = new THREE.Group();
  root.name = "zombie"; rig.name = "rig";
  root.add(rig);
  const part = (geo: THREE.BoxGeometry, mat: THREE.Material | THREE.Material[], pivot: [number, number, number], hang: number) => {
    const pv = new THREE.Group();
    pv.position.set(...pivot);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = hang;
    mesh.castShadow = true;
    pv.add(mesh);
    rig.add(pv);
    return pv;
  };
  const legL = part(geos.leg, mats.leg, [0.13, 0.75, 0], -0.375), legR = part(geos.leg, mats.leg, [-0.13, 0.75, 0], -0.375);
  const body = part(geos.body, mats.body, [0, 0.75, 0], 0.375);
  const head = part(geos.head, mats.head, [0, 1.5, 0], 0.25);
  const armL = part(geos.arm, mats.arm, [0.37, 1.44, 0], -0.3), armR = part(geos.arm, mats.arm, [-0.37, 1.44, 0], -0.3);
  return { root, rig, head, body, armL, armR, legL, legR, phase: 0 };
}

export type PoseIn = { tier: string; moved: number; crawl?: boolean; rise?: number; swipe?: number; tear?: number; t: number };
/**
 * Poses the figure for this frame. `moved`: blocks moved since the last pose (drives the stride); `rise` 0..1 still to
 * come out of the ground; `swipe` and `tear` 0..1 through those moves; `t` seconds (idle sway).
 */
export function poseFigure(f: Figure, s: PoseIn) {
  const stride = STRIDE[s.tier] ?? 1.15;
  f.phase += (s.moved / stride) * Math.PI * 2;
  const ph = f.phase, go = Math.min(1, s.moved > 1e-4 ? 1 : 0);
  const fast = s.tier === "sprint" || s.tier === "super_sprint" ? 1 : s.tier === "run" ? 0.6 : s.tier === "shamble" ? 0.1 : 0.25;
  const swing = Math.sin(ph) * (0.35 + 0.55 * fast) * go;
  f.rig.rotation.set(0, 0, 0);
  f.rig.position.set(0, 0, 0);
  f.body.rotation.set(0, 0, 0);
  f.head.rotation.set(0, 0, 0);
  if (s.crawl) {
    /* Legs gone: on its belly, pulling itself on its arms. */
    f.rig.rotation.x = Math.PI / 2 - 0.12;
    f.rig.position.set(0, 0.26, -0.75);
    f.legL.visible = f.legR.visible = false;
    f.armL.rotation.set(Math.PI - 0.5 + Math.sin(ph) * 0.6, 0, 0.1);
    f.armR.rotation.set(Math.PI - 0.5 - Math.sin(ph) * 0.6, 0, -0.1);
    f.head.rotation.x = -1.2;
  } else {
    f.legL.visible = f.legR.visible = true;
    f.legL.rotation.set(swing, 0, 0);
    f.legR.rotation.set(-swing, 0, 0);
    /* Arms out in front (more swing, less reach, as it speeds up); the body leans into a run. */
    const reach = -Math.PI / 2 + 0.25 + fast * 0.9;
    f.armL.rotation.set(reach - swing * fast * 1.2 + Math.sin(s.t * 1.7) * 0.05, 0, 0.06);
    f.armR.rotation.set(reach + swing * fast * 1.2 + Math.sin(s.t * 1.9 + 1) * 0.05, 0, -0.06);
    f.body.rotation.x = 0.08 + 0.3 * fast * go;
    f.body.rotation.z = s.tier === "shamble" ? Math.sin(ph) * 0.12 * go : 0;
    f.head.rotation.z = s.tier === "shamble" ? 0.25 : Math.sin(s.t * 0.8) * 0.06;
    f.rig.position.y = Math.abs(Math.sin(ph)) * 0.05 * go;
    if (s.swipe && s.swipe > 0) { const k = Math.sin(s.swipe * Math.PI); f.armR.rotation.set(-Math.PI / 2 - 0.9 * k + 1.4 * s.swipe, -0.5 * k, -0.06); }
    if (s.tear && s.tear > 0) { const k = Math.sin(s.tear * Math.PI * 2); f.armL.rotation.x = -Math.PI / 2 - 0.2 + k * 0.5; f.armR.rotation.x = -Math.PI / 2 - 0.2 - k * 0.5; f.body.rotation.x = 0.15 - k * 0.1; }
  }
  /* Coming up out of the ground, feet first under it. */
  if (s.rise && s.rise > 0) f.rig.position.y -= s.rise * ZOMBIE_TALL;
}
