"use client";
/**
 * 🦶 GROUNDUP (J, 2 Dec: "make the swap button of the model the same one as the preview box in the sandbox group so its
 * not a duplicate and its grey make it shaded properly in this preview of the correct model, closer camera angle of each,
 * make it one of its unique poses the camera angle is taken at, the titanaboa is certainly the one where its lifted its
 * front end up and threatening"): a sandbox tile's picture, drawn here from the model's own file, lit and shaded, in the
 * species' signature pose, the camera close on its side. One small renderer draws them one at a time; each file once.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** One pose per species: the clip it is drawn in (the first that matches), and how the moment in it is picked. */
export const SIGNATURE: readonly { species: RegExp; clip: RegExp; words: string; /** a set moment (seconds) when the clip has one */ at?: { clip: string; seconds: number } }[] = [
  /* 🧰 MODELFIX2: titanoboa_threat_rear frame 84 (3.5 s): front third reared ~3.1 blocks, hood spread, jaw open, tail tip up */
  { species: /titanoboa|boa|snake/i, clip: /threat_rear|threat/i, words: "reared up, hood spread, hissing (threat_rear, 3.5 s)", at: { clip: "titanoboa_threat_rear", seconds: 3.5 } },
  { species: /spidercrab|crab/i, clip: /threat|grab|squeeze/i, words: "claws up, threatening (threat clip)" },
  { species: /megalodon|mega|shark/i, clip: /bite_lunge|lunge|bite/i, words: "jaws open in the lunge (bite lunge)" },
  { species: /kraken|squid|octo/i, clip: /hunt|strangle/i, words: "arms spread in the hunt" },
  { species: /mammoth/i, clip: /charge|trumpet|threat|tusk|swipe/i, words: "trunk raised, tusks forward (charge)" },
  { species: /spider|huntsman/i, clip: /pounce|threat|rear/i, words: "front legs reared (pounce)" },
  /* 🖼 SHOWCASE: 🧰 MODELFIX2's Purussaurus: high on its legs, jaws wide (croc_threat) */
  { species: /croc|purussaurus|caiman|gator/i, clip: /threat|bite/i, words: "high on its legs, jaws wide (threat)" },
];
const ANY = /threat|roar|rear|strike|attack|bite/i;

/** The clip a tile draws (a species' signature clip, else any threat or attack, else its first). */
export function signatureClip(url: string, names: readonly string[]): string | null {
  const sp = SIGNATURE.find((s) => s.species.test(decodeURIComponent(url)));
  if (sp?.at && names.includes(sp.at.clip)) return sp.at.clip;
  return (sp && names.find((n) => sp.clip.test(n) && !/layer/i.test(n))) ?? names.find((n) => ANY.test(n) && !/layer/i.test(n)) ?? names[0] ?? null;
}

const made = new Map<string, Promise<string | null>>();
/** 🖼 SHOWCASE: the Models cards ask for a bigger picture than the sandbox tiles. */
export const CARD_PX = 360;
let chain: Promise<unknown> = Promise.resolve();
let renderer: THREE.WebGLRenderer | null = null;
const PX = 192;
const HEAD = /(^|_)head$|_head_|cephalo|carapace$/i;

/** The tile's picture (a data URL), drawn once per file; null when it cannot be drawn (no WebGL, the file refused). */
/** A light rig to draw in instead of this file's own (🏠 HUBPOLISH: Home's cards draw in the sun, `hub/polish/sun.ts`). */
export type TileRig = { scene: (scene: THREE.Scene, root: THREE.Object3D, box: THREE.Box3) => void; renderer: (r: THREE.WebGLRenderer) => void; id: string };
export function poseTile(url: string, px = PX, rig?: TileRig): Promise<string | null> {
  const key = `${px}|${rig?.id ?? ""}|${url}`;
  let p = made.get(key);
  if (!p) {
    /* Only a drawn picture is kept: a failed one is let go, so a passing fault (a dropped load, no WebGL just then) can be tried again. */
    p = chain.then(() => draw(url, px, rig)).catch(() => null).then((pic) => { if (pic === null) made.delete(key); return pic; });
    chain = p;
    made.set(key, p);
  }
  return p;
}

