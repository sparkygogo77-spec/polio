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
    /* Rows 0-10 are the cranium, 11-15 the jaw: a gum line and uneven teeth on each side of the split. */
    g.fillStyle = "rgb(40,22,22)"; g.fillRect(4, 10, 8, 2);
    g.fillStyle = "rgb(190,180,150)";
    for (const x of [4, 6, 9, 11]) g.fillRect(x, 10, 1, 1);
    for (const x of [5, 7, 10]) g.fillRect(x, 11, 1, 1);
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

/** The jaw's share of the head picture: its bottom 5 pixel rows of 16. */
const JAW_ROWS = 5 / 16;
/** A box whose four sides show rows `v0`..`v1` of their picture, and whose `dark` side (2 top, 3 bottom) is one dark pixel of the face (an eye socket). */
function headBox(w: number, h: number, d: number, v0: number, v1: number, dark: 2 | 3): THREE.BoxGeometry {
  const box = new THREE.BoxGeometry(w, h, d), uv = box.attributes.uv!;
  for (let i = 0; i < uv.count; i++) {
    const side = Math.floor(i / 4);
    if (side === dark) uv.setXY(i, 3.5 / 16, 1 - 7.5 / 16);
    else if (side !== 2 && side !== 3) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
  }
  return box;
}

type Skins = { head: THREE.Material[]; jaw: THREE.Material[]; body: THREE.Material; arm: THREE.Material; hand: THREE.Material; leg: THREE.Material };
let mats: Skins | null = null;
let geos: Record<keyof Skins, THREE.BoxGeometry> | null = null;
function shared() {
  if (!mats) {
    const m = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    const skin = m(face(SKIN, "plain")), front = m(face(SKIN, "face")), shirt = m(face(SHIRT, "torn")), trousers = m(face(TROUSERS, "plain"));
    /* Box faces: +x, -x, +y, -y, +z (front), -z. The roof of the mouth and the inside of the jaw are dark. */
    mats = { head: [skin, skin, skin, front, front, skin], jaw: [skin, skin, front, skin, front, skin], body: shirt, arm: shirt, hand: skin, leg: trousers };
  }
  geos ??= {
    head: joinSides(headBox(0.5, 0.34, 0.5, JAW_ROWS, 1, 3), mats.head), jaw: joinSides(headBox(0.46, 0.16, 0.46, 0, JAW_ROWS, 2), mats.jaw),
    body: new THREE.BoxGeometry(0.5, 0.75, 0.26), arm: new THREE.BoxGeometry(0.24, 0.56, 0.24), hand: new THREE.BoxGeometry(0.24, 0.16, 0.24), leg: new THREE.BoxGeometry(0.24, 0.75, 0.24),
  };
  return { mats, geos };
}

/** `offset`: where in its stride it starts; `seed` 0..1: its own hunch, limp and jaw; `down`: posed crawling last frame. */
export type Figure = {
  root: THREE.Group; rig: THREE.Group; head: THREE.Object3D; jaw: THREE.Object3D; body: THREE.Object3D;
  armL: THREE.Object3D; armR: THREE.Object3D; handL: THREE.Object3D; handR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D;
  phase: number; offset: number; seed: number; down?: boolean;
};

