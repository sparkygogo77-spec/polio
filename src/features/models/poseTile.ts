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
];
const ANY = /threat|roar|rear|strike|attack|bite/i;

/** The clip a tile draws (a species' signature clip, else any threat or attack, else its first). */
export function signatureClip(url: string, names: readonly string[]): string | null {
  const sp = SIGNATURE.find((s) => s.species.test(decodeURIComponent(url)));
  if (sp?.at && names.includes(sp.at.clip)) return sp.at.clip;
  return (sp && names.find((n) => sp.clip.test(n) && !/layer/i.test(n))) ?? names.find((n) => ANY.test(n) && !/layer/i.test(n)) ?? names[0] ?? null;
}

const made = new Map<string, Promise<string | null>>();
let chain: Promise<unknown> = Promise.resolve();
let renderer: THREE.WebGLRenderer | null = null;
const PX = 192;

/** The tile's picture (a data URL), drawn once per file; null when it cannot be drawn (no WebGL, the file refused). */
export function poseTile(url: string): Promise<string | null> {
  let p = made.get(url);
  if (!p) {
    p = chain.then(() => draw(url)).catch(() => null);
    chain = p;
    made.set(url, p);
  }
  return p;
}

/** Its parts' box as posed now (props named `_prey|chunk|fish…` and hanging lines left out). */
function bodyBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh || /prey|chunk|fish|crab_bit|splash|boat|silk|web|thread|rope/i.test(o.name + (o.parent?.name ?? ""))) return;
    b.union(new THREE.Box3().setFromObject(o, false));
  });
  return b;
}

async function draw(url: string): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  const clips = gltf.animations ?? [];
  const name = signatureClip(url, clips.map((c) => c.name));
  const clip = clips.find((c) => c.name === name) ?? null;
  const mixer = new THREE.AnimationMixer(root);
  /* The moment: of 16 through the clip, the one that stands tallest against its length (a raised front, a rear-up). */
  const set = SIGNATURE.find((s) => s.species.test(decodeURIComponent(url)))?.at;
  if (clip && set && set.clip === clip.name) { const a = mixer.clipAction(clip).play(); a.time = Math.min(set.seconds, clip.duration); mixer.update(0); }
  else if (clip && clip.duration > 0) {
    const a = mixer.clipAction(clip).play();
    let best = 0, bestT = 0;
    for (let i = 0; i < 16; i++) {
      const t = (clip.duration * (i + 0.5)) / 16;
      a.time = t; mixer.update(0);
      const s = bodyBox(root).getSize(new THREE.Vector3());
      const tall = s.y; /* the highest reach: a raised front, a rear-up */
      if (tall > best) { best = tall; bestT = t; }
    }
    a.time = bestT; mixer.update(0);
  }
  const box = bodyBox(root);
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const scene = new THREE.Scene();
  scene.add(root);
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x3a2c22, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(mid.x + size.length(), mid.y + size.length() * 1.4, mid.z + size.length() * 0.8);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9fc8ff, 1.1);
  rim.position.set(mid.x - size.length(), mid.y + size.length() * 0.4, mid.z - size.length());
  scene.add(rim);
  /* Close, on its side: the camera looks across the body's longer side, a little from the front and above. */
  const side = size.x >= size.z ? new THREE.Vector3(0.3, 0.12, 1) : new THREE.Vector3(1, 0.12, 0.3);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
  const span = Math.max(size.x, size.y, size.z) * 0.5;
  const dist = span / Math.tan(THREE.MathUtils.degToRad(15)) * 0.92;
  cam.position.copy(mid).add(side.normalize().multiplyScalar(dist));
  cam.lookAt(mid);
  cam.near = dist / 50; cam.far = dist * 10; cam.updateProjectionMatrix();
  try {
    renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch { return null; }
  renderer.setPixelRatio(1);
  renderer.setSize(PX, PX, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  const out = renderer.domElement.toDataURL("image/png");
  mixer.stopAllAction();
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); } });
  return out;
}