/** Its parts' box as posed now (props named `_prey|chunk|fish…` and hanging lines left out). */
export function bodyBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3(), one = new THREE.Box3();
  root.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh || /prey|chunk|fish|crab_bit|splash|boat|silk|web|thread|rope/i.test(o.name + (o.parent?.name ?? ""))) return;
    /* Each part's own shape only: `setFromObject` would also take in the hidden parts and props hung under it.
       A boned or instanced mesh keeps a box of its own (its bones or copies counted), as `setFromObject` reads it. */
    const m = o as THREE.Mesh & { boundingBox?: THREE.Box3 | null; computeBoundingBox?: () => void };
    const from = m.boundingBox !== undefined ? m : m.geometry;
    if (!from.boundingBox) from.computeBoundingBox?.();
    if (from.boundingBox) b.union(one.copy(from.boundingBox).applyMatrix4(m.matrixWorld));
  });
  return b;
}

/** 🎬 ANIMPOLISH: the signature pose (its clip and the moment in it), so the Home card's player starts from the very pose its picture shows. */
export function signaturePose(url: string, root: THREE.Object3D, clips: readonly THREE.AnimationClip[]): { clip: THREE.AnimationClip | null; time: number } {
  const name = signatureClip(url, clips.map((c) => c.name));
  const clip = clips.find((c) => c.name === name) ?? null;
  if (!clip) return { clip: null, time: 0 };
  const set = SIGNATURE.find((s) => s.species.test(decodeURIComponent(url)))?.at;
  if (set && set.clip === clip.name) return { clip, time: Math.min(set.seconds, clip.duration) };
  if (!(clip.duration > 0)) return { clip, time: 0 };
  /* The moment: of 16 through the clip, the one that stands tallest (a raised front, a rear-up). */
  const mixer = new THREE.AnimationMixer(root);
  const size = new THREE.Vector3();
  let best = 0, bestT = 0;
  try {
    const a = mixer.clipAction(clip).play();
    for (let i = 0; i < 16; i++) {
      const t = (clip.duration * (i + 0.5)) / 16;
      a.time = t; mixer.update(0);
      const tall = bodyBox(root).getSize(size).y;
      if (tall > best) { best = tall; bestT = t; }
    }
  } finally {
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
  }
  return { clip, time: bestT };
}

/** Holds `root` in a pose (one action paused at that moment); null for a model with no clip. */
export function holdPose(mixer: THREE.AnimationMixer, pose: { clip: THREE.AnimationClip | null; time: number }): THREE.AnimationAction | null {
  if (!pose.clip) return null;
  const a = mixer.clipAction(pose.clip);
  a.reset().play();
  a.time = pose.time; a.paused = true; a.setEffectiveWeight(1);
  mixer.update(0);
  return a;
}

/** The tile's lights round the body box: a sky fill, a warm sun and a cool rim. */
export function lightFor(scene: THREE.Scene, box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x3a2c22, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(mid.x + size.length(), mid.y + size.length() * 1.4, mid.z + size.length() * 0.8);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9fc8ff, 1.1);
  rim.position.set(mid.x - size.length(), mid.y + size.length() * 0.4, mid.z - size.length());
  scene.add(rim);
}

/** The nearest the camera may stand to the box middle, so its near plane is always above 0. */
const MIN_DIST = 1e-3;

/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:45: "i want the better angles of my models"): a three-quarter view from in front: the
 * front is where its head is (else the long side's end), the camera ~40° round from the head toward its side and a
 * little above, then pulled in until the whole body just fills the square (its 8 box corners all inside).
 * Returns the camera's offset from the box middle (the card's player keeps it while the body moves).
 */