const HIP = 0.75, NECK = 1.5, SHOULDER = 1.44;
/** A new figure, feet at its origin, facing +z. `seed` 0..1 (random unless given) makes it stand and walk its own way. */
export function zombieFigure(seed = Math.random()): Figure {
  const { mats, geos } = shared();
  const root = new THREE.Group(), rig = new THREE.Group();
  root.name = "zombie"; rig.name = "rig";
  root.add(rig);
  /* Pivot and mesh share the name, so a hit on the mesh and a search from the top both find the part. */
  const part = (name: string, kind: keyof Skins, on: THREE.Object3D, pivot: [number, number, number], hang: number, ahead = 0) => {
    const pv = new THREE.Group();
    pv.name = name;
    pv.position.set(...pivot);
    const mesh = new THREE.Mesh(geos[kind], mats[kind]);
    mesh.name = name;
    mesh.position.set(0, hang, ahead);
    mesh.castShadow = true;
    pv.add(mesh);
    on.add(pv);
    return pv;
  };
  const legL = part("leg_l", "leg", rig, [0.13, HIP, 0], -0.375), legR = part("leg_r", "leg", rig, [-0.13, HIP, 0], -0.375);
  const body = part("body", "body", rig, [0, HIP, 0], 0.375);
  const head = part("head", "head", rig, [0, NECK, 0], 0.33);
  /* Hinged at the back of the head, under the ears: turning it about x swings the chin down. */
  const jaw = part("jaw", "jaw", head, [0, 0.16, -0.2], -0.08, 0.2);
  const armL = part("arm_l", "arm", rig, [0.37, SHOULDER, 0], -0.22), armR = part("arm_r", "arm", rig, [-0.37, SHOULDER, 0], -0.22);
  const handL = part("hand_l", "hand", armL, [0, -0.5, 0], -0.08), handR = part("hand_r", "hand", armR, [0, -0.5, 0], -0.08);
  jaw.rotation.x = jawRest(seed);
  return { root, rig, head, jaw, body, armL, armR, handL, handR, legL, legR, phase: 0, offset: vary(seed, 1) * Math.PI * 2, seed };
}

/** The n-th number 0..1 of a figure's seed. */
function vary(seed: number, n: number) { const v = Math.sin((seed + 0.137) * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }
/** How far its jaw hangs at rest (radians): 0.30 to 0.36, so the sway keeps it within 0.28 to 0.38. */
const jawRest = (seed: number) => 0.3 + 0.06 * vary(seed, 2);
const JAW_MOST = 0.95, LEAN = new THREE.Vector3();

export type PoseIn = { tier: string; moved: number; crawl?: boolean; rise?: number; swipe?: number; tear?: number; t: number;
  /** Another way of standing or walking than its tier's: "idle" keeps the legs still. */ clip?: "idle" | "shamble" | "walk" | "run" | "sprint";
  /** Its own hunch, limp and jaw, 0..1 (the figure's unless given). */ seed?: number;
  /** -1..1: the leg that drags (below 0 the right, above 0 the left) and how much. */ limp?: number;
  /** 0..1: the jaw opened further than it hangs. */ jawDrop?: number;
  /** Radians the head is thrown back (below 0: forward). */ headSnap?: number;
};
/**
 * Poses the figure for this frame. `moved`: blocks moved since the last pose (drives the stride); `rise` 0..1 still to
 * come out of the ground; `swipe` and `tear` 0..1 through those moves; `t` seconds (idle sway). A jaw a round has knocked
 * loose (`play/wounds.ts` leaves how far on the jaw's `userData.jawDrop`, radians) hangs lower.
 */
export function poseFigure(f: Figure, s: PoseIn) {
  const stride = STRIDE[s.tier] ?? 1.15;
  f.phase += (s.moved / stride) * Math.PI * 2;
  const gait = s.clip ?? s.tier, seed = s.seed ?? f.seed;
  const ph = f.phase + f.offset, go = s.moved > 1e-4 && gait !== "idle" ? 1 : 0;
  const fast = gait === "sprint" || gait === "super_sprint" ? 1 : gait === "run" ? 0.6 : gait === "shamble" ? 0.1 : 0.25;
  const limp = Math.max(-1, Math.min(1, s.limp ?? (vary(seed, 3) * 2 - 1) * 0.7 * (1 - fast)));
  const swing = Math.sin(ph) * (0.35 + 0.55 * fast) * go;
  const swipe = s.swipe && s.swipe > 0 ? Math.sin(s.swipe * Math.PI) : 0;
  f.rig.rotation.set(0, 0, 0);
  f.rig.position.set(0, 0, 0);
  f.body.rotation.set(0, 0, 0);
  f.head.rotation.set(0, 0, 0);
  f.head.position.set(0, NECK, 0);
  f.armL.position.set(0.37, SHOULDER, 0);
  f.armR.position.set(-0.37, SHOULDER, 0);
  const knocked = typeof f.jaw.userData.jawDrop === "number" ? f.jaw.userData.jawDrop : 0;
  f.jaw.rotation.set(Math.min(JAW_MOST, jawRest(seed) + Math.sin(s.t * 1.3 + f.offset) * 0.02 + 0.22 * swipe + 0.5 * Math.max(0, Math.min(1, s.jawDrop ?? 0)) + knocked), 0, 0);
  /* Past how it hangs, the mouth opens by the head tipping back: the chin would go into the chest. */
  const back = (s.headSnap ?? 0) + Math.max(0, f.jaw.rotation.x - 0.36);
  if (s.crawl) {
    /* Legs gone: on its belly, pulling itself on its arms. */
    f.rig.rotation.x = Math.PI / 2 - 0.12;
    f.rig.position.set(0, 0.26, -0.75);
    f.legL.visible = f.legR.visible = false;
    f.down = true;
    f.armL.rotation.set(Math.PI - 0.5 + Math.sin(ph) * 0.6, 0, 0.1);
    f.armR.rotation.set(Math.PI - 0.5 - Math.sin(ph) * 0.6, 0, -0.1);
    f.head.rotation.x = -1.2 - back;
  } else {
    /* Only the crawl's own hiding is undone: a leg that was shot off stays off. */
    if (f.down) { f.legL.visible = f.legR.visible = true; f.down = false; }
    /* The bad leg takes a shorter step, held out a little, and the body dips over it. */
    const badL = Math.max(0, limp), badR = Math.max(0, -limp);
    f.legL.rotation.set(swing * (1 - 0.6 * badL), 0, 0.08 * badL);
    f.legR.rotation.set(-swing * (1 - 0.6 * badR), 0, -0.08 * badR);
    /* Arms out in front (more swing, less reach, as it speeds up); the body leans into a run. */
    const reach = -Math.PI / 2 + 0.25 + fast * 0.9;
    f.armL.rotation.set(reach - swing * fast * 1.2 + Math.sin(s.t * 1.7 + f.offset) * 0.05 + 0.18 * badL, 0, 0.06);
    f.armR.rotation.set(reach + swing * fast * 1.2 + Math.sin(s.t * 1.9 + 1 + f.offset) * 0.05 + 0.18 * badR, 0, -0.06);
    const hunch = 0.2 * vary(seed, 4) * (1 - 0.6 * fast);
    f.body.rotation.x = 0.08 + hunch + 0.3 * fast * go;
    f.body.rotation.y = Math.sin(ph) * (0.08 + 0.08 * fast) * go;
    f.body.rotation.z = -0.07 * limp + (gait === "shamble" ? Math.sin(ph) * 0.12 * go : 0);
    f.rig.position.y = Math.abs(Math.sin(ph)) * 0.05 * go;
    if (s.swipe && s.swipe > 0) f.armR.rotation.set(-Math.PI / 2 - 0.9 * swipe + 1.4 * s.swipe, -0.5 * swipe, -0.06);
    if (s.tear && s.tear > 0) { const k = Math.sin(s.tear * Math.PI * 2); f.armL.rotation.x = -Math.PI / 2 - 0.2 + k * 0.5; f.armR.rotation.x = -Math.PI / 2 - 0.2 - k * 0.5; f.body.rotation.x = 0.15 - k * 0.1; }
    /* The head looks up out of the hunch, and it and the arms ride on the leaning, twisting body. */
    f.head.rotation.set(0.5 * hunch - back, f.body.rotation.y * -0.5, gait === "shamble" ? 0.25 * (vary(seed, 5) < 0.5 ? -1 : 1) : Math.sin(s.t * 0.8 + f.offset) * 0.06);
    /* Carried a little forward and up, so the hanging jaw clears the chest. */
    f.head.position.set(0, NECK + 0.03, 0.09);
    for (const p of [f.head, f.armL, f.armR]) { LEAN.copy(p.position); LEAN.y -= HIP; LEAN.applyEuler(f.body.rotation); p.position.set(LEAN.x, LEAN.y + HIP, LEAN.z); }
  }
  /* Coming up out of the ground, feet first under it. */
  if (s.rise && s.rise > 0) f.rig.position.y -= s.rise * ZOMBIE_TALL;
}