export function frameCamera(root: THREE.Object3D, box: THREE.Box3, cam: THREE.PerspectiveCamera, still = false): THREE.Vector3 {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  /* A box with no size, or a broken one (NaN, endless), still gets a real camera: framed as one block across. */
  const across = size.length(), span = Number.isFinite(across) && across > 0 ? across : 1;
  if (!Number.isFinite(mid.lengthSq())) mid.set(0, 0, 0);
  let head: THREE.Object3D | null = null;
  root.traverse((o) => { if (!head && HEAD.test(o.name)) head = o; });
  const hp = head ? (head as THREE.Object3D).getWorldPosition(new THREE.Vector3()) : null;
  const front = hp ? new THREE.Vector3(hp.x - mid.x, 0, hp.z - mid.z) : new THREE.Vector3();
  /* 🏮 FACEFRONT (J, 9 Dec: "the models are turned around make them start on default turned how the first dark
     lantern is and make sure the light is shining on its face from above (not directly)"): a still model with no head
     (a lantern, a battery, its cover) faces the file's own forward, +Z (glTF's front, Blender's -Y), which is the side
     the Dark Lantern was already shown from; the sun (`hub/polish/sun.ts`) stands above and in front of that face.
     A long side's end was a flat cover's edge and a square lantern's back. Moving models with no head keep the long side. */
  if (!(front.lengthSq() >= 1e-6) && still) front.set(0, 0, 1);
  if (!(front.lengthSq() >= 1e-6)) front.set(size.x >= size.z ? 1 : 0, 0, size.x >= size.z ? 0 : 1);
  front.normalize();
  const sideways = new THREE.Vector3(-front.z, 0, front.x);
  const dir = front.clone().multiplyScalar(Math.cos(0.7)).addScaledVector(sideways, Math.sin(0.7)).setY(0.42).normalize();
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  const seen = new THREE.Vector3();
  let dist = Math.max(span * 3, MIN_DIST);
  for (let k = 0; k < 24; k++) {
    cam.position.copy(mid).addScaledVector(dir, dist); cam.lookAt(mid); cam.near = dist / 100; cam.far = dist * 10; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let reach = 0;
    for (const c of corners) { seen.copy(c).project(cam); reach = Math.max(reach, Math.abs(seen.x), Math.abs(seen.y)); }
    if (!(Number.isFinite(reach) && reach > 1e-4)) break;
    dist = Math.max(dist * (reach / 0.9), MIN_DIST);
    if (Math.abs(reach - 0.9) < 0.01) break;
  }
  cam.position.copy(mid).addScaledVector(dir, dist);
  cam.lookAt(mid);
  cam.near = dist / 50; cam.far = dist * 10; cam.updateProjectionMatrix();
  return cam.position.clone().sub(mid);
}

async function draw(url: string, px: number, rig?: TileRig): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  const mixer = new THREE.AnimationMixer(root);
  const scene = new THREE.Scene();
  scene.add(root);
  /* ♊ NEONFIX: guards the one-off file's GPU memory: every way out (empty box, no WebGL, a throw) frees its
     geometries, materials, their texture maps, the rig's shadow map and the mixer's cache, not only the drawn path. */
  try {
    holdPose(mixer, signaturePose(url, root, gltf.animations ?? []));
    const box = bodyBox(root);
    if (box.isEmpty()) return null;
    if (rig) rig.scene(scene, root, box); else lightFor(scene, box);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
    frameCamera(root, box, cam, !(gltf.animations ?? []).length);
    try {
      renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch { return null; }
    if (letGoIfLost(renderer)) return null;
    renderer.setPixelRatio(1);
    renderer.setSize(px, px, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = false;
    if (rig) rig.renderer(renderer);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, cam);
    const pic = renderer.domElement.toDataURL("image/png");
    return letGoIfLost(renderer) ? null : pic;
  } finally {
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    freeDrawn(scene);
  }
}

/** With its picture lost a renderer draws nothing, yet still hands out a blank image: it is let go of, and the next tile makes a new one. */
function letGoIfLost(r: THREE.WebGLRenderer): boolean {
  if (!r.getContext().isContextLost()) return false;
  r.dispose();
  if (renderer === r) renderer = null;
  return true;
}

/** Frees what one drawn tile holds: each mesh's geometry, its materials and their texture maps, and a light's shadow map. */
function freeDrawn(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry?.dispose();
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!x) continue;
        for (const v of Object.values(x)) if ((v as THREE.Texture | null)?.isTexture) (v as THREE.Texture).dispose();
        x.dispose();
      }
    }
    (o as THREE.DirectionalLight).shadow?.dispose?.();
  });
}
